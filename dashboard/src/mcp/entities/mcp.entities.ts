import { z } from 'zod';
import { METRIC_KEYS } from '@/lib/analytics-query/registry/metrics';
import { DIMENSION_KEYS } from '@/lib/analytics-query/registry/dimensions';
import { SESSION_METRIC_KEYS } from '@/lib/analytics-query/registry/sessionMetrics';
import { SESSION_DIMENSION_KEYS } from '@/lib/analytics-query/registry/sessionDimensions';
import { FilterColumnSchema } from '@/entities/analytics/filter.entities';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';
import {
  EVENT_ORDER_BY_KEYS,
  QUERY_FIELD_DESCRIPTIONS,
  QUERY_GRANULARITIES,
  QueryEndDateSchema,
  QueryLimitSchema,
  QueryOrderSchema,
  QueryStartDateSchema,
  SESSION_ORDER_BY_KEYS,
  SESSION_PAGE_FILTER_COLUMNS,
  SESSION_QUERY_FIELD_DESCRIPTIONS,
  TIMEZONE_REQUIRED_MESSAGE,
  customDateRangeRefinement,
  dateOrderRefinement,
  eventOrderByRefinement,
  isEventOrderByKey,
  orderByDateRefinement,
  orderByKeysMessage,
  queryFilterSchema,
  queryFiltersSchema,
  queryMetricsSchema,
  requestedOrderByRefinement,
  timezoneTransform,
} from '@/entities/analytics/query.entities';

export const McpDateRangeSchema = z.object({
  timeRange: z.enum(TIME_RANGE_VALUES).describe(QUERY_FIELD_DESCRIPTIONS.timeRange),
  startDate: QueryStartDateSchema.describe(QUERY_FIELD_DESCRIPTIONS.startDate),
  endDate: QueryEndDateSchema.describe(QUERY_FIELD_DESCRIPTIONS.endDate),
  timezone: z
    .string({ error: (issue) => (issue.input === undefined ? TIMEZONE_REQUIRED_MESSAGE : undefined) })
    .describe(QUERY_FIELD_DESCRIPTIONS.timezone)
    .transform(timezoneTransform),
});

export const McpFiltersSchema = queryFiltersSchema(queryFilterSchema(FilterColumnSchema))
  .optional()
  .describe(QUERY_FIELD_DESCRIPTIONS.filters);

const McpQueryInputBaseSchema = McpDateRangeSchema.extend({
  metrics: queryMetricsSchema(z.enum(METRIC_KEYS)).describe(QUERY_FIELD_DESCRIPTIONS.metrics),
  dimensions: z.array(z.enum(DIMENSION_KEYS)).optional().describe(QUERY_FIELD_DESCRIPTIONS.dimensions),
  filters: McpFiltersSchema,
  granularity: z.enum(QUERY_GRANULARITIES).optional().describe(QUERY_FIELD_DESCRIPTIONS.granularity),
  orderBy: z
    .string()
    .refine(isEventOrderByKey, { message: orderByKeysMessage(EVENT_ORDER_BY_KEYS) })
    .optional()
    .describe(QUERY_FIELD_DESCRIPTIONS.orderBy),
  order: QueryOrderSchema.describe(QUERY_FIELD_DESCRIPTIONS.order),
  limit: QueryLimitSchema.describe(QUERY_FIELD_DESCRIPTIONS.limit),
});

export const McpQueryInputSchema = McpQueryInputBaseSchema.refine(
  customDateRangeRefinement.check,
  customDateRangeRefinement,
)
  .refine(dateOrderRefinement.check, dateOrderRefinement)
  .refine(eventOrderByRefinement.check, eventOrderByRefinement)
  .refine(orderByDateRefinement.check, orderByDateRefinement);

const McpSessionFiltersSchema = queryFiltersSchema(
  queryFilterSchema(z.union([z.enum(SESSION_PAGE_FILTER_COLUMNS), FilterColumnSchema])),
)
  .optional()
  .describe('Filters to apply. Accepts the query filter columns plus entry_page and exit_page.');

const McpQuerySessionsInputBaseSchema = McpDateRangeSchema.extend({
  metrics: queryMetricsSchema(z.enum(SESSION_METRIC_KEYS)).describe(SESSION_QUERY_FIELD_DESCRIPTIONS.metrics),
  dimensions: z
    .array(z.enum(SESSION_DIMENSION_KEYS))
    .optional()
    .describe(SESSION_QUERY_FIELD_DESCRIPTIONS.dimensions),
  filters: McpSessionFiltersSchema,
  granularity: z.enum(QUERY_GRANULARITIES).optional().describe(QUERY_FIELD_DESCRIPTIONS.granularity),
  orderBy: z.enum(SESSION_ORDER_BY_KEYS).optional().describe(QUERY_FIELD_DESCRIPTIONS.orderBy),
  order: QueryOrderSchema.describe(QUERY_FIELD_DESCRIPTIONS.order),
  limit: QueryLimitSchema.describe(QUERY_FIELD_DESCRIPTIONS.limit),
});

export const McpQuerySessionsInputSchema = McpQuerySessionsInputBaseSchema.refine(
  customDateRangeRefinement.check,
  customDateRangeRefinement,
)
  .refine(dateOrderRefinement.check, dateOrderRefinement)
  .refine(requestedOrderByRefinement.check, requestedOrderByRefinement)
  .refine(orderByDateRefinement.check, orderByDateRefinement);
