import 'server-only';

import {
  parseFilterColumn,
  QueryFilter,
  QueryFilterSchema,
  type TableFilterColumn,
} from '@/entities/analytics/filter.entities';
import { GranularityRangeValues } from '@/utils/granularityRanges';
import { z } from 'zod';
import { safeSql, SQL, type SQLTaggedExpression } from './safe-sql';
import { buildPropertyFilterSql } from './property-source-sql';
import { DateTimeString } from '@/types/dates';
import {
  filterColumnSql,
  filterColumnSqlForSession,
  filterValueToLikePattern,
  isMatchAnyValueFilter,
  matchAnyValueFilterSql,
} from './filter-sql';

// Filters
const MAIN_TABLE_FILTERS: TableFilterColumn[] = [
  'url',
  'event_type',
  'custom_event_name',
  'outbound_link_url',
];
const SESSION_TUPLE_COLUMNS: (TableFilterColumn | (typeof SESSIONS_TABLE_SELECTABLE_COLUMNS)[number])[] = [
  'entry_page',
  'exit_page',
  'referrer_source',
  'referrer_source_name',
  'referrer_search_term',
  'referrer_url',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
];

// Utility for filter query
const INTERNAL_FILTER_OPERATORS = {
  '=': {
    quantifier: safeSql`arrayExists`,
    operater: safeSql`ILIKE`,
  },
  '!=': {
    quantifier: safeSql`arrayAll`,
    operater: safeSql`NOT ILIKE`,
  },
} as const;

const TransformQueryFilterSchema = QueryFilterSchema.transform((filter) => ({
  ...filter,
  rawOperator: filter.operator,
  operator: INTERNAL_FILTER_OPERATORS[filter.operator],
  values: filter.values.map(filterValueToLikePattern),
}));

// Selectors
const SESSIONS_TABLE_SELECTABLE_COLUMNS = [
  'site_id',
  'session_created_at',
  'session_id',
  'session_start',
  'session_end',
  'pageview_count',
  'entry_page',
  'exit_page',
  'visitor_id',
  'domain',
  'device_type',
  'browser',
  'browser_version',
  'os',
  'os_version',
  'country_code',
  'subdivision_code',
  'city',
  'referrer_source',
  'referrer_source_effective',
  'referrer_source_name',
  'referrer_search_term',
  'referrer_url',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
] as const;

// Utilities for selectors
const SESSIONS_TABLE_SELECT_VALIDATOR = z.enum(SESSIONS_TABLE_SELECTABLE_COLUMNS);
export type SessionsTableSelectableColumn = z.infer<typeof SESSIONS_TABLE_SELECT_VALIDATOR>;

function getSessionSelector(columns: SessionsTableSelectableColumn[]) {
  if (columns.length === 0) {
    return [safeSql`1`];
  }
  const parsedSelectors = SESSIONS_TABLE_SELECT_VALIDATOR.array().parse(columns);
  return parsedSelectors.map((sel) => buildSessionSelectColumn(sel));
}

function buildSessionSelectColumn(column: SessionsTableSelectableColumn) {
  const columnSql = SQL.Unsafe(column);
  if (SESSION_TUPLE_COLUMNS.includes(column)) {
    return safeSql`${columnSql}.2 as ${columnSql}`;
  }
  return columnSql;
}

/**
 * Build subquery for session table
 */
function getSessionTableSubQuery(
  columns: SessionsTableSelectableColumn[],
  queryFilters: QueryFilter[],
  siteId: string,
  startDate: DateTimeString,
  endDate: DateTimeString,
  finalize: boolean = true,
) {
  const selectors = getSessionSelector(columns);
  const filters = getSessionFilterQuery(queryFilters, siteId, startDate, endDate);

  const final = finalize ? safeSql`FINAL` : safeSql``;
  return safeSql`
    ( SELECT ${SQL.SEPARATOR(selectors)}
      FROM analytics.sessions ${final}
      WHERE site_id = ${SQL.String({ siteId })} AND session_created_at BETWEEN ${SQL.DateTime({ startDate })} AND ${SQL.DateTime({ endDate })} AND ${SQL.AND(filters)} )
  `;
}

/**
 * Each session's total pageviews, for tables whose rows only see part of a session's events
 * (one page, the first referrer, UTM-tagged pageviews). Join on session_id to judge engagement
 * by the whole session, the same as the Overview.
 */
