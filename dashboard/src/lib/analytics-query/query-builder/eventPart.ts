import { z } from 'zod';
import { safeSql, SQL, type SQLTaggedExpression } from '@/lib/safe-sql';
import { BAQuery } from '@/lib/ba-query';
import { BASessionQuery, type SessionsTableSelectableColumn } from '@/lib/ba-session-query';
import { PROPERTY_SQL } from '@/lib/property-source-sql';
import { EVENT_DIMENSION_COLUMNS } from '@/lib/analytics-query/registry/dimensions';
import type { MetricKey } from '@/lib/analytics-query/registry/metrics';
import type { PlannedDimension, QueryPart, QueryPlan } from '@/lib/analytics-query/planner';
import {
  aliasSql,
  andAll,
  dimensionAliases,
  isSessionPageColumn,
  pageFilterSql,
  toQueryFilters,
  type PartContext,
} from '@/lib/analytics-query/query-builder/sql';

const EventColumnSchema = z.enum(EVENT_DIMENSION_COLUMNS);

type EventsPart = Extract<QueryPart, { table: 'events' }>;

function dimensionSql({ parsed }: PlannedDimension, index: number): SQLTaggedExpression {
  if (parsed.kind === 'property') {
    return PROPERTY_SQL[parsed.source].sql.extractValue(SQL.String({ [`dimension_key_${index}`]: parsed.key }));
  }
  return SQL.Unsafe(EventColumnSchema.parse(parsed.definition.eventColumn));
}

// visitors and sessions count only the sessions that started in the range, as on the sessions table
function metricSql(metric: MetricKey, sessionStarted: SQLTaggedExpression): SQLTaggedExpression {
  switch (metric) {
    case 'visitors':
      return safeSql`uniqIf(visitor_id, ${sessionStarted}) AS visitors`;
    case 'sessions':
      return safeSql`uniqIf(session_id, ${sessionStarted}) AS sessions`;
    case 'pageviews':
      return safeSql`countIf(event_type = 'pageview') AS pageviews`;
    case 'custom_events':
      return safeSql`countIf(event_type = 'custom') AS custom_events`;
    case 'outbound_clicks':
      return safeSql`countIf(event_type = 'outbound_link') AS outbound_clicks`;
    case 'avg_scroll_depth':
      return safeSql`arrayAvg(maxMapIf([session_id], [toFloat64(scroll_depth_percentage)], event_type = 'engagement' AND scroll_depth_percentage IS NOT NULL).2) AS avg_scroll_depth`;
    case 'avg_time_on_page':
      return safeSql`arrayAvg(arrayFilter(x -> x > 0, sumMapIf([session_id], [toFloat64(page_duration_seconds)], event_type = 'engagement' AND page_duration_seconds > 0).2)) AS avg_time_on_page`;
    default:
      throw new Error(`${metric} is not an events metric`);
  }
}

/**
 * Events of the sessions that match the session filters (UTM, channel, referrer, entry and exit page). The events
 * of the range can belong to sessions that started before it, so the sessions are read from the earliest start
 * among them.
 */
function matchingSessionsSql(plan: QueryPlan, ctx: PartContext): SQLTaggedExpression | undefined {
  const filters = plan.filters.filter((filter) => filter.scope === 'session');
  if (filters.length === 0) return undefined;

  const site = SQL.String({ site_id: ctx.siteId });
  const start = SQL.DateTime({ start_date: ctx.startDateTime });
  const end = SQL.DateTime({ end_date: ctx.endDateTime });
  const earliestStart = safeSql`(SELECT ifNull(minOrNull(session_created_at), ${start}) FROM analytics.events WHERE site_id = ${site} AND timestamp BETWEEN ${start} AND ${end})`;

  const pageColumns = [...new Set(filters.map((f) => f.column).filter(isSessionPageColumn))];
  const sessions = BASessionQuery.getSessionTableSubQuery(
    ['session_id', ...pageColumns] satisfies SessionsTableSelectableColumn[],
    toQueryFilters(filters, 'session_filter'),
    ctx.siteId,
    ctx.startDateTime,
    ctx.endDateTime,
    true,
    { createdFrom: earliestStart },
  );
  return safeSql`session_id IN (SELECT session_id FROM ${sessions} WHERE ${andAll(pageFilterSql(filters, 'session_page_filter'))})`;
}

