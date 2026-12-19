import { z } from 'zod';
import { METRIC_KEYS, type MetricKey } from '@/lib/analytics-query/registry/metrics';
import {
  DIMENSION_KEYS,
  PROPERTY_DIMENSIONS,
  isDimensionName,
  type DimensionName,
} from '@/lib/analytics-query/registry/dimensions';
import {
  DEPRECATED_DIMENSIONS,
  DEPRECATED_METRICS,
  DEPRECATED_OPERATORS,
  DEPRECATED_PROPERTY_PREFIXES,
  currentDimensionName,
  currentMetricName,
  unknownDimensionMessage,
  unknownMetricMessage,
} from '@/lib/analytics-query/registry/names';
import { planIssues } from '@/lib/analytics-query/planner';
import { FILTER_OPERATORS, FilterColumnSchema, PROPERTY_KEY_PATTERN } from '@/entities/analytics/filter.entities';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';
import {
  QUERY_FIELD_DESCRIPTIONS,
  QUERY_FILTER_FIELD_DESCRIPTIONS,
  QUERY_FILTER_OPERATORS,
  QUERY_GRANULARITIES,
  QueryEndDateSchema,
  QueryFilterValuesSchema,
  QueryLimitSchema,
  QueryOffsetSchema,
  QueryOrderSchema,
  QueryStartDateSchema,
  TIMEZONE_REQUIRED_MESSAGE,
  customDateRangeRefinement,
  dateOrderRefinement,
  orderByDateRefinement,
  queryDimensionsSchema,
  queryFilterSchema,
  queryFiltersSchema,
  queryMetricsSchema,
  queryRangeIssues,
  requestedOrderByRefinement,
  timezoneTransform,
  type AnalyticsQueryInput,
  type QueryFilterOperator,
} from '@/entities/analytics/query.entities';

// The tools besides query and query_sessions read their range with resolveTimeRange, which ignores dates sent with a
// preset and cuts custom ranges at 366 days, so they don't promise query's range rules
const DATE_RANGE_DESCRIPTIONS = {
  timeRange: `Time range preset. Valid values: ${TIME_RANGE_VALUES.join(', ')}. Use "custom" with startDate/endDate for arbitrary ranges.`,
  startDate: 'Start date in YYYY-MM-DD format. Required when timeRange is "custom".',
  endDate: 'End date in YYYY-MM-DD format (inclusive). Required when timeRange is "custom".',
};

export const McpDateRangeSchema = z.object({
  timeRange: z.enum(TIME_RANGE_VALUES).describe(DATE_RANGE_DESCRIPTIONS.timeRange),
  startDate: QueryStartDateSchema.describe(DATE_RANGE_DESCRIPTIONS.startDate),
  endDate: QueryEndDateSchema.describe(DATE_RANGE_DESCRIPTIONS.endDate),
  timezone: z
    .string({ error: (issue) => (issue.input === undefined ? TIMEZONE_REQUIRED_MESSAGE : undefined) })
    .describe(QUERY_FIELD_DESCRIPTIONS.timezone)
    .transform(timezoneTransform),
});

/** The dashboard's filter form, which user_journeys and list_errors take. */
export const McpFiltersSchema = queryFiltersSchema(queryFilterSchema(FilterColumnSchema))
  .optional()
  .describe('Filters to apply');

const DEPRECATED_METRIC_NAMES = Object.keys(DEPRECATED_METRICS) as (keyof typeof DEPRECATED_METRICS)[];
const DEPRECATED_DIMENSION_NAMES = Object.keys(DEPRECATED_DIMENSIONS) as (keyof typeof DEPRECATED_DIMENSIONS)[];

const McpMetricSchema = z.enum([...METRIC_KEYS, ...DEPRECATED_METRIC_NAMES], {
  error: ({ input }) => (typeof input === 'string' ? unknownMetricMessage(input) : undefined),
});

const PROPERTY_PREFIXES = [
  ...PROPERTY_DIMENSIONS.map(({ prefix }) => prefix),
  ...Object.keys(DEPRECATED_PROPERTY_PREFIXES),
];
const unknownDimensionError = ({ input }: { input?: unknown }) =>
  typeof input === 'string' ? unknownDimensionMessage(input) : undefined;

const PROPERTY_NAME_PATTERN = new RegExp(
  `^(?:${PROPERTY_PREFIXES.map((prefix) => prefix.replace('.', '\\.')).join('|')})${PROPERTY_KEY_PATTERN.source.slice(1)}`,
  PROPERTY_KEY_PATTERN.flags,
);

// A refinement rather than a regex, so the published schema carries no \p{C} pattern, which needs Unicode regex
// support that not every MCP client has. A string that is no fixed name fails here last, so this branch's error is
// the one the caller sees.
const PropertyNameSchema = z
  .string()
  .refine((name) => PROPERTY_NAME_PATTERN.test(name), { error: unknownDimensionError });

const McpDimensionSchema = z.union(
  [z.enum([...DIMENSION_KEYS, ...DEPRECATED_DIMENSION_NAMES]), PropertyNameSchema],
  {
    error: unknownDimensionError,
  },
);