function getSessionPageviewCountSubQuery(siteId: string, startDate: DateTimeString, endDate: DateTimeString) {
  return safeSql`
    ( SELECT session_id, sum(pageview_count) AS pageview_count
      FROM analytics.sessions
      WHERE site_id = ${SQL.String({ siteId })} AND session_created_at BETWEEN ${SQL.DateTime({ startDate })} AND ${SQL.DateTime({ endDate })}
      GROUP BY session_id )
  `;
}

type TransformedFilter = z.infer<typeof TransformQueryFilterSchema>;
type StandardFilter = TransformedFilter & { col: TableFilterColumn };
type GpFilter = TransformedFilter & { gpKey: string };
type CepFilter = TransformedFilter & { cepKey: string };

/**
 * Build query filters using `safeSql`
 */
function getSessionFilterQuery(
  queryFilters: QueryFilter[],
  siteId: string,
  startDate: DateTimeString,
  endDate: DateTimeString,
) {
  const nonEmptyFilters = queryFilters.filter(
    (filter) =>
      Boolean(filter.column) && Boolean(filter.operator) && filter.values.every((value) => Boolean(value)),
  );

  const transformed = TransformQueryFilterSchema.array().parse(nonEmptyFilters);

  if (transformed.length === 0) {
    return [safeSql`1=1`];
  }

  const stdFilters: StandardFilter[] = [];
  const gpFilters: GpFilter[] = [];
  const cepFilters: CepFilter[] = [];
  for (const filter of transformed) {
    const parsed = parseFilterColumn(filter.column);
    if (parsed.kind === 'standard') {
      stdFilters.push({ ...filter, col: parsed.col });
    } else if (parsed.source === 'gp') {
      gpFilters.push({ ...filter, gpKey: parsed.key });
    } else if (parsed.source === 'cep') {
      cepFilters.push({ ...filter, cepKey: parsed.key });
    } else {
      parsed.source satisfies never;
      throw new Error(`Unhandled property source: ${parsed.source}`);
    }
  }

  const eventsFilters = stdFilters.filter((filter) => MAIN_TABLE_FILTERS.includes(filter.col));

  const gpWhere = gpFilters.map((filter) => buildGlobalPropertyFilterQuery(filter));

  const sessionWhere = stdFilters
    .filter((filter) => !MAIN_TABLE_FILTERS.includes(filter.col))
    .map((filter) => buildSessionFilterQuery(filter));

  const baseWhere = [...gpWhere, ...sessionWhere];
  const WHERE = baseWhere.length > 0 ? baseWhere : [safeSql`1=1`];

  if (eventsFilters.length > 0 || cepFilters.length > 0) {
    return [...WHERE, ...buildEventsBridgeQueries(eventsFilters, cepFilters, siteId, startDate, endDate)];
  }

  return WHERE;
}

/**
 * Bridge event-scoped columns through analytics.events, since they don't exist
 * on session rows. `=` means "the session has a matching event"; `!=` must
 * exclude the whole session, so it becomes NOT IN over the positive match - a
 * per-event NOT ILIKE inside IN would pass any session with at least one other event.
 * Custom event property filters ride the same bridge as guarded positive matches,
 * so combined with event-column filters they must match the same event.
 */
function buildEventsBridgeQueries(
  eventsFilters: StandardFilter[],
  cepFilters: CepFilter[],
  siteId: string,
  startDate: DateTimeString,
  endDate: DateTimeString,
) {
  const bridge = (predicate: SQLTaggedExpression) =>
    safeSql`( SELECT session_id FROM analytics.events WHERE site_id = ${SQL.String({ siteId })} AND timestamp BETWEEN ${SQL.DateTime({ startDate })} AND ${SQL.DateTime({ endDate })} AND ${predicate} )`;

  const includes = [
    ...eventsFilters
      .filter((filter) => filter.rawOperator === '=')
      .map((filter) => ({ guard: EVENT_MATCH_TYPE_GUARDS[filter.col], match: buildFilterQuery(filter) })),
    ...cepFilters
      .filter((filter) => filter.rawOperator === '=')
      .map((filter) => ({ guard: CUSTOM_EVENT_GUARD, match: buildCustomEventPropertyMatch(filter) })),
  ];
  const excludes = [
    ...eventsFilters.filter((filter) => filter.rawOperator === '!=').map((filter) => buildEventMatchQuery(filter)),
    ...cepFilters.filter((filter) => filter.rawOperator === '!=').map((filter) => buildCustomEventPropertyMatch(filter)),
  ];

  const includeBridges = buildIncludePredicates(includes).map(
    (predicate) => safeSql`session_id IN ${bridge(predicate)}`,
  );

  return [
    ...includeBridges,
    ...(excludes.length > 0 ? [safeSql`session_id NOT IN ${bridge(safeSql`(${SQL.OR(excludes)})`)}`] : []),
  ];
}

