import { ClickHouseError } from '@clickhouse/client';
import { clickhouse } from '@/lib/clickhouse';
import { QueryTimeoutError } from '@/lib/exceptions';
import {
  QUERY_TIME_LIMIT_SECONDS,
  QueryResultSchema,
  type QueryResult,
} from '@/entities/analytics/query.entities';
import type { QueryPlan } from '@/lib/analytics-query/planner';
import { buildAnalyticsQuery, type BuiltQuery } from '@/lib/analytics-query/query-builder/builder';
import { formatBucketDate } from '@/lib/analytics-query/query-builder/buckets';

const TIMEOUT_EXCEEDED = '159';

async function runLimitedQuery({ taggedSql, taggedParams }: BuiltQuery): Promise<QueryResult> {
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

/** Rows of one site's query, keyed by date in a time series, then the requested dimensions and metrics. */
export async function runAnalyticsQuery(plan: QueryPlan, siteId: string): Promise<QueryResult> {
  const query = buildAnalyticsQuery(plan, siteId);
  const rows = await runLimitedQuery(query);
  const { granularity } = query;
  return rows.map((row) =>
    Object.fromEntries([
      ...(granularity ? [['date', formatBucketDate(row.date, granularity, plan.timezone)]] : []),
      ...plan.dimensions.map((dimension) => [dimension.name, row[dimension.alias]]),
      ...plan.metrics.map((metric) => [metric, row[metric]]),
    ]),
  );
}
