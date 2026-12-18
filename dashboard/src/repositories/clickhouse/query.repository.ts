import { ClickHouseError } from '@clickhouse/client';
import { clickhouse } from '@/lib/clickhouse';
import { QueryTimeoutError } from '@/lib/exceptions';
import {
  QUERY_TIME_LIMIT_SECONDS,
  QueryResultSchema,
  type EventQueryInput,
  type QueryResult,
  type SessionQueryInput,
} from '@/entities/analytics/query.entities';
import { buildQuery } from '@/lib/analytics-query/query-builder/builder';
import { buildSessionsQuery } from '@/lib/analytics-query/query-builder/sessionBuilder';

const TIMEOUT_EXCEEDED = '159';

async function runLimitedQuery({
  taggedSql,
  taggedParams,
}: {
  taggedSql: string;
  taggedParams: Record<string, unknown>;
}): Promise<QueryResult> {
  try {
    const result = await clickhouse
      .query(taggedSql, {
        params: taggedParams,
        clickhouseSettings: { max_execution_time: QUERY_TIME_LIMIT_SECONDS },
      })
      .toPromise();
    return QueryResultSchema.parse(result);
  } catch (error) {
    if (error instanceof ClickHouseError && error.code === TIMEOUT_EXCEEDED) {
      throw new QueryTimeoutError(QUERY_TIME_LIMIT_SECONDS);
    }
    throw error;
  }
}

/** Rows of an event query for one site, keyed by the requested dimensions and metrics. */
export async function runEventQuery(input: EventQueryInput, siteId: string): Promise<QueryResult> {
  return runLimitedQuery(buildQuery(input, siteId));
}

/** Rows of a session query for one site, keyed by the requested dimensions and metrics. */
export async function runSessionQuery(input: SessionQueryInput, siteId: string): Promise<QueryResult> {
  return runLimitedQuery(buildSessionsQuery(input, siteId));
}
