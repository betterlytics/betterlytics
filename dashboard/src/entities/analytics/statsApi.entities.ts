import { z } from 'zod';
import { METRIC_KEYS } from '@/lib/analytics-query/registry/metrics';
import { DIMENSION_KEYS } from '@/lib/analytics-query/registry/dimensions';
import { SESSION_METRIC_KEYS } from '@/lib/analytics-query/registry/sessionMetrics';
import { SESSION_DIMENSION_KEYS } from '@/lib/analytics-query/registry/sessionDimensions';
import { FilterColumnSchema, FILTER_OPERATORS } from '@/entities/analytics/filter.entities';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';
import {
  QUERY_DEFAULT_LIMIT,
  QUERY_GRANULARITIES,
  QUERY_MAX_LIMIT,
  SESSION_PAGE_FILTER_COLUMNS,
  TIMEZONE_REQUIRED_MESSAGE,
  customDateRangeRefinement,
  dateOrderRefinement,
  isSessionPageFilterColumn,
  orderByDateRefinement,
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
    errorMap: (issue, ctx) => {
      if (issue.code !== z.ZodIssueCode.invalid_enum_value) return { message: ctx.defaultError };
      const received = String(issue.received);
      if (otherKeys.includes(received)) {
        return { message: `${received} is ${ARTICLE[other]} ${other} ${noun}; use "kind": "${other}"` };
      }
      return { message: `Unknown ${noun} "${received}". Use one of: ${keys.join(', ')}` };
    },
  });
}

function orderByKey<T extends KeyList>(keys: T) {
  return z.enum(keys, {
    errorMap: (issue, ctx) =>
      issue.code === z.ZodIssueCode.invalid_enum_value
        ? { message: `orderBy must be one of: ${keys.join(', ')}` }
        : { message: ctx.defaultError },
  });
}

const EventFilterColumnSchema = z
  .string()
  .superRefine((column, ctx) => {
    if (FilterColumnSchema.safeParse(column).success) return;
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: isSessionPageFilterColumn(column)
        ? `${column} is a sessions filter column; use "kind": "sessions"`
        : `Unknown filter column "${column}"`,
    });
  })
  .pipe(FilterColumnSchema);

const SessionFilterColumnSchema = z
  .string()
  .refine(
    (column) => isSessionPageFilterColumn(column) || FilterColumnSchema.safeParse(column).success,
    (column) => ({
      message: `Unknown filter column "${column}"`,
    }),
  )
  .pipe(z.union([z.enum(SESSION_PAGE_FILTER_COLUMNS), FilterColumnSchema]));

function filtersOf<Column extends z.ZodTypeAny>(column: Column) {
  return z
    .array(
      z
        .object({
          column,
          operator: z.enum(FILTER_OPERATORS),
          values: z.array(z.string()).min(1),
        })
        .strict(),
    )
    .optional();
}

const sharedFields = {
  timeRange: z.enum(TIME_RANGE_VALUES),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be in YYYY-MM-DD format')
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'endDate must be in YYYY-MM-DD format')
    .optional(),
  timezone: z.string({ required_error: TIMEZONE_REQUIRED_MESSAGE }).transform(timezoneTransform),
  granularity: z.enum(QUERY_GRANULARITIES).optional(),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
  limit: z.number().int().min(1).max(QUERY_MAX_LIMIT).optional().default(QUERY_DEFAULT_LIMIT),
};

const EventsQuerySchema = z
  .object({
    kind: z.literal('events'),
    ...sharedFields,
    metrics: z.array(kindKey('events', 'metric', METRIC_KEYS, SESSION_METRIC_KEYS)).min(1),
    dimensions: z.array(kindKey('events', 'dimension', DIMENSION_KEYS, SESSION_DIMENSION_KEYS)).optional(),
    filters: filtersOf(EventFilterColumnSchema),
    orderBy: orderByKey(['date', ...METRIC_KEYS, ...DIMENSION_KEYS]).optional(),
  })
  .strict();

const SessionsQuerySchema = z
  .object({
    kind: z.literal('sessions'),
    ...sharedFields,
    metrics: z.array(kindKey('sessions', 'metric', SESSION_METRIC_KEYS, METRIC_KEYS)).min(1),
    dimensions: z.array(kindKey('sessions', 'dimension', SESSION_DIMENSION_KEYS, DIMENSION_KEYS)).optional(),
    filters: filtersOf(SessionFilterColumnSchema),
    orderBy: orderByKey(['date', ...SESSION_METRIC_KEYS, ...SESSION_DIMENSION_KEYS]).optional(),
  })
  .strict();

/** The body of `POST /api/v1/query`: MCP's query or query_sessions input, picked by a required kind. */
export const StatsApiQuerySchema = z
  .discriminatedUnion('kind', [EventsQuerySchema, SessionsQuerySchema], {
    errorMap: (issue, ctx) =>
      issue.code === z.ZodIssueCode.invalid_union_discriminator
        ? { message: `kind is required and must be one of: ${STATS_API_QUERY_KINDS.join(', ')}` }
        : { message: ctx.defaultError },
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
      if (!rule.check(query)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: rule.message, path: [path] });
    }
  });

export type StatsApiQuery = z.infer<typeof StatsApiQuerySchema>;
