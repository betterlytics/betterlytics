import { ClickHouseError } from '@clickhouse/client';
import { clickhouse } from '@/lib/clickhouse';
import { QueryTimeoutError } from '@/lib/exceptions';
import {
  QUERY_TIME_LIMIT_SECONDS,
  QueryResultSchema,
  responseGranularity,
  type QueryResponse,
  type QueryResult,
} from '@/entities/analytics/query.entities';
import type { QueryPlan } from '@/lib/analytics-query/planner';
import { buildAnalyticsQuery, type BuiltQuery } from '@/lib/analytics-query/query-builder/builder';
import { formatBucketDate, formatLocalTime } from '@/lib/analytics-query/query-builder/buckets';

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

/**
 * One page of a site's query: rows keyed by date in a time series, then the requested dimensions and metrics, and
 * what ran. The query reads one row past the page, which only sets hasMore.
 */
export async function runAnalyticsQuery(plan: QueryPlan, siteId: string): Promise<QueryResponse> {
  const query = buildAnalyticsQuery(plan, siteId);
  const rows = await runLimitedQuery(query);
  const { granularity, range } = query;
  const { timezone } = plan;
  const results = rows
    .slice(0, plan.limit)
    .map((row) =>
      Object.fromEntries([
        ...(granularity ? [['date', formatBucketDate(row.date, granularity, timezone)]] : []),
        ...plan.dimensions.map((dimension) => [dimension.name, row[dimension.alias]]),
        ...plan.metrics.map((metric) => [metric, row[metric]]),
      ]),
    );
  return {
    results,
    meta: {
      range: { start: formatLocalTime(range.start, timezone), end: formatLocalTime(range.end, timezone) },
      timezone,
      granularity: granularity ? responseGranularity(granularity) : null,
      limit: plan.limit,
      offset: plan.offset,
      hasMore: rows.length > plan.limit,
    },
  };
}
