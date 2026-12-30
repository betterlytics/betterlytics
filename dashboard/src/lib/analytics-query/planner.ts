import type { FilterColumn, FilterOperator } from '@/entities/analytics/filter.entities';
import { PROPERTY_SOURCES } from '@/entities/analytics/propertySources';
import {
  queryFieldIssues,
  resolveQueryLimit,
  type AnalyticsQueryInput,
  type QueryFieldNames,
  type QueryFilterOperator,
  type QueryGranularity,
} from '@/entities/analytics/query.entities';
import { findMetric, getMetric, type FieldScope, type MetricKey } from '@/lib/analytics-query/registry/metrics';
import {
  dimensionScope,
  parseDimension,
  type DimensionName,
  type ParsedDimension,
  type SessionPageColumn,
} from '@/lib/analytics-query/registry/dimensions';

export type QueryTable = 'events' | 'sessions';

/**
 * How an events part buckets a time series. Pageviews and other event counts go by when the event happened; to
 * count like the sessions table, sessions go by when they started and visitors by when their first session started.
 */
export type EventBucket = 'event_time' | 'session_start' | 'first_session';

export type QueryPart =
  { table: 'events'; bucket: EventBucket; metrics: MetricKey[] } | { table: 'sessions'; metrics: MetricKey[] };

export type PlannedDimension = { name: DimensionName; alias: string; parsed: ParsedDimension };

/** A filter in the dashboard's own column names, which the SQL builders take. */
export type PlannedFilter = {
  scope: FieldScope;
  column: FilterColumn | SessionPageColumn;
  operator: FilterOperator;
  values: string[];
};

export type QueryPlan = Pick<AnalyticsQueryInput, 'timeRange' | 'startDate' | 'endDate' | 'timezone'> & {
  granularity?: QueryGranularity;
  metrics: MetricKey[];
  dimensions: PlannedDimension[];
  filters: PlannedFilter[];
  parts: QueryPart[];
  /** A metric key, a dimension alias or date. */
  orderBy: string;
  order: 'asc' | 'desc';
  limit: number;
  offset: number;
};

/** Why a query can't run. `incompatible_fields` are valid alone but can't be combined in one query. */
type QueryIssue = {
  code: 'invalid_value' | 'incompatible_fields';
  path: (string | number)[];
  message: string;
};

const OPERATORS: Record<QueryFilterOperator, FilterOperator> = { is: '=', is_not: '!=' };

const SCOPE_WORDS: Record<Exclude<FieldScope, 'either'>, string> = {
  event: 'belongs to each event',
  session: 'belongs to the whole session',
};

function unique<T>(values: readonly T[] | undefined): T[] {
  return [...new Set(values ?? [])];
}

type ScopedDimension = { name: string; index: number; scope: FieldScope };

function scopedDimensions(dimensions: readonly string[] | undefined): ScopedDimension[] {
  return (dimensions ?? []).flatMap((name, index) => {
    const parsed = parseDimension(name);
    return parsed ? [{ name, index, scope: dimensionScope(parsed) }] : [];
  });
}

function breakdownHint(metric: string, dimension: string): string {
  if (dimension === 'page') return ' Use entry_page to break sessions down by the page they started on.';
  if (metric === 'pageviews') return ` Use pages_per_session for the pages viewed per session by ${dimension}.`;
  return '';
}

function hasPage(query: Pick<AnalyticsQueryInput, 'dimensions' | 'filters'>) {
  return (query.dimensions ?? []).includes('page') || (query.filters ?? []).some((f) => f.dimension === 'page');
}

/** Why the query can't run, at the field each problem is about. Empty when the plan below can be built. */
export function planIssues(query: Pick<AnalyticsQueryInput, 'metrics' | 'dimensions' | 'filters'>): QueryIssue[] {
  const issues: QueryIssue[] = [];
  const dimensions = scopedDimensions(query.dimensions);
  const eventDimension = dimensions.find((d) => d.scope === 'event');
  const sessionDimension = dimensions.find((d) => d.scope === 'session');

  if (eventDimension && sessionDimension) {
    const later = eventDimension.index > sessionDimension.index ? eventDimension : sessionDimension;
    issues.push({
      code: 'incompatible_fields',
      path: ['dimensions', later.index],
      message: `${eventDimension.name} and ${sessionDimension.name} can't be combined: ${eventDimension.name} ${SCOPE_WORDS.event}, and ${sessionDimension.name} ${SCOPE_WORDS.session}.`,
    });
    return issues;
  }

  query.metrics.forEach((metric, index) => {
    const definition = findMetric(metric);
    if (!definition) return;
    const { scope, perPage } = definition;
    const conflict = scope === 'event' ? sessionDimension : scope === 'session' ? eventDimension : undefined;
    if (conflict) {
      const what = scope === 'event' ? 'counts events' : 'describes whole sessions';
      issues.push({
        code: 'incompatible_fields',
        path: ['metrics', index],
        message: `${metric} can't be broken down by ${conflict.name}: ${metric} ${what}, and ${conflict.name} ${SCOPE_WORDS[conflict.scope as 'event' | 'session']}.${breakdownHint(metric, conflict.name)}`,
      });
    } else if (perPage && !hasPage(query)) {
      issues.push({
        code: 'incompatible_fields',
        path: ['metrics', index],
        message: `${metric} is measured per page: add page to dimensions or filters.`,
      });
    }
  });

  return issues;
}

