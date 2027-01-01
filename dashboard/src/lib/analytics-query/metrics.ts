import { Counter } from 'prom-client';

export const analyticsQueriesRefusedTotal = new Counter({
  name: 'analytics_queries_refused_total',
  help: 'Stats API and MCP queries refused after waiting for a slot, by the limit that stayed full',
  labelNames: ['reason'] as const,
});