type GuardedEventMatch = { guard: SQLTaggedExpression | undefined; match: SQLTaggedExpression };

/**
 * One IN-bridge per event type: columns carried by different event types can
 * never match on the same event row, so conjoining their guarded predicates
 * per-event would be unsatisfiable. Unguarded columns (url, event_type) join
 * every bridge, preserving same-event conjunction semantics within each type.
 */
function buildIncludePredicates(includes: GuardedEventMatch[]) {
  if (includes.length === 0) {
    return [];
  }

  const guards = [...new Set(includes.map(({ guard }) => guard))].filter((guard) => guard !== undefined);
  const unguarded = includes.filter(({ guard }) => !guard).map(({ match }) => match);

  if (guards.length === 0) {
    return [SQL.AND(unguarded)];
  }

  return guards.map((guard) =>
    SQL.AND([...includes.filter((include) => include.guard === guard).map(({ match }) => match), ...unguarded]),
  );
}

const CUSTOM_EVENT_GUARD = safeSql`event_type = 'custom'`;

/**
 * Pins event-scoped columns to the only event type that carries them. This
 * prunes both bridge subqueries on the (site_id, event_type, date) primary key
 * and keeps all-wildcard patterns (`*` → `%`) from matching events where the
 * column is unset - so `custom_event_name != *` reads "sessions with no custom
 * events" and `custom_event_name = *` reads "sessions with at least one".
 */
const EVENT_MATCH_TYPE_GUARDS: Partial<Record<TableFilterColumn, SQLTaggedExpression>> = {
  custom_event_name: CUSTOM_EVENT_GUARD,
  outbound_link_url: safeSql`event_type = 'outbound_link'`,
};

// Positive per-event match for filters negated at the session level via NOT IN
function buildEventMatchQuery(filter: StandardFilter) {
  const filterHash = hashFilterQuery(filter);
  const values = SQL.StringArray({ [`query_filter_${filterHash}`]: filter.values });
  const column = filterColumnSql(filter.col);
  const match = safeSql`arrayExists(pattern -> ${column} ILIKE pattern, ${values})`;
  const guard = EVENT_MATCH_TYPE_GUARDS[filter.col];
  return guard ? safeSql`(${guard} AND ${match})` : safeSql`(${match})`;
}

function hashFilterQuery(filter: z.infer<typeof TransformQueryFilterSchema>) {
  const str = JSON.stringify(filter);
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(16);
}

function buildFilterQuery(filter: StandardFilter) {
  const filterHash = hashFilterQuery(filter);
  const values = SQL.StringArray({ [`query_filter_${filterHash}`]: filter.values });
  const column = filterColumnSql(filter.col);
  const match = safeSql`${filter.operator.quantifier}(pattern -> ${column} ${filter.operator.operater} pattern, ${values})`;
  const guard = EVENT_MATCH_TYPE_GUARDS[filter.col];
  return guard ? safeSql`(${guard} AND ${match})` : match;
}

// Global-property filter against the unioned all_props on analytics.sessions.
// A session matches when at least one of its events carried a matching (key, value) pair.
// `*` wildcard (passed in as `%` after transform) against any value is treated as
// "key exists in this session".
function buildGlobalPropertyFilterQuery(filter: GpFilter) {
  const filterHash = hashFilterQuery(filter);
  const key = SQL.String({ [`gp_key_${filterHash}`]: filter.gpKey });
  const isEquals = filter.rawOperator === '=';

  if (isMatchAnyValueFilter(filter.values)) {
    return isEquals
      ? safeSql`arrayExists(t -> t.1 = ${key}, all_props)`
      : safeSql`NOT arrayExists(t -> t.1 = ${key}, all_props)`;
  }

  const values = SQL.StringArray({ [`gp_vals_${filterHash}`]: filter.values });
  const anyValueMatches = safeSql`arrayExists(t -> t.1 = ${key} AND arrayExists(v -> t.2 ILIKE v, ${values}), all_props)`;
  return isEquals ? anyValueMatches : safeSql`NOT ${anyValueMatches}`;
}

/* Always the equals-form: the NOT IN bridge needs the positive match, mirroring buildEventMatchQuery. */
function buildCustomEventPropertyMatch(filter: CepFilter) {
  const filterHash = hashFilterQuery(filter);
  const keySql = SQL.String({ [`cep_key_${filterHash}`]: filter.cepKey });
  const valuesSql = SQL.StringArray({ [`cep_vals_${filterHash}`]: filter.values });
  const match = buildPropertyFilterSql('cep', {
    keySql,
    valuesSql,
    values: filter.values,
    operator: INTERNAL_FILTER_OPERATORS['='],
    rawOperator: '=',
  });
  return safeSql`(${CUSTOM_EVENT_GUARD} AND ${match})`;
}

