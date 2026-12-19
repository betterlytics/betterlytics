import 'server-only';

import type { AnalyticsQueryInput, QueryResponse } from '@/entities/analytics/query.entities';
import { planQuery } from '@/lib/analytics-query/planner';
import { runAnalyticsQuery } from '@/repositories/clickhouse/query.repository';

/** One site's analytics, for the stats API and MCP query and query_sessions. */
export async function queryAnalytics(query: AnalyticsQueryInput, siteId: string): Promise<QueryResponse> {
  return runAnalyticsQuery(planQuery(query), siteId);
}
