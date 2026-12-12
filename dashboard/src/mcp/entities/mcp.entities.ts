import { z } from 'zod';
import { METRIC_KEYS } from '@/lib/analytics-query/registry/metrics';
import { DIMENSION_KEYS } from '@/lib/analytics-query/registry/dimensions';
import { SESSION_METRIC_KEYS } from '@/lib/analytics-query/registry/sessionMetrics';
import { SESSION_DIMENSION_KEYS } from '@/lib/analytics-query/registry/sessionDimensions';
import { FilterColumnSchema } from '@/entities/analytics/filter.entities';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';
import {
  EVENT_ORDER_BY_KEYS,
  QUERY_GRANULARITIES,
  QueryEndDateSchema,
  QueryLimitSchema,
  QueryOrderSchema,
  QueryStartDateSchema,
  SESSION_ORDER_BY_KEYS,
  SESSION_PAGE_FILTER_COLUMNS,
  TIMEZONE_REQUIRED_MESSAGE,
  customDateRangeRefinement,
  dateOrderRefinement,
  eventOrderByRefinement,
  isEventOrderByKey,
  orderByDateRefinement,
  orderByKeysMessage,
  queryFilterSchema,
  queryMetricsSchema,
  requestedOrderByRefinement,
  timezoneTransform,
} from '@/entities/analytics/query.entities';

export const McpDateRangeSchema = z.object({
  timeRange: z
    .enum(TIME_RANGE_VALUES)
    .describe(
      `Time range preset. Valid values: ${TIME_RANGE_VALUES.join(', ')}. Use "custom" with startDate/endDate for arbitrary ranges.`,
    ),
  startDate: QueryStartDateSchema.describe(
    'Start date in YYYY-MM-DD format. Required when timeRange is "custom".',
  ),
  endDate: QueryEndDateSchema.describe(
    'End date in YYYY-MM-DD format (inclusive). Required when timeRange is "custom".',
  ),
  timezone: z
    .string({ error: (issue) => (issue.input === undefined ? TIMEZONE_REQUIRED_MESSAGE : undefined) })
    .describe(
      'IANA time zone identifier, e.g. "Europe/Berlin", "America/New_York" or "UTC". Unknown time zones are rejected.',
    )
    .transform(timezoneTransform),
});

export const McpFiltersSchema = z
  .array(queryFilterSchema(FilterColumnSchema))
  .optional()
  .describe('Filters to apply');

const McpQueryInputBaseSchema = McpDateRangeSchema.extend({
  metrics: queryMetricsSchema(z.enum(METRIC_KEYS)).describe('Metrics to query, e.g. ["visitors", "pageviews"]'),
  dimensions: z.array(z.enum(DIMENSION_KEYS)).optional().describe('Dimensions to group by, e.g. ["device_type"]'),
  filters: McpFiltersSchema,
  granularity: z
    .enum(QUERY_GRANULARITIES)
    .optional()
    .describe('Time-series granularity. Omit for aggregate totals.'),
  orderBy: z
    .string()
    .refine(isEventOrderByKey, { message: orderByKeysMessage(EVENT_ORDER_BY_KEYS) })
    .optional()
    .describe(
      'Requested metric or dimension to sort by. Defaults to first metric. Time-series queries (with granularity) are always sorted by date.',
    ),
  order: QueryOrderSchema.describe('Sort direction. Defaults to desc.'),
  limit: QueryLimitSchema.describe('Max rows to return. Defaults to 100, or 1000 with a granularity.'),
});

export const McpQueryInputSchema = McpQueryInputBaseSchema.refine(
  customDateRangeRefinement.check,
  customDateRangeRefinement,
)
  .refine(dateOrderRefinement.check, dateOrderRefinement)
  .refine(eventOrderByRefinement.check, eventOrderByRefinement)
  .refine(orderByDateRefinement.check, orderByDateRefinement);

const McpSessionFiltersSchema = z
  .array(queryFilterSchema(z.union([z.enum(SESSION_PAGE_FILTER_COLUMNS), FilterColumnSchema])))
  .optional()
  .describe('Filters to apply. Accepts the query filter columns plus entry_page and exit_page.');

const McpQuerySessionsInputBaseSchema = McpDateRangeSchema.extend({
  metrics: queryMetricsSchema(z.enum(SESSION_METRIC_KEYS)).describe(
    'Session metrics to query, e.g. ["sessions", "bounce_rate"]',
  ),
  dimensions: z
    .array(z.enum(SESSION_DIMENSION_KEYS))
    .optional()
    .describe('Session dimensions to group by, e.g. ["entry_page"]'),
  filters: McpSessionFiltersSchema,
  granularity: z
    .enum(QUERY_GRANULARITIES)
    .optional()
    .describe('Time-series granularity. Omit for aggregate totals.'),
  orderBy: z
    .enum(SESSION_ORDER_BY_KEYS)
    .optional()
    .describe(
      'Requested metric or dimension to sort by. Defaults to first metric. Time-series queries (with granularity) are always sorted by date.',
    ),
  order: QueryOrderSchema.describe('Sort direction. Defaults to desc.'),
  limit: QueryLimitSchema.describe('Max rows to return. Defaults to 100, or 1000 with a granularity.'),
});

export const McpQuerySessionsInputSchema = McpQuerySessionsInputBaseSchema.refine(
  customDateRangeRefinement.check,
  customDateRangeRefinement,
)
  .refine(dateOrderRefinement.check, dateOrderRefinement)
  .refine(requestedOrderByRefinement.check, requestedOrderByRefinement)
  .refine(orderByDateRefinement.check, orderByDateRefinement);
