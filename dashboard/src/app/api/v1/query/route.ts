import { NextRequest } from 'next/server';
import { StatsApiQuerySchema } from '@/entities/analytics/statsApi.entities';
import { DASHBOARD_API_KEY_PREFIX } from '@/entities/dashboard/dashboardApiKey.entities';
import { validateDashboardApiKey } from '@/services/dashboard/dashboardApiKey.service';
import { queryEvents, querySessions } from '@/services/analytics/query.service';
import { checkStatsApiRateLimit } from '@/lib/stats-api/rate-limit';
import { statsApiRateLimitHitsTotal } from '@/lib/stats-api/metrics';
import { StatsApiError } from '@/lib/stats-api/errors';
import { QueryTimeoutError } from '@/lib/exceptions';
import { BEARER_CREDENTIALS } from '@/lib/access-tokens';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = req.headers.get('authorization')?.trim();
  if (!auth) return StatsApiError.missingAuthorization();

  const key = BEARER_CREDENTIALS.exec(auth)?.[1];
  if (!key) return StatsApiError.notBearer();

  // personal MCP tokens and OAuth access tokens are never looked up here
  if (!key.startsWith(DASHBOARD_API_KEY_PREFIX)) return StatsApiError.notDashboardApiKey();

  const result = await validateDashboardApiKey(key).catch((error: unknown) => {
    console.error('Stats API key lookup failed:', { error });
    return null;
  });
  if (!result) return StatsApiError.queryFailed();
  if (!result.valid) return StatsApiError.invalidApiKey(result.reason);

  const { dashboardId, siteId } = result.key;

  const { allowed, retryAfterMs } = checkStatsApiRateLimit(dashboardId);
  if (!allowed) {
    statsApiRateLimitHitsTotal.inc();
    return StatsApiError.rateLimited(retryAfterMs);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return StatsApiError.invalidJson();
  }

  const parsed = StatsApiQuerySchema.safeParse(body);
  if (!parsed.success) return StatsApiError.invalidQuery(parsed.error);

  const query = parsed.data;
  try {
    const results =
      query.kind === 'events' ? await queryEvents(query, siteId) : await querySessions(query, siteId);
    return Response.json({ kind: query.kind, results });
  } catch (error) {
    if (error instanceof QueryTimeoutError) {
      console.warn('Stats API query timed out:', { dashboardId });
      return StatsApiError.queryTimeout(error);
    }
    console.error('Stats API query failed:', { dashboardId, error });
    return StatsApiError.queryFailed();
  }
}

export const GET = StatsApiError.methodNotAllowed;
export const PUT = StatsApiError.methodNotAllowed;
export const PATCH = StatsApiError.methodNotAllowed;
export const DELETE = StatsApiError.methodNotAllowed;
