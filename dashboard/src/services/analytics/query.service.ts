import 'server-only';

import type { EventQueryInput, QueryResult, SessionQueryInput } from '@/entities/analytics/query.entities';
import { runEventQuery, runSessionQuery } from '@/repositories/clickhouse/query.repository';

/** One site's event metrics, for MCP query and the stats API. */
export async function queryEvents(input: EventQueryInput, siteId: string): Promise<QueryResult> {
  return runEventQuery(input, siteId);
}

/** One site's session metrics, for MCP query_sessions and the stats API. */
export async function querySessions(input: SessionQueryInput, siteId: string): Promise<QueryResult> {
  return runSessionQuery(input, siteId);
}
