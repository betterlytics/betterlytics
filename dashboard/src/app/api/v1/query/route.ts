import { NextRequest } from 'next/server';
import { StatsApiQuerySchema, toStatsApiResponse } from '@/entities/analytics/statsApi.entities';
import { DASHBOARD_API_KEY_PREFIX } from '@/entities/dashboard/dashboardApiKey.entities';
import { validateDashboardApiKey } from '@/services/dashboard/dashboardApiKey.service';
import { queryAnalytics } from '@/services/analytics/query.service';
import { checkStatsApiRateLimit } from '@/lib/stats-api/rate-limit';
import { statsApiRateLimitHitsTotal } from '@/lib/stats-api/metrics';
import { StatsApiError } from '@/lib/stats-api/errors';
import { QueryMemoryLimitError, QueryTimeoutError, TooManyQueriesError } from '@/lib/exceptions';
import { getDashboardCapabilities } from '@/lib/billing/capabilityAccess';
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
  if (!result) return StatsApiError.internalError();
  if (!result.valid) {
    return result.reason === 'expired' ? StatsApiError.apiKeyExpired() : StatsApiError.invalidApiKey();
  }

  const { dashboardId, siteId } = result.key;

  const { allowed, retryAfterMs } = checkStatsApiRateLimit(dashboardId);
  if (!allowed) {
    statsApiRateLimitHitsTotal.inc();
    return StatsApiError.rateLimited(retryAfterMs);
  }

  // A failed lookup is our error, not a missing plan
  const capabilities = await getDashboardCapabilities(dashboardId).catch((error: unknown) => {
    console.error('Stats API plan lookup failed:', { dashboardId, error });
    return null;
  });
  if (!capabilities) return StatsApiError.internalError();
  if (!capabilities.statsApi.statsApiEnabled) return StatsApiError.planRequired();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return StatsApiError.invalidJson();
  }

  const parsed = StatsApiQuerySchema.safeParse(body);
  if (!parsed.success) return StatsApiError.invalidQuery(parsed.error);

  try {
    return Response.json(toStatsApiResponse(await queryAnalytics(parsed.data, siteId)));
  } catch (error) {
    if (error instanceof TooManyQueriesError) return StatsApiError.tooManyQueries(error);
    if (error instanceof QueryTimeoutError) {
      console.warn('Stats API query timed out:', { dashboardId });
      return StatsApiError.queryTimeout(error);
    }
    if (error instanceof QueryMemoryLimitError) {
      console.warn('Stats API query hit the memory limit:', { dashboardId });
      return StatsApiError.queryMemoryLimit(error);
    }
    console.error('Stats API query failed:', { dashboardId, error });
    return StatsApiError.internalError();
  }
}

export const GET = StatsApiError.methodNotAllowed;
export const PUT = StatsApiError.methodNotAllowed;
export const PATCH = StatsApiError.methodNotAllowed;
export const DELETE = StatsApiError.methodNotAllowed;