const McpFilterSchema = z
  .object({
    dimension: McpDimensionSchema.optional().describe(QUERY_FILTER_FIELD_DESCRIPTIONS.dimension),
    column: McpDimensionSchema.optional().describe('Deprecated name of dimension.'),
    operator: z
      .enum([...QUERY_FILTER_OPERATORS, ...FILTER_OPERATORS])
      .describe(`${QUERY_FILTER_FIELD_DESCRIPTIONS.operator} = and != are deprecated names of is and is_not.`),
    values: QueryFilterValuesSchema.describe(QUERY_FILTER_FIELD_DESCRIPTIONS.values),
  })
  .refine((filter) => (filter.dimension === undefined) !== (filter.column === undefined), {
    error: 'A filter needs a dimension (or column, its deprecated name), but not both.',
  });

/** The arguments MCP query and query_sessions register, which the SDK checks before the tool runs. */
export const McpQueryInputBaseSchema = McpDateRangeSchema.extend({
  timeRange: z.enum(TIME_RANGE_VALUES).describe(QUERY_FIELD_DESCRIPTIONS.timeRange),
  startDate: QueryStartDateSchema.describe(QUERY_FIELD_DESCRIPTIONS.startDate),
  endDate: QueryEndDateSchema.describe(QUERY_FIELD_DESCRIPTIONS.endDate),
  metrics: queryMetricsSchema(McpMetricSchema).describe(QUERY_FIELD_DESCRIPTIONS.metrics),
  dimensions: queryDimensionsSchema(McpDimensionSchema)
    .optional()
    .describe(
      `${QUERY_FIELD_DESCRIPTIONS.dimensions} Properties take the form event_property.<key> or global_property.<key>.`,
    ),
  filters: queryFiltersSchema(McpFilterSchema)
    .optional()
    .describe(`${QUERY_FIELD_DESCRIPTIONS.filters} Each is { dimension, operator, values }.`),
  granularity: z.enum(QUERY_GRANULARITIES).optional().describe(QUERY_FIELD_DESCRIPTIONS.granularity),
  orderBy: z.string().optional().describe(QUERY_FIELD_DESCRIPTIONS.orderBy),
  order: QueryOrderSchema.describe(QUERY_FIELD_DESCRIPTIONS.order),
  limit: QueryLimitSchema.describe(QUERY_FIELD_DESCRIPTIONS.limit),
  offset: QueryOffsetSchema.describe(QUERY_FIELD_DESCRIPTIONS.offset),
});

/** The query in current names, and for each result key the caller named differently, the name they sent. */
export type McpQuery = { query: AnalyticsQueryInput; sentNames: Record<string, string> };

const OPERATORS: Record<string, QueryFilterOperator> = { is: 'is', is_not: 'is_not', ...DEPRECATED_OPERATORS };

function currentSortKey(name: string): string {
  const metric = currentMetricName(name);
  return metric !== name ? metric : currentDimensionName(name);
}

function isSortKey(name: string): boolean {
  return name === 'date' || (METRIC_KEYS as readonly string[]).includes(name) || isDimensionName(name);
}

function toCurrentNames(input: z.output<typeof McpQueryInputBaseSchema>): McpQuery {
  const sentNames: Record<string, string> = {};
  const rename = (sent: string, current: string) => {
    if (sent !== current) sentNames[current] ??= sent;
    return current;
  };

  const query: AnalyticsQueryInput = {
    timeRange: input.timeRange,
    startDate: input.startDate,
    endDate: input.endDate,
    timezone: input.timezone,
    metrics: input.metrics.map((metric) => rename(metric, currentMetricName(metric)) as MetricKey),
    dimensions: input.dimensions?.map(
      (dimension) => rename(dimension, currentDimensionName(dimension)) as DimensionName,
    ),
    filters: input.filters?.map((filter) => ({
      dimension: currentDimensionName((filter.dimension ?? filter.column)!) as DimensionName,
      operator: OPERATORS[filter.operator],
      values: filter.values,
    })),
    granularity: input.granularity,
    orderBy: input.orderBy === undefined ? undefined : currentSortKey(input.orderBy),
    order: input.order,
    limit: input.limit,
    offset: input.offset,
  };
  return { query, sentNames };
}

/**
 * MCP query and query_sessions take the stats API's query, and the names from before it as deprecated aliases.
 * A time series ignores orderBy, as MCP query always did.
 */
export const McpQueryInputSchema = McpQueryInputBaseSchema.transform((input, ctx): McpQuery => {
  const { query, sentNames } = toCurrentNames(input);
  if (query.granularity !== undefined && query.orderBy !== undefined) {
    if (!isSortKey(query.orderBy)) {
      ctx.addIssue({
        code: 'custom',
        message: 'orderBy must be "date", a metric or a dimension',
        path: ['orderBy'],
      });
    }
    query.orderBy = undefined;
  }

  const rules = [
    { rule: customDateRangeRefinement, path: 'startDate' },
    { rule: dateOrderRefinement, path: 'startDate' },
    { rule: requestedOrderByRefinement, path: 'orderBy' },
    { rule: orderByDateRefinement, path: 'orderBy' },
  ];
  for (const { rule, path } of rules) {
    if (!rule.check(query)) ctx.addIssue({ code: 'custom', message: rule.error, path: [path] });
  }
  for (const { path, message } of queryRangeIssues(query)) ctx.addIssue({ code: 'custom', message, path: [path] });
  for (const { path, message } of planIssues(query)) ctx.addIssue({ code: 'custom', message, path });
  return { query, sentNames };
});
