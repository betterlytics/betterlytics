import { z } from 'zod';
import { METRICS, METRIC_KEYS } from '@/lib/analytics-query/registry/metrics';
import {
  DIMENSIONS,
  PROPERTY_DIMENSIONS,
  isDimensionName,
  type DimensionGroup,
  type DimensionName,
} from '@/lib/analytics-query/registry/dimensions';
import { unknownDimensionMessage, unknownMetricMessage } from '@/lib/analytics-query/registry/names';
import { QUERY_PRESETS, QUERY_TIME_RANGES } from '@/lib/analytics-query/registry/timeRanges';
import { queryIssues } from '@/lib/analytics-query/planner';
import { PROPERTY_KEY_PATTERN } from '@/entities/analytics/filter.entities';
import {
  QUERY_FILTER_FIELD_DESCRIPTIONS,
  QUERY_FILTER_OPERATOR_DESCRIPTIONS,
  QUERY_FILTER_OPERATORS,
  QUERY_GRANULARITIES,
  QueryFilterValuesSchema,
  QueryLimitSchema,
  QueryMetaSchema,
  QueryOffsetSchema,
  QueryOrderSchema,
  TIMEZONE_REQUIRED_MESSAGE,
  queryDateSchema,
  queryDimensionsSchema,
  queryFieldDescriptions,
  queryFiltersSchema,
  queryMetricsSchema,
  timezoneTransform,
  type AnalyticsQueryInput,
  type QueryFieldNames,
  type QueryResponse,
} from '@/entities/analytics/query.entities';

export const STATS_API_FIELD_NAMES = {
  timeRange: 'time_range',
  startDate: 'start_date',
  endDate: 'end_date',
  orderBy: 'order_by',
  hasMore: 'has_more',
} as const satisfies QueryFieldNames;

// The metadata below only feeds the OpenAPI reference (lib/stats-api/openapi.ts).

type ValueDescription = { key: string; description: string; group?: DimensionGroup };

/** Per-value descriptions, which the reference shows next to each allowed value, and the values' groups if any. */
function enumMeta(entries: readonly ValueDescription[]) {
  const groups = Object.fromEntries(entries.flatMap(({ key, group }) => (group ? [[key, group]] : [])));
  return {
    'x-enumDescriptions': Object.fromEntries(entries.map(({ key, description }) => [key, description])),
    ...(Object.keys(groups).length > 0 && { 'x-enumGroups': groups }),
  };
}

const MetricSchema = z
  .enum(METRIC_KEYS, {
    error: ({ input }) => (typeof input === 'string' ? unknownMetricMessage(input) : undefined),
  })
  .meta(
    enumMeta(METRICS.map(({ key, unit, description }) => ({ key, description: `${description} Unit: ${unit}.` }))),
  );

// A code span, so Markdown renderers such as the reference page keep the angle brackets.
const PROPERTY_KEY_PLACEHOLDER = '`<key>`';

/**
 * A dimension name is checked as a string, so the reference would only show a string. This lists the fixed
 * dimensions and the property forms instead.
 */
const DimensionNameSchema = z
  .string()
  .superRefine((name, ctx) => {
    if (!isDimensionName(name)) ctx.addIssue({ code: 'custom', message: unknownDimensionMessage(name) });
  })
  .transform((name) => name as DimensionName)
  .meta({
    override: {
      anyOf: [
        { type: 'string' as const, enum: DIMENSIONS.map(({ key }) => key), ...enumMeta(DIMENSIONS) },
        ...PROPERTY_DIMENSIONS.map(({ prefix, description }) => ({
          type: 'string' as const,
          // The prefix, then the runtime key pattern without its leading ^.
          pattern: `^${prefix.replace('.', '\\.')}${PROPERTY_KEY_PATTERN.source.slice(1)}`,
          description: `${PROPERTY_KEY_PLACEHOLDER} is the property key. ${description}`,
          // A pattern stands for one value of the list, so it carries its group itself.
          'x-group': 'Properties' satisfies DimensionGroup,
        })),
      ],
    },
  });

