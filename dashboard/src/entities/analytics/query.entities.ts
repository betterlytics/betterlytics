import { z } from 'zod';
import { FILTER_OPERATORS } from '@/entities/analytics/filter.entities';
import type { TimeRangeValue } from '@/utils/timeRanges';
import type { GranularityRangeValues } from '@/utils/granularityRanges';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';
import { isValidDayKey, normalizeTimezone } from '@/utils/timezone';
import type { MetricKey } from '@/lib/analytics-query/registry/metrics';
import type { DimensionName } from '@/lib/analytics-query/registry/dimensions';

export const QUERY_GRANULARITIES = ['hour', 'day'] as const satisfies readonly GranularityRangeValues[];
export type QueryGranularity = (typeof QUERY_GRANULARITIES)[number];

export const QUERY_MAX_LIMIT = 10_000;
export const QUERY_DEFAULT_LIMIT = 100;
/** A time series keeps its earliest rows when cut, so its default fits every bucket of a 366-day range. */
export const QUERY_TIME_SERIES_DEFAULT_LIMIT = 1_000;

export const QUERY_MAX_DIMENSIONS = 10;
export const QUERY_MAX_FILTERS = 20;
export const QUERY_MAX_FILTER_VALUES = 100;
export const QUERY_MAX_FILTER_VALUE_LENGTH = 500;

/**
 * ClickHouse stops a query after this long. The slowest dashboard query in 30 days of prod's query log took
 * 1.9 s, and a year of the largest site took 0.3 s, so a real query never gets near it.
 */
export const QUERY_TIME_LIMIT_SECONDS = 10;

/** `is` matches any of the values and `is_not` none of them, case-insensitively, with `*` as a wildcard. */
export const QUERY_FILTER_OPERATORS = ['is', 'is_not'] as const;
export type QueryFilterOperator = (typeof QUERY_FILTER_OPERATORS)[number];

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
  dimensions: `Dimensions to group by, e.g. ["device_type"]. At most ${QUERY_MAX_DIMENSIONS}.`,
  filters: `Filters to apply. Every filter must match. At most ${QUERY_MAX_FILTERS}.`,
  granularity: 'Time-series granularity. Omit for aggregate totals.',
  orderBy:
    'Requested metric or dimension to sort by. Defaults to first metric. Time-series queries (with granularity) are always sorted by date.',
  order: 'Sort direction. Defaults to desc.',
  limit: 'Max rows to return. Defaults to 100, or 1000 with a granularity.',
} as const;

const FILTER_MATCHING = 'Matching ignores case, and * matches any run of characters.';

export const QUERY_FILTER_OPERATOR_DESCRIPTIONS: Record<QueryFilterOperator, string> = {
  is: 'Keeps a row when its value matches any of the values.',
  is_not: 'Keeps a row when its value matches none of the values.',
};

export const QUERY_FILTER_FIELD_DESCRIPTIONS = {
  dimension: 'The dimension to filter on.',
  operator: `is keeps a row when its value matches any of the values, is_not when it matches none of them. ${FILTER_MATCHING}`,
  matching: FILTER_MATCHING,
  values: `The values to match, always an array of strings. At most ${QUERY_MAX_FILTER_VALUES}, each at most ${QUERY_MAX_FILTER_VALUE_LENGTH} characters.`,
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

export function queryDimensionsSchema<Dimension extends z.ZodType>(dimension: Dimension) {
  return z
    .array(dimension)
    .max(QUERY_MAX_DIMENSIONS, `A query can have at most ${QUERY_MAX_DIMENSIONS} dimensions`);
}

const FilterValueSchema = z
  .string()
  .max(QUERY_MAX_FILTER_VALUE_LENGTH, `A filter value can be at most ${QUERY_MAX_FILTER_VALUE_LENGTH} characters`);

export const QueryFilterValuesSchema = z
  .array(FilterValueSchema)
  .min(1)
  .max(QUERY_MAX_FILTER_VALUES, `A filter can have at most ${QUERY_MAX_FILTER_VALUES} values`);

/** A filter in the dashboard's own form, as the MCP tools other than query and query_sessions take it. */
export function queryFilterSchema<Column extends z.ZodType>(column: Column) {
  return z.object({ column, operator: z.enum(FILTER_OPERATORS), values: QueryFilterValuesSchema });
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

// The builder throws on an aggregate sorted by anything else, so these keep a bad sort key a validation error.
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

export type AnalyticsFilterInput = { dimension: DimensionName; operator: QueryFilterOperator; values: string[] };

/** A query of the stats API and of MCP query and query_sessions, in the public names. */
export type AnalyticsQueryInput = QueryDateRange & {
  metrics: readonly MetricKey[];
  dimensions?: readonly DimensionName[];
  filters?: readonly AnalyticsFilterInput[];
  granularity?: QueryGranularity;
  /** Must be a requested metric or dimension, or the builder throws; ignored by time series. */
  orderBy?: string;
  order: 'asc' | 'desc';
  limit?: number;
};

/** The requested row limit, or the default for an aggregate or a time series. */
export function resolveQueryLimit({
  granularity,
  limit,
}: Pick<AnalyticsQueryInput, 'granularity' | 'limit'>): number {
  return limit ?? (granularity ? QUERY_TIME_SERIES_DEFAULT_LIMIT : QUERY_DEFAULT_LIMIT);
}

export const QueryResultSchema = z.array(z.record(z.string(), z.union([z.string(), z.number(), z.null()])));
export type QueryResult = z.infer<typeof QueryResultSchema>;
