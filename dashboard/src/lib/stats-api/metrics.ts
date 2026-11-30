import { Counter } from 'prom-client';

export const statsApiRateLimitHitsTotal = new Counter({
  name: 'stats_api_rate_limit_hits_total',
  help: 'Total number of stats API requests rejected by the per-dashboard rate limiter',
});