const FilterSchema = z.strictObject({
  dimension: DimensionNameSchema.meta({ description: QUERY_FILTER_FIELD_DESCRIPTIONS.dimension }),
  operator: z.enum(QUERY_FILTER_OPERATORS).meta({
    description: QUERY_FILTER_FIELD_DESCRIPTIONS.matching,
    ...enumMeta(
      QUERY_FILTER_OPERATORS.map((key) => ({ key, description: QUERY_FILTER_OPERATOR_DESCRIPTIONS[key] })),
    ),
  }),
  values: QueryFilterValuesSchema.meta({ description: QUERY_FILTER_FIELD_DESCRIPTIONS.values }),
});

const FIELD_DESCRIPTIONS = queryFieldDescriptions(STATS_API_FIELD_NAMES);

const StatsApiBodySchema = z
  .strictObject({
    time_range: z.enum(QUERY_TIME_RANGES).meta({
      description: FIELD_DESCRIPTIONS.timeRange,
      ...enumMeta([
        ...QUERY_PRESETS,
        { key: 'custom', description: 'From `start_date` through `end_date`, both included.' },
      ]),
    }),
    start_date: queryDateSchema(STATS_API_FIELD_NAMES.startDate).meta({
      description: FIELD_DESCRIPTIONS.startDate,
      example: '2026-01-01',
    }),
    end_date: queryDateSchema(STATS_API_FIELD_NAMES.endDate).meta({
      description: FIELD_DESCRIPTIONS.endDate,
      example: '2026-01-31',
    }),
    timezone: z
      .string({ error: (issue) => (issue.input === undefined ? TIMEZONE_REQUIRED_MESSAGE : undefined) })
      .meta({ description: FIELD_DESCRIPTIONS.timezone, example: 'Europe/Berlin' })
      .transform(timezoneTransform),
    metrics: queryMetricsSchema(MetricSchema).meta({ description: FIELD_DESCRIPTIONS.metrics }),
    dimensions: queryDimensionsSchema(DimensionNameSchema)
      .optional()
      .meta({ description: FIELD_DESCRIPTIONS.dimensions }),
    filters: queryFiltersSchema(FilterSchema).optional().meta({ description: FIELD_DESCRIPTIONS.filters }),
    granularity: z.enum(QUERY_GRANULARITIES).optional().meta({ description: FIELD_DESCRIPTIONS.granularity }),
    order_by: z.string().optional().meta({ description: FIELD_DESCRIPTIONS.orderBy }),
    order: QueryOrderSchema.meta({ description: FIELD_DESCRIPTIONS.order }),
    limit: QueryLimitSchema.meta({ description: FIELD_DESCRIPTIONS.limit }),
    offset: QueryOffsetSchema.meta({ description: FIELD_DESCRIPTIONS.offset }),
  })
  .meta({ id: 'Query' });

function toQueryInput({
  time_range,
  start_date,
  end_date,
  order_by,
  ...fields
}: z.output<typeof StatsApiBodySchema>): AnalyticsQueryInput {
  return { ...fields, timeRange: time_range, startDate: start_date, endDate: end_date, orderBy: order_by };
}

/** The body of `POST /api/v1/query`: the query MCP query and query_sessions take, in snake_case and current names. */
export const StatsApiQuerySchema = StatsApiBodySchema
  // Zod skips a transform when a field has a bad value, and a 400 lists every problem, so the checks run before it
  .superRefine((body, ctx) => {
    for (const { code, path, message } of queryIssues(toQueryInput(body), STATS_API_FIELD_NAMES)) {
      ctx.addIssue({ code: 'custom', message, path, params: { issueCode: code } });
    }
  })
  .transform(toQueryInput);

export const StatsApiMetaSchema = QueryMetaSchema.omit({ hasMore: true }).extend({
  has_more: QueryMetaSchema.shape.hasMore,
});

/** The response body, with the meta in snake_case as the request is. */
export function toStatsApiResponse({ results, meta: { hasMore, ...meta } }: QueryResponse) {
  return { results, meta: { ...meta, has_more: hasMore } satisfies z.infer<typeof StatsApiMetaSchema> };
}
