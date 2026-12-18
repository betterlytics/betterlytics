import { z } from 'zod';
import { FILTER_OPERATORS, type FilterColumn, type FilterOperator } from '@/entities/analytics/filter.entities';
import type { TimeRangeValue } from '@/utils/timeRanges';
import type { GranularityRangeValues } from '@/utils/granularityRanges';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';
import { isValidDayKey, normalizeTimezone } from '@/utils/timezone';
import { METRIC_KEYS, type MetricKey } from '@/lib/analytics-query/registry/metrics';
import { DIMENSION_KEYS, type DimensionKey } from '@/lib/analytics-query/registry/dimensions';
import { SESSION_METRIC_KEYS, type SessionMetricKey } from '@/lib/analytics-query/registry/sessionMetrics';
import {
  SESSION_DIMENSION_KEYS,
  type SessionDimensionKey,
} from '@/lib/analytics-query/registry/sessionDimensions';

export const QUERY_GRANULARITIES = ['hour', 'day'] as const satisfies readonly GranularityRangeValues[];
export type QueryGranularity = (typeof QUERY_GRANULARITIES)[number];

export const QUERY_MAX_LIMIT = 10_000;
export const QUERY_DEFAULT_LIMIT = 100;
/** A time series keeps its earliest rows when cut, so its default fits every bucket of a 366-day range. */
export const QUERY_TIME_SERIES_DEFAULT_LIMIT = 1_000;

export const QUERY_MAX_FILTERS = 20;
export const QUERY_MAX_FILTER_VALUES = 100;
export const QUERY_MAX_FILTER_VALUE_LENGTH = 500;

/**
 * ClickHouse stops a query after this long. The slowest dashboard query in 30 days of prod's query log took
 * 1.9 s, and a year of the largest site took 0.3 s, so a real query never gets near it.
 */
export const QUERY_TIME_LIMIT_SECONDS = 10;

export const TIMEZONE_REQUIRED_MESSAGE =
  'timezone is required. Use an IANA time zone identifier such as "Europe/Berlin" or "UTC".';

const DAY_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Field descriptions of MCP query and query_sessions, which the stats API reference reuses word for word.
export const QUERY_FIELD_DESCRIPTIONS = {
  timeRange: `Time range preset. Valid values: ${TIME_RANGE_VALUES.join(', ')}. Use "custom" with startDate/endDate for arbitrary ranges.`,
  startDate: 'Start date in YYYY-MM-DD format. Required when timeRange is "custom".',
  endDate: 'End date in YYYY-MM-DD format (inclusive). Required when timeRange is "custom".',
  timezone:
    'IANA time zone identifier, e.g. "Europe/Berlin", "America/New_York" or "UTC". Unknown time zones are rejected.',
  metrics: 'Metrics to query, e.g. ["visitors", "pageviews"]',
  dimensions: 'Dimensions to group by, e.g. ["device_type"]',
  filters: 'Filters to apply',
  granularity: 'Time-series granularity. Omit for aggregate totals.',
  orderBy:
    'Requested metric or dimension to sort by. Defaults to first metric. Time-series queries (with granularity) are always sorted by date.',
  order: 'Sort direction. Defaults to desc.',
  limit: 'Max rows to return. Defaults to 100, or 1000 with a granularity.',
} as const;

export const SESSION_QUERY_FIELD_DESCRIPTIONS = {
  metrics: 'Session metrics to query, e.g. ["sessions", "bounce_rate"]',
  dimensions: 'Session dimensions to group by, e.g. ["entry_page"]',
} as const;

// Fields of MCP query and query_sessions that the stats API takes too. MCP adds its descriptions.
export const QueryStartDateSchema = z
  .string()
  .regex(DAY_KEY_PATTERN, 'startDate must be in YYYY-MM-DD format')
  .optional();
export const QueryEndDateSchema = z
  .string()
  .regex(DAY_KEY_PATTERN, 'endDate must be in YYYY-MM-DD format')
  .optional();
export const QueryOrderSchema = z.enum(['asc', 'desc']).optional().default('desc');
export const QueryLimitSchema = z.number().int().min(1).max(QUERY_MAX_LIMIT).optional();

export function queryMetricsSchema<Metric extends z.ZodType>(metric: Metric) {
  return z.array(metric).min(1);
}

const FilterValueSchema = z
  .string()
  .max(QUERY_MAX_FILTER_VALUE_LENGTH, `A filter value can be at most ${QUERY_MAX_FILTER_VALUE_LENGTH} characters`);

export function queryFilterSchema<Column extends z.ZodType>(column: Column) {
  return z.object({
    column,
    operator: z.enum(FILTER_OPERATORS),
    values: z
      .array(FilterValueSchema)
      .min(1)
      .max(QUERY_MAX_FILTER_VALUES, `A filter can have at most ${QUERY_MAX_FILTER_VALUES} values`),
  });
}

export function queryFiltersSchema<Filter extends z.ZodType>(filter: Filter) {
  return z.array(filter).max(QUERY_MAX_FILTERS, `A query can have at most ${QUERY_MAX_FILTERS} filters`);
}

