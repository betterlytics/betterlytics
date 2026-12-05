import { clickhouse } from '@/lib/clickhouse';
import {
  QueryResultSchema,
  type EventQueryInput,
  type QueryResult,
  type SessionQueryInput,
} from '@/entities/analytics/query.entities';
import { buildQuery } from '@/lib/analytics-query/query-builder/builder';
import { buildSessionsQuery } from '@/lib/analytics-query/query-builder/sessionBuilder';

/** Rows of an event query for one site, keyed by the requested dimensions and metrics. */
export async function runEventQuery(input: EventQueryInput, siteId: string): Promise<QueryResult> {
  const { taggedSql, taggedParams } = buildQuery(input, siteId);
  const result = await clickhouse.query(taggedSql, { params: taggedParams }).toPromise();
  return QueryResultSchema.parse(result);
}

/** Rows of a session query for one site, keyed by the requested dimensions and metrics. */
export async function runSessionQuery(input: SessionQueryInput, siteId: string): Promise<QueryResult> {
  const { taggedSql, taggedParams } = buildSessionsQuery(input, siteId);
  const result = await clickhouse.query(taggedSql, { params: taggedParams }).toPromise();
  return QueryResultSchema.parse(result);
}
