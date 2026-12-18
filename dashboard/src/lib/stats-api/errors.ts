import { z } from 'zod';
import type { QueryTimeoutError } from '@/lib/exceptions';

// Every error response of the stats API, so its statuses and messages live in one place.

const API_REALM = 'betterlytics-api';

export type StatsApiIssue = { path: string; message: string };

function errorResponse(
  status: number,
  error: string,
  init: { issues?: StatsApiIssue[]; headers?: HeadersInit } = {},
) {
  const { issues, headers } = init;
  return Response.json(issues ? { error, issues } : { error }, { status, headers });
}

function unauthorized(message: string, invalidToken = false) {
  const challenge = invalidToken
    ? `Bearer realm="${API_REALM}", error="invalid_token", error_description="${message}"`
    : `Bearer realm="${API_REALM}"`;
  return errorResponse(401, message, { headers: { 'WWW-Authenticate': challenge } });
}

function toIssues(error: z.ZodError): StatsApiIssue[] {
  return error.issues.flatMap((issue) => {
    // one entry per unknown field, at its own path
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((key) => ({
        path: [...issue.path, key].join('.'),
        message: `Unknown field "${key}"`,
      }));
    }
    return [{ path: issue.path.join('.'), message: issue.message }];
  });
}

export const StatsApiError = {
  missingAuthorization: () => unauthorized('Missing Authorization header'),
  notBearer: () => unauthorized('Authorization header must use the Bearer scheme'),
  notDashboardApiKey: () => unauthorized('Only dashboard API keys work with the stats API', true),
  invalidApiKey: (reason: string) => unauthorized(reason, true),
  rateLimited: (retryAfterMs: number) =>
    errorResponse(429, 'Rate limit exceeded', {
      headers: { 'Retry-After': String(Math.max(1, Math.ceil(retryAfterMs / 1000))) },
    }),
  invalidJson: () => errorResponse(400, 'Request body must be valid JSON'),
  invalidQuery: (error: z.ZodError) => errorResponse(400, 'Invalid query', { issues: toIssues(error) }),
  queryTimeout: (error: QueryTimeoutError) => errorResponse(504, error.message),
  queryFailed: () => errorResponse(500, 'Query failed'),
  methodNotAllowed: () => errorResponse(405, 'Method not allowed', { headers: { Allow: 'POST' } }),
};
