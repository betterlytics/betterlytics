import { createSlidingWindowLimiter, type RateLimitResult } from '@/lib/rate-limit';

const WINDOW_MS = 60_000;
export const STATS_API_REQUESTS_PER_WINDOW = 60;

// Its own window per dashboard, apart from MCP's, so scripts can't use up an agent's requests and every key of a
// dashboard shares one allowance.
const checkKey = createSlidingWindowLimiter(WINDOW_MS, STATS_API_REQUESTS_PER_WINDOW);

export function checkStatsApiRateLimit(dashboardId: string): RateLimitResult {
  return checkKey(dashboardId);
}
