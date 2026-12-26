import { z } from 'zod';
import type { RevenueScope } from '@/entities/analytics/revenue.entities';
import { BAQuery } from '@/lib/ba-query';
import { BASessionQuery, type SessionsTableSelectableColumn } from '@/lib/ba-session-query';
import { RevenueMetricSql, revenueRowsSql, splitRevenueFilters } from '@/lib/revenue-sql';
import { prefixParams, safeSql, SQL, type SQLTaggedExpression } from '@/lib/safe-sql';
import type { McpQueryRevenueInput, McpSessionFilter } from '@/mcp/entities/mcp.entities';
import { splitSessionFilters } from '@/mcp/query-builder/sessionBuilder';
import {
  getRevenueDimensionByKey,
  NOT_MATCHED,
  REVENUE_DIMENSION_KEYS,
  REVENUE_DIMENSIONS,
} from '@/mcp/registry/revenueDimensions';
import { getRevenueMetricByKey, REVENUE_METRIC_KEYS } from '@/mcp/registry/revenueMetrics';
import { resolveTimeRange } from '@/mcp/utils/resolveTimeRange';

const SqlIdentifierSchema = z.enum([
  ...REVENUE_DIMENSION_KEYS,
  ...REVENUE_METRIC_KEYS,
  ...(REVENUE_DIMENSIONS.map(({ column }) => column) as [string, ...string[]]),
]);

/** The builder's only raw SQL: the name is parsed against the fixed list above before it is injected. */
function identifierSql(name: string) {
  return SQL.Unsafe(SqlIdentifierSchema.parse(name));
}

type Range = { startDateTime: string; endDateTime: string };

/** The visits that pass these filters, as a subquery with these columns. */
function visitsSql(
  filters: McpSessionFilter[],
  siteId: string,
  columns: SessionsTableSelectableColumn[],
  { startDateTime, endDateTime }: Range,
): SQLTaggedExpression {
  const { queryFilters, pageFilterColumns, pageFilterSql } = splitSessionFilters(filters);
  const sessions = BASessionQuery.getSessionTableSubQuery(
    [...new Set([...columns, ...pageFilterColumns])],
    queryFilters,
    siteId,
    startDateTime,
    endDateTime,
  );
  if (pageFilterSql.length === 0) return sessions;
  return safeSql`(
    SELECT ${SQL.SEPARATOR(columns.map((column) => SQL.Unsafe(column)))} FROM ${sessions} WHERE ${SQL.AND(pageFilterSql)}
  )`;
}

/** Splits the filters of a query into those on the payments themselves and those on their visits. */
export function splitQueryFilters({ filters = [] }: McpQueryRevenueInput) {
  const usable = filters.filter(({ values }) => values.every(Boolean));
  return { usable, ...splitRevenueFilters(usable) };
}

/**
 * Aggregates payments for the query_revenue tool. Unlike query_sessions it keeps rows without a value, or money that
 * wasn't matched to a visit would vanish from every breakdown. `oldestVisit` is only needed with filters on visits.
 */
