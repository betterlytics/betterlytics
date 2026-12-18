import { z } from 'zod';
import { safeSql, SQL, type SQLTaggedExpression } from '@/lib/safe-sql';
import { BASessionQuery, type SessionsTableSelectableColumn } from '@/lib/ba-session-query';
import { SessionMetricSql } from '@/lib/session-metrics-sql';
import { DIMENSIONS } from '@/lib/analytics-query/registry/dimensions';
import type { MetricKey } from '@/lib/analytics-query/registry/metrics';
import type { QueryPart, QueryPlan } from '@/lib/analytics-query/planner';
import {
  aliasSql,
  andAll,
  dimensionAliases,
  isSessionPageColumn,
  pageFilterSql,
  toQueryFilters,
  type PartContext,
} from '@/lib/analytics-query/query-builder/sql';

type SessionsPart = Extract<QueryPart, { table: 'sessions' }>;

const SESSION_DIMENSION_COLUMNS = DIMENSIONS.flatMap((d) => ('sessionColumn' in d ? [d.sessionColumn] : []));

// Event filters keep the sessions with a matching event. The dashboard matches hostname on the session row instead.
const BRIDGED_COLUMNS = DIMENSIONS.flatMap((d) =>
  d.scope === 'event' && !isSessionPageColumn(d.filterColumn) ? [d.filterColumn] : [],
);
const SessionColumnSchema = z.enum(
  SESSION_DIMENSION_COLUMNS as [SessionsTableSelectableColumn, ...SessionsTableSelectableColumn[]],
);

type SessionMetricSqlDefinition = {
  /** Session columns the expression reads. */
  columns: SessionsTableSelectableColumn[];
  expression: SQLTaggedExpression;
  /** Overrides `expression` in time series, for metrics that are not simply re-aggregated per bucket. */
  timeSeriesExpression?: SQLTaggedExpression;
};

const SESSION_METRIC_SQL: Partial<Record<MetricKey, SessionMetricSqlDefinition>> = {
  sessions: { columns: [], expression: safeSql`${SessionMetricSql.sessions} AS sessions` },
  visitors: {
    columns: ['visitor_id'],
    expression: safeSql`uniq(visitor_id) AS visitors`,
    // first_session_created_at comes from the window over each visitor (and group) below
    timeSeriesExpression: safeSql`uniqIf(visitor_id, session_created_at = first_session_created_at) AS visitors`,
  },
  bounce_rate: {
    columns: ['pageview_count'],
    expression: safeSql`round(${SessionMetricSql.bounceRate}, 1) AS bounce_rate`,
  },
  avg_session_duration: {
    columns: ['session_start', 'session_end', 'pageview_count'],
    expression: safeSql`round(${SessionMetricSql.avgVisitDuration}) AS avg_session_duration`,
  },
  pages_per_session: {
    columns: ['pageview_count'],
    expression: safeSql`round(${SessionMetricSql.pagesPerSession}, 1) AS pages_per_session`,
  },
};

function metricSqlOf(metric: MetricKey): SessionMetricSqlDefinition {
  const definition = SESSION_METRIC_SQL[metric];
  if (!definition) throw new Error(`${metric} is not a sessions metric`);
  return definition;
}

/**
 * One sessions part. Sessions are picked by when they started and filtered like the dashboard's session queries;
 * entry and exit page filters apply on top, to the selected sessions.
 */
export function buildSessionPart(part: SessionsPart, plan: QueryPlan, ctx: PartContext): SQLTaggedExpression {
  const isTimeSeries = Boolean(ctx.granularity);
  const metrics = part.metrics.map((metric) => ({ key: metric, ...metricSqlOf(metric) }));

  const dimensions = plan.dimensions.map((dimension) => {
    if (dimension.parsed.kind !== 'fixed' || !dimension.parsed.definition.sessionColumn) {
      throw new Error(`${dimension.name} is not a sessions dimension`);
    }
    const column = SessionColumnSchema.parse(dimension.parsed.definition.sessionColumn);
    return { column, columnSql: SQL.Unsafe(column), alias: aliasSql(dimension.alias) };
  });

  const countsFirstSessions = isTimeSeries && metrics.some((m) => m.timeSeriesExpression);
  const pageColumns = plan.filters.map((filter) => filter.column).filter(isSessionPageColumn);

  const columns = new Set<SessionsTableSelectableColumn>([
    ...(isTimeSeries ? (['session_created_at'] as const) : []),
    ...(countsFirstSessions ? (['visitor_id'] as const) : []),
    ...metrics.flatMap((m) => m.columns),
    ...dimensions.map((d) => d.column),
    ...pageColumns,
  ]);

  const sessionSubQuery = BASessionQuery.getSessionTableSubQuery(
    [...columns],
    toQueryFilters(plan.filters, 'filter'),
    ctx.siteId,
    ctx.startDateTime,
    ctx.endDateTime,
    true,
    { bridgedColumns: BRIDGED_COLUMNS },
  );

  const dimensionColumns = dimensions.map((d) => d.columnSql);

  // Breakdowns leave out sessions without a value for any requested dimension.
  const sessionWhere = andAll([
    ...pageFilterSql(plan.filters, 'page_filter'),
    ...dimensionColumns.map((column) => safeSql`${column} != ''`),
  ]);

  // A visitor counts once, in the bucket of their first selected session (per group).
  const firstSessionWindow = countsFirstSessions
    ? safeSql`, min(session_created_at) OVER (PARTITION BY ${SQL.SEPARATOR([safeSql`visitor_id`, ...dimensionColumns])}) AS first_session_created_at`
    : safeSql``;

  const sessions = safeSql`(
    SELECT *${firstSessionWindow}
    FROM ${sessionSubQuery}
    WHERE ${sessionWhere}
  )`;

  const dimensionSelects = dimensions.map((d) => safeSql`${d.columnSql} AS ${d.alias}`);
  const groupKeys = dimensionAliases(plan);

  if (!ctx.granularity) {
    return safeSql`
      SELECT ${SQL.SEPARATOR([...dimensionSelects, ...metrics.map((m) => m.expression)])}
      FROM ${sessions}
      ${groupKeys.length > 0 ? safeSql`GROUP BY ${SQL.SEPARATOR(groupKeys)}` : safeSql``}
    `;
  }

  const { granularityFunc } = BASessionQuery.getSessionStartRange(
    ctx.granularity,
    ctx.timezone,
    ctx.startDateTime,
    ctx.endDateTime,
  );
  return safeSql`
    SELECT ${SQL.SEPARATOR([
      safeSql`${granularityFunc('session_created_at')} AS date`,
      ...dimensionSelects,
      ...metrics.map((m) => m.timeSeriesExpression ?? m.expression),
    ])}
    FROM ${sessions}
    GROUP BY ${SQL.SEPARATOR([safeSql`date`, ...groupKeys])}
  `;
}
