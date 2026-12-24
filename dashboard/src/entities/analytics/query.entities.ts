import { z } from 'zod';
import { FILTER_OPERATORS } from '@/entities/analytics/filter.entities';
import type { TimeRangeValue } from '@/utils/timeRanges';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';
import { isValidDayKey, normalizeTimezone } from '@/utils/timezone';
import type { MetricKey } from '@/lib/analytics-query/registry/metrics';
import type { DimensionName } from '@/lib/analytics-query/registry/dimensions';

/** Bucket sizes of a time series, finest first. */
export const QUERY_GRANULARITIES = ['minute', 'hour', 'day', 'week', 'month', 'year'] as const;
export type QueryGranularity = (typeof QUERY_GRANULARITIES)[number];

/** The presets minute and hour work with; hour also takes custom ranges of up to QUERY_HOUR_MAX_CUSTOM_DAYS. */
const MINUTE_TIME_RANGES: readonly TimeRangeValue[] = ['realtime', '1h'];
const HOUR_TIME_RANGES: readonly TimeRangeValue[] = ['realtime', '1h', '24h', 'today', 'yesterday', '7d'];
export const QUERY_HOUR_MAX_CUSTOM_DAYS = 7;
export const QUERY_MAX_CUSTOM_DAYS = 1_827;

