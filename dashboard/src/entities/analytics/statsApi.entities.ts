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
import { planIssues } from '@/lib/analytics-query/planner';
import { PROPERTY_KEY_PATTERN } from '@/entities/analytics/filter.entities';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';
import {
  QUERY_FIELD_DESCRIPTIONS,
  QUERY_FILTER_FIELD_DESCRIPTIONS,
  QUERY_FILTER_OPERATOR_DESCRIPTIONS,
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
  queryFiltersSchema,
  queryMetricsSchema,
  queryRangeIssues,
  requestedOrderByRefinement,
  seriesOrderByRefinement,
  seriesOrderRefinement,
  timezoneTransform,
} from '@/entities/analytics/query.entities';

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

/** The body of `POST /api/v1/query`, the query MCP query and query_sessions take, in its current names only. */
export const StatsApiQuerySchema = z
  .strictObject({
    timeRange: z.enum(TIME_RANGE_VALUES).meta({ description: QUERY_FIELD_DESCRIPTIONS.timeRange }),
    startDate: QueryStartDateSchema.meta({
      description: QUERY_FIELD_DESCRIPTIONS.startDate,
      example: '2026-01-01',
    }),
    endDate: QueryEndDateSchema.meta({ description: QUERY_FIELD_DESCRIPTIONS.endDate, example: '2026-01-31' }),
    timezone: z
      .string({ error: (issue) => (issue.input === undefined ? TIMEZONE_REQUIRED_MESSAGE : undefined) })
      .meta({ description: QUERY_FIELD_DESCRIPTIONS.timezone, example: 'Europe/Berlin' })
      .transform(timezoneTransform),
    metrics: queryMetricsSchema(MetricSchema).meta({ description: QUERY_FIELD_DESCRIPTIONS.metrics }),
    dimensions: queryDimensionsSchema(DimensionNameSchema)
      .optional()
      .meta({ description: QUERY_FIELD_DESCRIPTIONS.dimensions }),
    filters: queryFiltersSchema(FilterSchema).optional().meta({ description: QUERY_FIELD_DESCRIPTIONS.filters }),
    granularity: z
      .enum(QUERY_GRANULARITIES)
      .optional()
      .meta({ description: QUERY_FIELD_DESCRIPTIONS.granularity }),
    orderBy: z.string().optional().meta({ description: QUERY_FIELD_DESCRIPTIONS.orderBy }),
    order: QueryOrderSchema.meta({ description: QUERY_FIELD_DESCRIPTIONS.order }),
    limit: QueryLimitSchema.meta({ description: QUERY_FIELD_DESCRIPTIONS.limit }),
    offset: QueryOffsetSchema.meta({ description: QUERY_FIELD_DESCRIPTIONS.offset }),
  })
  .meta({ id: 'Query' })
  // Each rule points at the field it is about
  .superRefine((query, ctx) => {
    const rules = [
      { rule: customDateRangeRefinement, path: 'startDate' },
      { rule: dateOrderRefinement, path: 'startDate' },
      { rule: requestedOrderByRefinement, path: 'orderBy' },
      { rule: orderByDateRefinement, path: 'orderBy' },
      { rule: seriesOrderByRefinement, path: 'orderBy' },
      { rule: seriesOrderRefinement, path: 'order' },
    ];
    for (const { rule, path } of rules) {
      if (!rule.check(query)) ctx.addIssue({ code: 'custom', message: rule.error, path: [path] });
    }
    for (const { path, message } of queryRangeIssues(query))
      ctx.addIssue({ code: 'custom', message, path: [path] });
    for (const { code, path, message } of planIssues(query)) {
      ctx.addIssue({ code: 'custom', message, path, params: { issueCode: code } });
    }
  });

export type StatsApiQuery = z.infer<typeof StatsApiQuerySchema>;
