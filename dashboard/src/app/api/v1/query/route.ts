import { NextRequest } from 'next/server';
import { z } from 'zod';
import { StatsApiQuerySchema } from '@/entities/analytics/statsApi.entities';
import { DASHBOARD_API_KEY_PREFIX } from '@/entities/dashboard/dashboardApiKey.entities';
import { validateDashboardApiKey } from '@/services/dashboard/dashboardApiKey.service';
import { queryEvents, querySessions } from '@/services/analytics/query.service';
import { checkStatsApiRateLimit } from '@/lib/stats-api/rate-limit';
import { statsApiRateLimitHitsTotal } from '@/lib/stats-api/metrics';
import { BEARER_CREDENTIALS } from '@/lib/access-tokens';

export const runtime = 'nodejs';

const API_REALM = 'betterlytics-api';

type Issue = { path: string; message: string };

function errorResponse(status: number, error: string, init: { issues?: Issue[]; headers?: HeadersInit } = {}) {
  const { issues, headers } = init;
  return Response.json(issues ? { error, issues } : { error }, { status, headers });
}

function unauthorized(message: string, invalidToken = false) {
  const challenge = invalidToken
    ? `Bearer realm="${API_REALM}", error="invalid_token", error_description="${message}"`
    : `Bearer realm="${API_REALM}"`;
  return errorResponse(401, message, { headers: { 'WWW-Authenticate': challenge } });
}

function badRequest(error: string, issues?: Issue[]) {
  return errorResponse(400, error, { issues });
}

function toIssues(error: z.ZodError): Issue[] {
  return error.issues.flatMap((issue) => {
    // one entry per unknown field, at its own path
    if (issue.code === z.ZodIssueCode.unrecognized_keys) {
      return issue.keys.map((key) => ({
        path: [...issue.path, key].join('.'),
        message: `Unknown field "${key}"`,
      }));
    }
    return [{ path: issue.path.join('.'), message: issue.message }];
  });
}

export async function POST(req: NextRequest) {
  const auth = req.headers.get('authorization')?.trim();
  if (!auth) return unauthorized('Missing Authorization header');

  const key = BEARER_CREDENTIALS.exec(auth)?.[1];
  if (!key) return unauthorized('Authorization header must use the Bearer scheme');

  // personal MCP tokens and OAuth access tokens are never looked up here
  if (!key.startsWith(DASHBOARD_API_KEY_PREFIX)) {
    return unauthorized('Only dashboard API keys work with the stats API', true);
  }

  const result = await validateDashboardApiKey(key).catch((error: unknown) => {
    console.error('Stats API key lookup failed:', { error });
    return null;
  });
  if (!result) return errorResponse(500, 'Query failed');
  if (!result.valid) return unauthorized(result.reason, true);

  const { dashboardId, siteId } = result.key;

  const { allowed, retryAfterMs } = checkStatsApiRateLimit(dashboardId);
  if (!allowed) {
    statsApiRateLimitHitsTotal.inc();
    return errorResponse(429, 'Rate limit exceeded', {
      headers: { 'Retry-After': String(Math.max(1, Math.ceil(retryAfterMs / 1000))) },
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest('Request body must be valid JSON');
  }

  const parsed = StatsApiQuerySchema.safeParse(body);
  if (!parsed.success) return badRequest('Invalid query', toIssues(parsed.error));

  const query = parsed.data;
  try {
    const results =
      query.kind === 'events' ? await queryEvents(query, siteId) : await querySessions(query, siteId);
    return Response.json({ kind: query.kind, results });
  } catch (error) {
    console.error('Stats API query failed:', { dashboardId, error });
    return errorResponse(500, 'Query failed');
  }
}

function methodNotAllowed() {
  return errorResponse(405, 'Method not allowed', { headers: { Allow: 'POST' } });
}

export const GET = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