/** One events part: rows keyed by the dimension aliases, plus date in a time series. */
export function buildEventPart(part: EventsPart, plan: QueryPlan, ctx: PartContext): SQLTaggedExpression {
  const site = SQL.String({ site_id: ctx.siteId });
  const start = SQL.DateTime({ start_date: ctx.startDateTime });
  const end = SQL.DateTime({ end_date: ctx.endDateTime });
  const sessionStarted = safeSql`session_created_at BETWEEN ${start} AND ${end}`;

  const dimensions = plan.dimensions.map((dimension, index) => ({
    expression: dimensionSql(dimension, index),
    alias: aliasSql(dimension.alias),
  }));
  const eventFilters = plan.filters.filter((filter) => filter.scope !== 'session');
  const matchingSessions = matchingSessionsSql(plan, ctx);

  const where = andAll([
    safeSql`site_id = ${site}`,
    safeSql`timestamp BETWEEN ${start} AND ${end}`,
    ...BAQuery.getFilterQuery(toQueryFilters(eventFilters, 'event_filter')),
    ...(matchingSessions ? [matchingSessions] : []),
    // Breakdowns leave out rows without a value, as the sessions table does
    ...dimensions.map(({ expression }) => safeSql`${expression} != ''`),
    ...(part.bucket === 'event_time' ? [] : [sessionStarted]),
  ]);
  const dimensionSelects = dimensions.map(({ expression, alias }) => safeSql`${expression} AS ${alias}`);
  const groupKeys = dimensionAliases(plan);

  if (!ctx.granularity) {
    const selects = [...dimensionSelects, ...part.metrics.map((metric) => metricSql(metric, sessionStarted))];
    return safeSql`
      SELECT ${SQL.SEPARATOR(selects)}
      FROM analytics.events
      WHERE ${where}
      ${groupKeys.length > 0 ? safeSql`GROUP BY ${SQL.SEPARATOR(groupKeys)}` : safeSql``}
    `;
  }

  const { granularityFunc } = BAQuery.getTimestampRange(
    ctx.granularity,
    ctx.timezone,
    ctx.startDateTime,
    ctx.endDateTime,
  );
  const seriesKeys = [safeSql`date`, ...groupKeys];

  if (part.bucket === 'first_session') {
    // A visitor counts once, in the bucket where their first session in the range started (per group)
    return safeSql`
      SELECT ${SQL.SEPARATOR([safeSql`${granularityFunc('custom_date')} AS date`, ...groupKeys, safeSql`uniq(visitor_id) AS visitors`])}
      FROM (
        SELECT ${SQL.SEPARATOR([safeSql`visitor_id`, ...dimensionSelects, safeSql`min(session_created_at) AS custom_date`])}
        FROM analytics.events
        WHERE ${where}
        GROUP BY ${SQL.SEPARATOR([safeSql`visitor_id`, ...groupKeys])}
      )
      GROUP BY ${SQL.SEPARATOR(seriesKeys)}
    `;
  }

  const bucket =
    part.bucket === 'session_start'
      ? BASessionQuery.getSessionStartRange(
          ctx.granularity,
          ctx.timezone,
          ctx.startDateTime,
          ctx.endDateTime,
        ).granularityFunc('session_created_at')
      : granularityFunc('timestamp');
  const selects = [
    safeSql`${bucket} AS date`,
    ...dimensionSelects,
    ...part.metrics.map((metric) =>
      metric === 'sessions' ? safeSql`uniq(session_id) AS sessions` : metricSql(metric, sessionStarted),
    ),
  ];
  return safeSql`
    SELECT ${SQL.SEPARATOR(selects)}
    FROM analytics.events
    WHERE ${where}
    GROUP BY ${SQL.SEPARATOR(seriesKeys)}
  `;
}