const listOf = (items: readonly string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : (items[0] ?? '');

/** The ranges minute or hour works with, each preset through `format`: as is in messages, as code in descriptions. */
function granularityRanges(granularity: 'minute' | 'hour', format = (preset: string) => preset) {
  if (granularity === 'minute') return listOf(MINUTE_TIME_RANGES.map(format));
  return listOf([...HOUR_TIME_RANGES.map(format), `custom ranges up to ${QUERY_HOUR_MAX_CUSTOM_DAYS} days`]);
}

export const QUERY_MAX_LIMIT = 10_000;
export const QUERY_DEFAULT_LIMIT = 100;
/**
 * A time series keeps its earliest rows when cut, and meta.hasMore says that more follow. Without dimensions, the
 * default holds every minute or hour series and every day of up to 1,000 days.
 */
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

const code = (value: string) => `\`${value}\``;

// Field descriptions of MCP query and query_sessions, which the stats API reference reuses word for word. Code
// spans keep the reference from curling the quotes and linking the hosts.
export const QUERY_FIELD_DESCRIPTIONS = {
  timeRange: `Time range preset. Valid values: ${TIME_RANGE_VALUES.map(code).join(', ')}. Use \`"custom"\` with \`startDate\` and \`endDate\` for any other range of up to 5 years (${QUERY_MAX_CUSTOM_DAYS.toLocaleString('en-US')} days).`,
  startDate:
    'Start date in `YYYY-MM-DD` format. Required when `timeRange` is `"custom"`, and refused with a preset.',
  endDate:
    'End date in `YYYY-MM-DD` format (inclusive). Required when `timeRange` is `"custom"`, and refused with a preset.',
  timezone:
    'IANA time zone identifier, e.g. `"Europe/Berlin"`, `"America/New_York"` or `"UTC"`. Unknown time zones are rejected.',
  metrics: 'Metrics to query, e.g. `["visitors", "pageviews"]`.',
  dimensions: `Dimensions to group by, e.g. \`["device_type"]\`. At most ${QUERY_MAX_DIMENSIONS}.`,
  filters: `Filters to apply. Every filter must match. At most ${QUERY_MAX_FILTERS}.`,
  // The sentence on limits names only minute and hour: the reference drops a sentence that lists every allowed value
  granularity: `Bucket size of a time series. \`minute\` works with ${granularityRanges('minute', code)}, and \`hour\` with ${granularityRanges('hour', code)}. Every other size works with any range. Omit it for totals.`,
  orderBy:
    'Requested metric or dimension to sort by. Defaults to the first metric. A time series is sorted by date, so it takes only `"date"`.',
  order:
    'Sort direction. Defaults to `desc` without a `granularity`. A time series is sorted oldest first, so it takes only `asc`.',
  limit: 'Max rows to return. Defaults to `100`, or `1000` with a `granularity`.',
  offset:
    'Rows to skip before the first row returned, to page through results with `limit`. Defaults to `0`. `meta.hasMore` in the response says whether more rows follow.',
} as const;

const FILTER_MATCHING = 'Matching ignores case, and `*` matches any run of characters.';

export const QUERY_FILTER_OPERATOR_DESCRIPTIONS: Record<QueryFilterOperator, string> = {
  is: 'Keeps a row when its value matches any of the values.',
  is_not: 'Keeps a row when its value matches none of the values.',
};

export const QUERY_FILTER_FIELD_DESCRIPTIONS = {
  dimension: 'The dimension to filter on.',
  operator: `\`is\` keeps a row when its value matches any of the values, \`is_not\` when it matches none of them. ${FILTER_MATCHING}`,
  matching: FILTER_MATCHING,
  values: `The values to match, always an array of non-empty strings. At most ${QUERY_MAX_FILTER_VALUES}, each at most ${QUERY_MAX_FILTER_VALUE_LENGTH} characters.`,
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
export const QueryOrderSchema = z.enum(['asc', 'desc']).optional();
export const QueryLimitSchema = z.number().int().min(1).max(QUERY_MAX_LIMIT).optional();
export const QueryOffsetSchema = z.number().int().min(0).optional();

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

function filterValuesSchema(value: z.ZodString) {
  return z
    .array(value)
    .min(1)
    .max(QUERY_MAX_FILTER_VALUES, `A filter can have at most ${QUERY_MAX_FILTER_VALUES} values`);
}

/** The values of a stats API or MCP query filter. The dashboard skips a filter with an empty value; these refuse it. */
export const QueryFilterValuesSchema = filterValuesSchema(
  FilterValueSchema.min(1, 'A filter value can\'t be empty. To match rows without a value, use is_not with "*".'),
);

/** A filter in the dashboard's own form, as the MCP tools other than query and query_sessions take it. */
export function queryFilterSchema<Column extends z.ZodType>(column: Column) {
  return z.object({ column, operator: z.enum(FILTER_OPERATORS), values: filterValuesSchema(FilterValueSchema) });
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

const DAY_MS = 24 * 60 * 60 * 1000;

/** The days a custom range covers, both dates included; undefined without a custom range of real, ordered dates. */
function customRangeDays({ timeRange, startDate, endDate }: DateRangeFields): number | undefined {
  if (timeRange !== 'custom' || !startDate || !endDate || !isValidDayKey(startDate) || !isValidDayKey(endDate)) {
    return undefined;
  }
  const days = (Date.parse(endDate) - Date.parse(startDate)) / DAY_MS + 1;
  return days > 0 ? days : undefined;
}

function fitsRange(granularity: QueryGranularity, timeRange: TimeRangeValue, customDays: number | undefined) {
  if (granularity === 'minute') return MINUTE_TIME_RANGES.includes(timeRange);
  if (granularity === 'hour') {
    return timeRange === 'custom'
      ? customDays !== undefined && customDays <= QUERY_HOUR_MAX_CUSTOM_DAYS
      : HOUR_TIME_RANGES.includes(timeRange);
  }
  return true;
}

const formatDays = (days: number) => `${days.toLocaleString('en-US')} ${days === 1 ? 'day' : 'days'}`;

export type QueryRangeIssue = { path: 'startDate' | 'endDate' | 'granularity'; message: string };

/**
 * Why the range or the granularity can't run: dates sent with a preset, a custom range over 5 years, and a
 * granularity finer than the range takes. Each message names what to send instead.
 */
export function queryRangeIssues(query: DateRangeFields & { granularity?: QueryGranularity }): QueryRangeIssue[] {
  const { timeRange, startDate, endDate, granularity } = query;
  const issues: QueryRangeIssue[] = [];
  if (timeRange !== 'custom') {
    for (const field of ['startDate', 'endDate'] as const) {
      if (query[field] === undefined) continue;
      issues.push({
        path: field,
        message: `${field} only works with timeRange "custom". Remove it, or set timeRange to "custom".`,
      });
    }
  }

  const days = customRangeDays(query);
  if (days !== undefined && days > QUERY_MAX_CUSTOM_DAYS) {
    issues.push({
      path: 'endDate',
      message: `A custom range can be at most ${formatDays(QUERY_MAX_CUSTOM_DAYS)} (5 years), and ${startDate} to ${endDate} is ${formatDays(days)}. Shorten it, or split it into ranges of up to 5 years.`,
    });
  }

  const limited = granularity === 'minute' || granularity === 'hour' ? granularity : undefined;
  if (limited && (timeRange !== 'custom' || days !== undefined) && !fitsRange(limited, timeRange, days)) {
    const range = timeRange === 'custom' ? `${startDate} to ${endDate} (${formatDays(days!)})` : timeRange;
    const sizes = QUERY_GRANULARITIES.filter((size) => fitsRange(size, timeRange, days)).slice(0, 2);
    issues.push({
      path: 'granularity',
      message: `${range} can't be split by ${limited}: ${limited} works with ${granularityRanges(limited)}. Use ${sizes.join(' or ')}.`,
    });
  }
  return issues;
}

type OrderFields = {
  metrics: readonly string[];
  dimensions?: readonly string[];
  granularity?: string;
  orderBy?: string;
  order?: string;
};

// The builder throws on an aggregate sorted by anything else, so these keep a bad sort key a validation error.
// "date" passes here so that orderByDateRefinement says why an aggregate can't take it.
export const requestedOrderByRefinement = {
  check: (data: OrderFields) =>
    data.granularity !== undefined ||
    data.orderBy === undefined ||
    data.orderBy === 'date' ||
    data.metrics.includes(data.orderBy) ||
    (data.dimensions ?? []).includes(data.orderBy),
  error: 'orderBy must be one of the requested metrics or dimensions',
};

export const orderByDateRefinement = {
  check: (data: OrderFields) => data.orderBy !== 'date' || data.granularity !== undefined,
  error: 'orderBy "date" needs a granularity; aggregate results have no date',
};

// A time series always comes oldest first, so any other sort is refused rather than ignored
const SERIES_ORDER = 'A time series is sorted by date, oldest first.';

export const seriesOrderByRefinement = {
  check: (data: OrderFields) =>
    data.granularity === undefined || data.orderBy === undefined || data.orderBy === 'date',
  error: `${SERIES_ORDER} Leave out orderBy, or send "date".`,
};

export const seriesOrderRefinement = {
  check: (data: OrderFields) => data.granularity === undefined || data.order === undefined || data.order === 'asc',
  error: `${SERIES_ORDER} Leave out order, or send "asc".`,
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
  /** Must be a requested metric or dimension, or the builder throws; a time series takes only "date". */
  orderBy?: string;
  /** Defaults to desc, or asc in a time series, which takes only asc. */
  order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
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

export const QueryMetaSchema = z.object({
  range: z
    .object({
      start: z.string().meta({
        description: 'The first second of the range, in local time with its UTC offset.',
        example: '2026-12-11T00:00:00+01:00',
      }),
      end: z.string().meta({
        description: 'The last second of the range, which the range includes.',
        example: '2026-12-17T23:59:59+01:00',
      }),
    })
    .meta({ description: 'The range the query read, in the time zone of the query.' }),
  timezone: z.string().meta({
    description:
      'The time zone the query ran in, by its IANA name in the correct case: `europe/berlin` comes back as `Europe/Berlin`.',
  }),
  granularity: z.enum(QUERY_GRANULARITIES).nullable().meta({
    description: 'The bucket size of the rows, or `null` without a `granularity`.',
  }),
  limit: z
    .number()
    .int()
    .min(1)
    .max(QUERY_MAX_LIMIT)
    .meta({ description: 'The row limit the query ran with, requested or default.' }),
  offset: z.number().int().min(0).meta({ description: 'The rows skipped before the first row.' }),
  hasMore: z.boolean().meta({
    description: 'Whether more rows follow. Ask for the next page with `offset` increased by `limit`.',
  }),
});
export type QueryMeta = z.infer<typeof QueryMetaSchema>;

export type QueryResponse = { results: QueryResult; meta: QueryMeta };
