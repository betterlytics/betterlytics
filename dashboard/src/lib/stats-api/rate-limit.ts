import { createMultiWindowLimiter, type RateLimitResult } from '@/lib/rate-limit';

export const STATS_API_REQUESTS_PER_MINUTE = 60;
/** Stops a script that calls in a loop by accident, which the limit per minute alone would let run all day. */
export const STATS_API_REQUESTS_PER_HOUR = 600;

// Its own windows per dashboard, apart from MCP's, so scripts can't use up an agent's requests and every key of a
// dashboard shares one allowance.
const checkKey = createMultiWindowLimiter([
  { windowMs: 60_000, maxRequests: STATS_API_REQUESTS_PER_MINUTE },
  { windowMs: 60 * 60_000, maxRequests: STATS_API_REQUESTS_PER_HOUR },
]);

export function checkStatsApiRateLimit(dashboardId: string): RateLimitResult {
  return checkKey(dashboardId);
}