type DateRangeFields = { timeRange: TimeRangeValue; startDate?: string; endDate?: string };

export type QueryDateRange = DateRangeFields & { timezone: string };

// These rules are passed to .refine() as its params, and other code reads their text directly. They carry
// `error` because Zod 4 moves a `message` param into `error` on that object, leaving direct `.message` reads empty.
export const customDateRangeRefinement = {
  check: (data: DateRangeFields) =>
    data.timeRange !== 'custom' ||
    (!!data.startDate && !!data.endDate && isValidDayKey(data.startDate) && isValidDayKey(data.endDate)),
  error: 'startDate and endDate are required when timeRange is "custom", and must be real calendar dates',
};

export const dateOrderRefinement = {
  check: (data: DateRangeFields) => !(data.startDate && data.endDate) || data.startDate <= data.endDate,
  error: 'startDate must be before or equal to endDate',
};

type OrderFields = {
  metrics: readonly string[];
  dimensions?: readonly string[];
  granularity?: string;
  orderBy?: string;
};

export const EVENT_ORDER_BY_KEYS = ['date', ...METRIC_KEYS, ...DIMENSION_KEYS] as const;
export const SESSION_ORDER_BY_KEYS = ['date', ...SESSION_METRIC_KEYS, ...SESSION_DIMENSION_KEYS] as const;

export function isEventOrderByKey(key: string): boolean {
  return (EVENT_ORDER_BY_KEYS as readonly string[]).includes(key);
}

export function orderByKeysMessage(keys: readonly string[]): string {
  return `orderBy must be one of: ${keys.join(', ')}`;
}

// The builders throw on an aggregate sorted by anything else, so these keep a bad sort key a validation error.
export const requestedOrderByRefinement = {
  check: (data: OrderFields) =>
    data.orderBy === undefined ||
    data.orderBy === 'date' ||
    data.metrics.includes(data.orderBy) ||
    (data.dimensions ?? []).includes(data.orderBy),
  error: 'orderBy must be "date" or one of the requested metrics or dimensions',
};

export const orderByDateRefinement = {
  check: (data: OrderFields) => data.orderBy !== 'date' || data.granularity !== undefined,
  error: 'orderBy "date" needs a granularity; aggregate results have no date',
};

// Event time series ignore orderBy, and an unknown key already fails on the field itself.
export const eventOrderByRefinement = {
  check: (data: OrderFields) =>
    data.granularity !== undefined ||
    data.orderBy === undefined ||
    !isEventOrderByKey(data.orderBy) ||
    requestedOrderByRefinement.check(data),
  error: requestedOrderByRefinement.error,
};

export function timezoneTransform(tz: string, ctx: z.RefinementCtx) {
  const zone = normalizeTimezone(tz);
  if (!zone) {
    ctx.addIssue({
      code: 'custom',
      message: `Unknown timezone ${JSON.stringify(tz)}. Use an IANA time zone identifier such as "Europe/Berlin".`,
    });
    return z.NEVER;
  }
  return zone;
}

type FilterInput<Column extends string> = { column: Column; operator: FilterOperator; values: string[] };
export type QueryFilterInput = FilterInput<FilterColumn>;

type QueryShape = {
  granularity?: QueryGranularity;
  /** Must be a requested metric or dimension, or the builders throw; ignored by time series. */
  orderBy?: string;
  order: 'asc' | 'desc';
  limit?: number;
};

/** The requested row limit, or the default for an aggregate or a time series. */
export function resolveQueryLimit({ granularity, limit }: Pick<QueryShape, 'granularity' | 'limit'>): number {
  return limit ?? (granularity ? QUERY_TIME_SERIES_DEFAULT_LIMIT : QUERY_DEFAULT_LIMIT);
}

export type EventQueryInput = QueryDateRange &
  QueryShape & {
    metrics: readonly MetricKey[];
    dimensions?: readonly DimensionKey[];
    filters?: readonly QueryFilterInput[];
  };

export const SESSION_PAGE_FILTER_COLUMNS = ['entry_page', 'exit_page'] as const;
export type SessionPageFilterColumn = (typeof SESSION_PAGE_FILTER_COLUMNS)[number];
export type SessionPageFilter = FilterInput<SessionPageFilterColumn>;

export function isSessionPageFilterColumn(column: string): column is SessionPageFilterColumn {
  return (SESSION_PAGE_FILTER_COLUMNS as readonly string[]).includes(column);
}

export type SessionQueryInput = QueryDateRange &
  QueryShape & {
    metrics: readonly SessionMetricKey[];
    dimensions?: readonly SessionDimensionKey[];
    /** The event filter columns plus entry and exit page, which apply to the selected sessions. */
    filters?: readonly FilterInput<FilterColumn | SessionPageFilterColumn>[];
  };

export const QueryResultSchema = z.array(z.record(z.string(), z.union([z.string(), z.number(), z.null()])));
export type QueryResult = z.infer<typeof QueryResultSchema>;
