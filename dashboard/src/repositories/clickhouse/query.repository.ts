import { ClickHouseError } from '@clickhouse/client';
import { clickhouse } from '@/lib/clickhouse';
import { createWaitingConcurrencyCap } from '@/lib/concurrency-cap';
import { QueryMemoryLimitError, QueryTimeoutError, TooManyQueriesError } from '@/lib/exceptions';
import {
  QUERY_MEMORY_LIMIT_GB,
  QUERY_TIME_LIMIT_SECONDS,
  QueryResultSchema,
  type QueryResponse,
  type QueryResult,
} from '@/entities/analytics/query.entities';
import type { QueryPlan } from '@/lib/analytics-query/planner';
import { analyticsQueriesRefusedTotal } from '@/lib/analytics-query/metrics';
import { buildAnalyticsQuery, type BuiltQuery } from '@/lib/analytics-query/query-builder/builder';
import { formatBucketDate, formatLocalTime } from '@/lib/analytics-query/query-builder/buckets';

const TIMEOUT_EXCEEDED = '159';
const MEMORY_LIMIT_EXCEEDED = '241';
// ClickHouse names the memory tracker in the message. A query over its own limit gets "Query"; the same code also
// comes when the whole server runs out ("(total) memory limit exceeded"), which is no fault of the query.
const QUERY_MEMORY_LIMIT_MESSAGE = 'Query memory limit exceeded';

const QUERY_MEMORY_LIMIT_BYTES = QUERY_MEMORY_LIMIT_GB * 1_000_000_000;
const QUERY_LIMITS = {
  max_execution_time: QUERY_TIME_LIMIT_SECONDS,
  max_memory_usage: String(QUERY_MEMORY_LIMIT_BYTES),
  // Without these a query never spills to disk: ClickHouse's own threshold is a share of the server's free memory,
  // not of the query's limit, so the query would fail at the limit instead. A sort spills only once it passes that
  // share as well, so the share for sorts is 0.
  max_bytes_before_external_group_by: String(QUERY_MEMORY_LIMIT_BYTES / 2),
  max_bytes_before_external_sort: String(QUERY_MEMORY_LIMIT_BYTES / 2),
  max_bytes_ratio_before_external_sort: 0,
};

// Stats API and MCP queries at once, per dashboard (by its site id) and in all. 6 leaves 4 of the ClickHouse
// client's 10 connections for the dashboard's own queries, and 6 times a query's memory limit must fit in memory.
const MAX_QUERIES_PER_DASHBOARD = 3;
const MAX_QUERIES_IN_TOTAL = 6;
const MAX_WAIT_FOR_SLOT_MS = 15_000;
const acquireQuerySlot = createWaitingConcurrencyCap(
  MAX_QUERIES_PER_DASHBOARD,
  MAX_QUERIES_IN_TOTAL,
  MAX_WAIT_FOR_SLOT_MS,
);

async function runLimitedQuery({ taggedSql, taggedParams }: BuiltQuery, siteId: string): Promise<QueryResult> {
  const slot = await acquireQuerySlot(siteId);
  if ('refused' in slot) {
    analyticsQueriesRefusedTotal.inc({ reason: slot.refused === 'key' ? 'dashboard' : 'total' });
    throw new TooManyQueriesError();
  }
  try {
    const result = await clickhouse
      .query(taggedSql, { params: taggedParams, clickhouseSettings: QUERY_LIMITS })
      .toPromise();
    return QueryResultSchema.parse(result);
  } catch (error) {
    if (error instanceof ClickHouseError && error.code === TIMEOUT_EXCEEDED) {
      throw new QueryTimeoutError(QUERY_TIME_LIMIT_SECONDS);
    }
    if (
      error instanceof ClickHouseError &&
      error.code === MEMORY_LIMIT_EXCEEDED &&
      error.message.startsWith(QUERY_MEMORY_LIMIT_MESSAGE)
    ) {
      throw new QueryMemoryLimitError(QUERY_MEMORY_LIMIT_GB);
    }
    throw error;
  } finally {
    slot.release();
  }
}

/**
 * One page of a site's query: rows keyed by date in a time series, then the requested dimensions and metrics, and
 * what ran. The query reads one row past the page, which only sets hasMore.
 */
export async function runAnalyticsQuery(plan: QueryPlan, siteId: string): Promise<QueryResponse> {
  const query = buildAnalyticsQuery(plan, siteId);
  const rows = await runLimitedQuery(query, siteId);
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
      granularity: granularity ?? null,
      limit: plan.limit,
      offset: plan.offset,
      hasMore: rows.length > plan.limit,
    },
  };
}