/** Every reason a query of valid fields can't run, in the field names of the surface that took it. */
export function queryIssues(query: AnalyticsQueryInput, names: QueryFieldNames): QueryIssue[] {
  const fieldIssues = queryFieldIssues(query, names).map(({ path, message }): QueryIssue => ({
    code: 'invalid_value',
    path: [path],
    message,
  }));
  return [...fieldIssues, ...planIssues(query)];
}

function tableOf(metric: MetricKey, dimensionScopes: FieldScope[]): QueryTable {
  const { scope } = getMetric(metric);
  if (scope === 'event') return 'events';
  if (scope === 'session') return 'sessions';
  // visitors and sessions count the same on both tables; the sessions table is the one the dashboard's cards read
  return dimensionScopes.includes('event') ? 'events' : 'sessions';
}

function eventParts(metrics: MetricKey[], granularity: QueryGranularity | undefined): QueryPart[] {
  if (!granularity) return [{ table: 'events', bucket: 'event_time', metrics }];
  const bucketOf = (metric: MetricKey): EventBucket =>
    metric === 'visitors' ? 'first_session' : metric === 'sessions' ? 'session_start' : 'event_time';
  const buckets = unique(metrics.map(bucketOf));
  return buckets.map((bucket) => ({
    table: 'events' as const,
    bucket,
    metrics: metrics.filter((metric) => bucketOf(metric) === bucket),
  }));
}

function parsedDimension(name: string): ParsedDimension {
  const parsed = parseDimension(name);
  if (!parsed) throw new Error(`Unknown dimension "${name}"`);
  return parsed;
}

/**
 * `*` next to other values already matches every value, so it stands alone: the SQL builders read only a lone `*` as
 * "has a value", and any other pattern list with one would also match rows without a value.
 */
function plannedValues(values: string[]): string[] {
  return values.some((value) => /^\*+$/.test(value)) ? ['*'] : values;
}

function toPlannedFilter(filter: NonNullable<AnalyticsQueryInput['filters']>[number]): PlannedFilter {
  const parsed = parsedDimension(filter.dimension);
  const column: PlannedFilter['column'] =
    parsed.kind === 'fixed'
      ? parsed.definition.filterColumn
      : (`${PROPERTY_SOURCES[parsed.source].prefix}${parsed.key}` as FilterColumn);
  return {
    scope: dimensionScope(parsed),
    column,
    operator: OPERATORS[filter.operator],
    values: plannedValues(filter.values),
  };
}

/** Which table answers each metric, as one part per table (and per bucket rule in an events time series). */
export function planQuery(query: AnalyticsQueryInput): QueryPlan {
  const issues = planIssues(query);
  if (issues.length > 0) throw new Error(`Query can't be planned: ${issues.map((i) => i.message).join(' ')}`);

  const metrics = unique(query.metrics);
  const dimensions = unique(query.dimensions).map((name, index) => ({
    name,
    alias: `dim_${index}`,
    parsed: parsedDimension(name),
  }));
  const dimensionScopes = dimensions.map((d) => dimensionScope(d.parsed));

  const eventMetrics = metrics.filter((metric) => tableOf(metric, dimensionScopes) === 'events');
  const sessionMetrics = metrics.filter((metric) => tableOf(metric, dimensionScopes) === 'sessions');
  const parts: QueryPart[] = [
    ...(eventMetrics.length > 0 ? eventParts(eventMetrics, query.granularity) : []),
    ...(sessionMetrics.length > 0 ? [{ table: 'sessions' as const, metrics: sessionMetrics }] : []),
  ];

  const orderBy = query.orderBy ?? metrics[0];
  const sortDimension = dimensions.find((d) => d.name === orderBy);
  if (!query.granularity && !sortDimension && !(metrics as string[]).includes(orderBy)) {
    throw new Error(`orderBy must be a requested metric or dimension: ${orderBy}`);
  }

  return {
    timeRange: query.timeRange,
    startDate: query.startDate,
    endDate: query.endDate,
    timezone: query.timezone,
    granularity: query.granularity,
    metrics,
    dimensions,
    filters: (query.filters ?? []).map(toPlannedFilter),
    parts,
    orderBy: query.granularity ? 'date' : (sortDimension?.alias ?? orderBy),
    order: query.order ?? (query.granularity ? 'asc' : 'desc'),
    limit: resolveQueryLimit(query),
    offset: query.offset ?? 0,
  };
}
