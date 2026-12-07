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
  isSessionPageFilterColumn,
  orderByDateRefinement,
  orderByKeysMessage,
  queryFilterSchema,
  queryMetricsSchema,
  requestedOrderByRefinement,
  timezoneTransform,
} from '@/entities/analytics/query.entities';

export const STATS_API_QUERY_KINDS = ['events', 'sessions'] as const;
export type StatsApiQueryKind = (typeof STATS_API_QUERY_KINDS)[number];

const OTHER_KIND: Record<StatsApiQueryKind, StatsApiQueryKind> = { events: 'sessions', sessions: 'events' };
const ARTICLE: Record<StatsApiQueryKind, string> = { events: 'an', sessions: 'a' };

type KeyList = readonly [string, ...string[]];

/** A metric or dimension of one kind; one that belongs to the other kind says which kind to send instead. */
function kindKey<T extends KeyList>(
  kind: StatsApiQueryKind,
  noun: 'metric' | 'dimension',
  keys: T,
  otherKeys: KeyList,
) {
  const other = OTHER_KIND[kind];
  return z.enum(keys, {
    error: ({ input }) => {
      if (typeof input !== 'string') return undefined;
      if (otherKeys.includes(input)) {
        return `${input} is ${ARTICLE[other]} ${other} ${noun}; use "kind": "${other}"`;
      }
      return `Unknown ${noun} "${input}". Use one of: ${keys.join(', ')}`;
    },
  });
}

function orderByKey<T extends KeyList>(keys: T) {
  return z.enum(keys, {
    error: ({ input }) => (typeof input === 'string' ? orderByKeysMessage(keys) : undefined),
  });
}

const EventFilterColumnSchema = z
  .string()
  .superRefine((column, ctx) => {
    if (FilterColumnSchema.safeParse(column).success) return;
    ctx.addIssue({
      code: 'custom',
      message: isSessionPageFilterColumn(column)
        ? `${column} is a sessions filter column; use "kind": "sessions"`
        : `Unknown filter column "${column}"`,
    });
  })
  .pipe(FilterColumnSchema);

const SessionFilterColumnSchema = z
  .string()
  .superRefine((column, ctx) => {
    if (isSessionPageFilterColumn(column) || FilterColumnSchema.safeParse(column).success) return;
    ctx.addIssue({ code: 'custom', message: `Unknown filter column "${column}"` });
  })
  .pipe(z.union([z.enum(SESSION_PAGE_FILTER_COLUMNS), FilterColumnSchema]));

function filtersOf<Column extends z.ZodType>(column: Column) {
  return z.array(queryFilterSchema(column).strict()).optional();
}

const sharedFields = {
  timeRange: z.enum(TIME_RANGE_VALUES),
  startDate: QueryStartDateSchema,
  endDate: QueryEndDateSchema,
  timezone: z
    .string({ error: (issue) => (issue.input === undefined ? TIMEZONE_REQUIRED_MESSAGE : undefined) })
    .transform(timezoneTransform),
  granularity: z.enum(QUERY_GRANULARITIES).optional(),
  order: QueryOrderSchema,
  limit: QueryLimitSchema,
};

const EventsQuerySchema = z
  .object({
    kind: z.literal('events'),
    ...sharedFields,
    metrics: queryMetricsSchema(kindKey('events', 'metric', METRIC_KEYS, SESSION_METRIC_KEYS)),
    dimensions: z.array(kindKey('events', 'dimension', DIMENSION_KEYS, SESSION_DIMENSION_KEYS)).optional(),
    filters: filtersOf(EventFilterColumnSchema),
    orderBy: orderByKey(EVENT_ORDER_BY_KEYS).optional(),
  })
  .strict();

const SessionsQuerySchema = z
  .object({
    kind: z.literal('sessions'),
    ...sharedFields,
    metrics: queryMetricsSchema(kindKey('sessions', 'metric', SESSION_METRIC_KEYS, METRIC_KEYS)),
    dimensions: z.array(kindKey('sessions', 'dimension', SESSION_DIMENSION_KEYS, DIMENSION_KEYS)).optional(),
    filters: filtersOf(SessionFilterColumnSchema),
    orderBy: orderByKey(SESSION_ORDER_BY_KEYS).optional(),
  })
  .strict();

/** The body of `POST /api/v1/query`: MCP's query or query_sessions input, picked by a required kind. */
export const StatsApiQuerySchema = z
  .discriminatedUnion('kind', [EventsQuerySchema, SessionsQuerySchema], {
    // also called for a body that is not an object, which keeps Zod's own message
    error: (issue) =>
      issue.code === 'invalid_union'
        ? `kind is required and must be one of: ${STATS_API_QUERY_KINDS.join(', ')}`
        : undefined,
  })
  // MCP's query_sessions rules for both kinds, pointed at the field they are about. Unlike MCP query, an event time
  // series also refuses an unrequested sort key instead of ignoring it.
  .superRefine((query, ctx) => {
    const rules = [
      { rule: customDateRangeRefinement, path: 'startDate' },
      { rule: dateOrderRefinement, path: 'startDate' },
      { rule: requestedOrderByRefinement, path: 'orderBy' },
      { rule: orderByDateRefinement, path: 'orderBy' },
    ];
    for (const { rule, path } of rules) {
      if (!rule.check(query)) ctx.addIssue({ code: 'custom', message: rule.error, path: [path] });
    }
  });

export type StatsApiQuery = z.infer<typeof StatsApiQuerySchema>;
