import { z } from 'zod';
import { QUERY_MEMORY_LIMIT_GB, QUERY_TIME_LIMIT_SECONDS } from '@/entities/analytics/query.entities';
import { QueryMemoryLimitError, QueryTimeoutError, TooManyQueriesError } from '@/lib/exceptions';
import { STATS_API_REQUESTS_PER_HOUR, STATS_API_REQUESTS_PER_MINUTE } from '@/lib/stats-api/rate-limit';

// Every error response of the stats API, so its codes, statuses and messages live in one place.

const API_REALM = 'betterlytics-api';
const TOO_MANY_QUERIES_RETRY_AFTER_SECONDS = 5;

/**
 * Each error code with its status, its message and when it is sent. The route answers with these, and the OpenAPI
 * spec lists them. The guide's error table repeats each `when` word for word, which its test checks.
 */
export const STATS_API_ERRORS = {
  invalid_json: { status: 400, message: 'Request body must be valid JSON', when: "The body isn't valid JSON." },
  invalid_query: {
    status: 400,
    message: 'Invalid query',
    when: 'The query is invalid. `issues` lists each problem with its field.',
  },
  // A 400, not a 5xx: the same query would most likely fail again
  query_memory_limit: {
    status: 400,
    message: new QueryMemoryLimitError(QUERY_MEMORY_LIMIT_GB).message,
    when: new QueryMemoryLimitError(QUERY_MEMORY_LIMIT_GB).message,
  },
  missing_api_key: {
    status: 401,
    message: 'Missing Authorization header',
    when: "There is no `Authorization` header, or it isn't `Bearer` and a key.",
  },
  invalid_api_key: {
    status: 401,
    message: 'Invalid API key',
    when: "The key is unknown, revoked or belongs to a deleted dashboard, or isn't a dashboard API key.",
  },
  api_key_expired: { status: 401, message: 'API key has expired', when: 'The key has expired. Create a new one.' },
  plan_required: {
    status: 403,
    message: "The stats API isn't included in this dashboard's plan",
    when: "The dashboard's plan doesn't include the Stats API. Its keys work again once the owner upgrades.",
  },
  method_not_allowed: { status: 405, message: 'Method not allowed', when: "The request isn't a `POST`." },
  rate_limited: {
    status: 429,
    message: 'Rate limit exceeded',
    when: `The dashboard is over its rate limit of ${STATS_API_REQUESTS_PER_MINUTE} requests per minute or ${STATS_API_REQUESTS_PER_HOUR} per hour, or too many queries are running at once. Wait the number of seconds in the \`Retry-After\` header.`,
  },
  internal_error: {
    status: 500,
    message: 'Internal server error',
    when: 'The request failed on our side. Try again later.',
  },
  query_timeout: {
    status: 504,
    message: new QueryTimeoutError(QUERY_TIME_LIMIT_SECONDS).message,
    when: new QueryTimeoutError(QUERY_TIME_LIMIT_SECONDS).message,
  },
} as const satisfies Record<string, { status: number; message: string; when: string }>;

export type StatsApiErrorCode = keyof typeof STATS_API_ERRORS;

export const STATS_API_ERROR_CODES = Object.keys(STATS_API_ERRORS) as StatsApiErrorCode[];

/** What each problem in an invalid query is: a field the API doesn't take, a bad value, or fields that don't combine. */
export const STATS_API_ISSUE_CODES = ['unknown_field', 'invalid_value', 'incompatible_fields'] as const;
export type StatsApiIssueCode = (typeof STATS_API_ISSUE_CODES)[number];

/** A 400 lists at most this many problems, so a long list of bad values can't grow into a far larger response. */
export const STATS_API_MAX_ISSUES = 100;

export type StatsApiIssue = { code: StatsApiIssueCode; path: string; message: string };

export type StatsApiErrorBody = { error: string; code: StatsApiErrorCode; issues?: StatsApiIssue[] };

export function errorBody(
  code: StatsApiErrorCode,
  message: string = STATS_API_ERRORS[code].message,
  issues?: StatsApiIssue[],
): StatsApiErrorBody {
  return issues ? { error: message, code, issues } : { error: message, code };
}

function errorResponse(
  code: StatsApiErrorCode,
  init: { message?: string; issues?: StatsApiIssue[]; headers?: HeadersInit } = {},
) {
  const { message, issues, headers } = init;
  return Response.json(errorBody(code, message, issues), { status: STATS_API_ERRORS[code].status, headers });
}

function unauthorized(code: 'missing_api_key' | 'invalid_api_key' | 'api_key_expired', message?: string) {
  const description = message ?? STATS_API_ERRORS[code].message;
  // the challenge names the token only when one was sent
  const challenge =
    code === 'missing_api_key'
      ? `Bearer realm="${API_REALM}"`
      : `Bearer realm="${API_REALM}", error="invalid_token", error_description="${description}"`;
  return errorResponse(code, { message, headers: { 'WWW-Authenticate': challenge } });
}

function issueCode(issue: z.core.$ZodIssue): StatsApiIssueCode {
  return issue.code === 'custom' && issue.params?.issueCode === 'incompatible_fields'
    ? 'incompatible_fields'
    : 'invalid_value';
}

function toIssues(error: z.ZodError): StatsApiIssue[] {
  const issues = error.issues.flatMap((issue): StatsApiIssue[] => {
    // one entry per unknown field, at its own path
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((key) => ({
        code: 'unknown_field' as const,
        path: [...issue.path, key].join('.'),
        message: `Unknown field "${key}"`,
      }));
    }
    return [{ code: issueCode(issue), path: issue.path.join('.'), message: issue.message }];
  });
  return issues.slice(0, STATS_API_MAX_ISSUES);
}

export const StatsApiError = {
  missingAuthorization: () => unauthorized('missing_api_key'),
  notBearer: () => unauthorized('missing_api_key', 'Authorization header must use the Bearer scheme'),
  notDashboardApiKey: () => unauthorized('invalid_api_key', 'Only dashboard API keys work with the stats API'),
  invalidApiKey: () => unauthorized('invalid_api_key'),
  apiKeyExpired: () => unauthorized('api_key_expired'),
  planRequired: () => errorResponse('plan_required'),
  rateLimited: (retryAfterMs: number) =>
    errorResponse('rate_limited', {
      headers: { 'Retry-After': String(Math.max(1, Math.ceil(retryAfterMs / 1000))) },
    }),
  tooManyQueries: (error: TooManyQueriesError) =>
    errorResponse('rate_limited', {
      message: error.message,
      headers: { 'Retry-After': String(TOO_MANY_QUERIES_RETRY_AFTER_SECONDS) },
    }),
  invalidJson: () => errorResponse('invalid_json'),
  invalidQuery: (error: z.ZodError) => errorResponse('invalid_query', { issues: toIssues(error) }),
  queryTimeout: (error: QueryTimeoutError) => errorResponse('query_timeout', { message: error.message }),
  queryMemoryLimit: (error: QueryMemoryLimitError) =>
    errorResponse('query_memory_limit', { message: error.message }),
  internalError: () => errorResponse('internal_error'),
  methodNotAllowed: () => errorResponse('method_not_allowed', { headers: { Allow: 'POST' } }),
};