export function buildRevenueQuery(
  input: McpQueryRevenueInput,
  scope: RevenueScope,
  oldestVisit: string | null,
): SQLTaggedExpression {
  const { startDateTime, endDateTime, granularity } = resolveTimeRange(input);
  const isTimeSeries = Boolean(input.granularity);

  const metrics = [...new Set(input.metrics)].map((key) => {
    const metric = getRevenueMetricByKey(key);
    if (!metric) throw new Error(`Unknown metric: ${key}`);
    return metric;
  });
  const dimensions = [...new Set(input.dimensions ?? [])].map((key) => {
    const dimension = getRevenueDimensionByKey(key);
    if (!dimension) throw new Error(`Unknown dimension: ${key}`);
    return { ...dimension, keySql: identifierSql(dimension.key), columnSql: identifierSql(dimension.column) };
  });

  const { usable, own, ofVisit } = splitQueryFilters(input);
  const ownFilters = splitSessionFilters(own);
  const payments = revenueRowsSql(scope, {
    from: startDateTime,
    to: endDateTime,
    filters: [
      ...(ownFilters.queryFilters.length > 0 ? BAQuery.getFilterQuery(ownFilters.queryFilters) : []),
      ...ownFilters.pageFilterSql,
    ],
    visits:
      ofVisit.length > 0
        ? visitsSql(ofVisit, scope.siteId, ['session_id'], {
            startDateTime: oldestVisit ?? endDateTime,
            endDateTime,
          })
        : undefined,
  });

  const { fill, timeWrapper, granularityFunc } = BAQuery.getTimestampRange(
    granularity,
    input.timezone,
    startDateTime,
    endDateTime,
  );
  const dateSql = isTimeSeries ? [safeSql`date`] : [];
  const groupBy = (keys: SQLTaggedExpression[]) =>
    keys.length > 0 ? safeSql`GROUP BY ${SQL.SEPARATOR(keys)}` : safeSql``;
  const groupKeys = [...dateSql, ...dimensions.map(({ keySql }) => keySql)];

  // Without other dimensions, every day gets a row. One with visits and no payments earned 0 per visit
  const isFilled = isTimeSeries && dimensions.length === 0;
  const withVisits = metrics.some(({ expression }) => expression === null);
  const revenuePerVisit = safeSql`if(visited.visits > 0, round(earned.new_revenue / visited.visits, 4), NULL) AS revenue_per_visit`;
  const selectKeys =
    isFilled && withVisits
      ? [safeSql`greatest(earned.date, visited.date) AS date`]
      : groupKeys.map((key) => safeSql`earned.${key} AS ${key}`);

  const earned = safeSql`(
    SELECT ${SQL.SEPARATOR([
      ...(isTimeSeries ? [safeSql`${granularityFunc('timestamp')} AS date`] : []),
      ...dimensions.map(({ of, keySql, columnSql }) =>
        of === 'visit'
          ? safeSql`if(matched_by = 'none', ${SQL.String({ notMatched: NOT_MATCHED })}, toString(${columnSql})) AS ${keySql}`
          : safeSql`toString(${columnSql}) AS ${keySql}`,
      ),
      ...metrics.flatMap(({ expression }) => expression ?? []),
      ...(withVisits ? [safeSql`${RevenueMetricSql.newRevenue} AS new_revenue`] : []),
    ])}
    FROM ${payments}
    ${groupBy(groupKeys)}
  )`;

  const query = safeSql`
    SELECT ${SQL.SEPARATOR([
      ...selectKeys,
      ...metrics.map(({ key, expression }) =>
        expression ? safeSql`earned.${identifierSql(key)} AS ${identifierSql(key)}` : revenuePerVisit,
      ),
    ])}
    FROM ${earned} AS earned
    ${withVisits ? joinVisits() : safeSql``}
    ORDER BY ${isTimeSeries ? safeSql`date ASC ${isFilled ? fill : safeSql``}` : orderBy()}
    LIMIT ${SQL.UInt32({ limit: input.limit })}
  `;
  return isTimeSeries ? timeWrapper(query) : query;

  function orderBy(): SQLTaggedExpression {
    return safeSql`${identifierSql(input.orderBy ?? metrics[0].key)} ${input.order === 'asc' ? safeSql`ASC` : safeSql`DESC`}`;
  }

  /** The visits that started in the range, by the same date and dimensions. */
  function joinVisits(): SQLTaggedExpression {
    const { granularityFunc: visitGranularityFunc } = BASessionQuery.getSessionStartRange(
      granularity,
      input.timezone,
      startDateTime,
      endDateTime,
    );
    const columns = dimensions.map(({ column }) => column as SessionsTableSelectableColumn);
    const sessions = visitsSql(
      usable,
      scope.siteId,
      [...new Set<SessionsTableSelectableColumn>(['session_created_at', ...columns])],
      { startDateTime, endDateTime },
    );
    const visited = safeSql`(
      SELECT ${SQL.SEPARATOR([
        ...(isTimeSeries ? [safeSql`${visitGranularityFunc('session_created_at')} AS date`] : []),
        ...dimensions.map(({ keySql, columnSql }) => safeSql`toString(${columnSql}) AS ${keySql}`),
        safeSql`count() AS visits`,
      ])}
      FROM ${sessions}
      ${groupBy(groupKeys)}
    )`;
    const table = safeSql`${prefixParams(visited, 'visited_')} AS visited`;
    if (groupKeys.length === 0) return safeSql`CROSS JOIN ${table}`;
    const isSameGroup = groupKeys.map((key) => safeSql`visited.${key} = earned.${key}`);
    return safeSql`${isFilled ? safeSql`FULL` : safeSql`LEFT`} JOIN ${table} ON ${SQL.AND(isSameGroup)}`;
  }
}
