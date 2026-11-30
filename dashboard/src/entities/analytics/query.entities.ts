import { z } from 'zod';
import type { FilterColumn, FilterOperator } from '@/entities/analytics/filter.entities';
import type { TimeRangeValue } from '@/utils/timeRanges';
import type { GranularityRangeValues } from '@/utils/granularityRanges';
import { isValidDayKey, normalizeTimezone } from '@/utils/timezone';
import { METRIC_KEYS, type MetricKey } from '@/lib/analytics-query/registry/metrics';
import { DIMENSION_KEYS, type DimensionKey } from '@/lib/analytics-query/registry/dimensions';
import type { SessionMetricKey } from '@/lib/analytics-query/registry/sessionMetrics';
import type { SessionDimensionKey } from '@/lib/analytics-query/registry/sessionDimensions';

export const QUERY_GRANULARITIES = ['hour', 'day'] as const satisfies readonly GranularityRangeValues[];
export type QueryGranularity = (typeof QUERY_GRANULARITIES)[number];

export const QUERY_MAX_LIMIT = 10_000;
export const QUERY_DEFAULT_LIMIT = 100;
/** A time series keeps its earliest rows when cut, so its default fits every bucket of a 366-day range. */
export const QUERY_TIME_SERIES_DEFAULT_LIMIT = 1_000;

export const TIMEZONE_REQUIRED_MESSAGE =
  'timezone is required. Use an IANA time zone identifier such as "Europe/Berlin" or "UTC".';

type DateRangeFields = { timeRange: TimeRangeValue; startDate?: string; endDate?: string };

export type QueryDateRange = DateRangeFields & { timezone: string };

export const customDateRangeRefinement = {
  check: (data: DateRangeFields) =>
    data.timeRange !== 'custom' ||
    (!!data.startDate && !!data.endDate && isValidDayKey(data.startDate) && isValidDayKey(data.endDate)),
  message: 'startDate and endDate are required when timeRange is "custom", and must be real calendar dates',
};

export const dateOrderRefinement = {
  check: (data: DateRangeFields) => !(data.startDate && data.endDate) || data.startDate <= data.endDate,
  message: 'startDate must be before or equal to endDate',
};

type OrderFields = {
  metrics: readonly string[];
  dimensions?: readonly string[];
  granularity?: string;
  orderBy?: string;
};

export const EVENT_ORDER_BY_KEYS: ReadonlySet<string> = new Set<string>([
  ...METRIC_KEYS,
  ...DIMENSION_KEYS,
  'date',
]);

// The builders throw on an aggregate sorted by anything else, so these keep a bad sort key a validation error.
export const requestedOrderByRefinement = {
  check: (data: OrderFields) =>
    data.orderBy === undefined ||
    data.orderBy === 'date' ||
    data.metrics.includes(data.orderBy) ||
    (data.dimensions ?? []).includes(data.orderBy),
  message: 'orderBy must be "date" or one of the requested metrics or dimensions',
};

export const orderByDateRefinement = {
  check: (data: OrderFields) => data.orderBy !== 'date' || data.granularity !== undefined,
  message: 'orderBy "date" needs a granularity; aggregate results have no date',
};

// Event time series ignore orderBy, and an unknown key already fails on the field itself.
export const eventOrderByRefinement = {
  check: (data: OrderFields) =>
    data.granularity !== undefined ||
    data.orderBy === undefined ||
    !EVENT_ORDER_BY_KEYS.has(data.orderBy) ||
    requestedOrderByRefinement.check(data),
  message: requestedOrderByRefinement.message,
};

export function timezoneTransform(tz: string, ctx: z.RefinementCtx) {
  const zone = normalizeTimezone(tz);
  if (!zone) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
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