function buildSessionFilterQuery(filter: StandardFilter) {
  const column = filterColumnSqlForSession(filter.col, SESSION_TUPLE_COLUMNS);
  const filterHash = hashFilterQuery(filter);
  const values = SQL.StringArray({ [`query_filter_${filterHash}`]: filter.values });
  const quantifier = filter.operator.quantifier;
  const operator = filter.operator.operater;

  return (
    matchAnyValueFilterSql(filter.values, filter.rawOperator, column, filter.col) ??
    safeSql`${quantifier}(pattern -> ${column} ${operator} pattern, ${values})`
  );
}

// Utility for granularity
const GranularityIntervalSchema = z.enum([
  '1 MONTH',
  '1 WEEK',
  '1 DAY',
  '1 HOUR',
  '30 MINUTE',
  '15 MINUTE',
  '1 MINUTE',
]);
const granularityIntervalMapper = {
  month: GranularityIntervalSchema.enum['1 MONTH'],
  week: GranularityIntervalSchema.enum['1 WEEK'],
  day: GranularityIntervalSchema.enum['1 DAY'],
  hour: GranularityIntervalSchema.enum['1 HOUR'],
  minute_30: GranularityIntervalSchema.enum['30 MINUTE'],
  minute_15: GranularityIntervalSchema.enum['15 MINUTE'],
  minute_1: GranularityIntervalSchema.enum['1 MINUTE'],
} as const;

const DateColumnSchema = z.enum(['date', 'session_start', 'session_end', 'session_created_at']);

function getGranularityInterval(granularity: GranularityRangeValues) {
  const clickhouseInterval = granularityIntervalMapper[granularity];
  const validatedInterval = GranularityIntervalSchema.parse(clickhouseInterval);
  return safeSql`INTERVAL ${SQL.Unsafe(validatedInterval)}`;
}

/**
 * Returns SQL function to be used for granularity.
 * This will throw an exception if parameter is illegal
 */
function getGranularitySQLFunctionFromGranularityRange(granularity: GranularityRangeValues, timezone: string) {
  const clickhouseInterval = getGranularityInterval(granularity);
  return (column: z.infer<typeof DateColumnSchema>) => {
    const validatedColumn = DateColumnSchema.parse(column);
    const interval = safeSql`toStartOfInterval(${SQL.Unsafe(validatedColumn)}, ${clickhouseInterval}, ${SQL.String({ timezone })})`;
    return safeSql`${interval}`;
  };
}

function getSessionStartRange(
  granularity: GranularityRangeValues,
  timezone: string,
  startDate: DateTimeString,
  endDate: DateTimeString,
) {
  const start = SQL.DateTime({ startDate });
  const end = SQL.DateTime({ endDate });

  const interval = getGranularityInterval(granularity);

  const range = safeSql`session_created_at BETWEEN ${start} AND ${end}`;

  // Create the fill
  const intervalFrom = safeSql`toStartOfInterval(${start}, ${interval}, ${SQL.String({ timezone })})`;

  const isCoarseGranularity = granularity === 'week' || granularity === 'month';
  const intervalTo = isCoarseGranularity
    ? safeSql`toStartOfInterval(${end}, ${interval}, ${SQL.String({ timezone })}) + ${interval}`
    : safeSql`toStartOfInterval(addSeconds(${end}, 1), ${interval}, ${SQL.String({ timezone })})`;

  const fill = safeSql`WITH FILL FROM ${intervalFrom} TO ${intervalTo} STEP ${interval}`;

  // Wrapper for converting final date from user timezone to UTC
  // Note: toStartOfInterval with week/month returns Date type, not DateTime, hence the cast.
  // The zone makes a Date read as zone midnight; DateTime buckets keep their instant.
  const timeWrapper = (sql: ReturnType<typeof safeSql>) => {
    return safeSql`SELECT toTimezone(toDateTime64(date, 0, ${SQL.String({ timezone })}), 'UTC') as date, q.* EXCEPT (date) FROM (${sql}) q`;
  };

  // Granularity function
  const granularityFunc = getGranularitySQLFunctionFromGranularityRange(granularity, timezone);

  return {
    range,
    fill,
    timeWrapper,
    granularityFunc,
  };
}

export const BASessionQuery = {
  getSessionStartRange,
  getSessionTableSubQuery,
  getSessionPageviewCountSubQuery,
};
