import { z } from 'zod';
import { METRICS, METRIC_KEYS } from '@/lib/analytics-query/registry/metrics';
import { DIMENSIONS, DIMENSION_KEYS } from '@/lib/analytics-query/registry/dimensions';
import { SESSION_METRICS, SESSION_METRIC_KEYS } from '@/lib/analytics-query/registry/sessionMetrics';
import {
  SESSION_DIMENSIONS,
  SESSION_DIMENSION_KEYS,
  getSessionDimensionByKey,
  type SessionDimensionKey,
} from '@/lib/analytics-query/registry/sessionDimensions';
import { getFilterColumnDescription } from '@/lib/analytics-query/registry/filterColumns';
import {
  FILTER_COLUMNS,
  FilterColumnSchema,
  PROPERTY_KEY_PATTERN,
  type FilterColumn,
  type TableFilterColumn,
} from '@/entities/analytics/filter.entities';
import { PROPERTY_SOURCE_LIST } from '@/entities/analytics/propertySources';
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
  isSessionPageFilterColumn,
  orderByDateRefinement,
  orderByKeysMessage,
  queryFilterSchema,
  queryFiltersSchema,
  queryMetricsSchema,
  requestedOrderByRefinement,
  timezoneTransform,
} from '@/entities/analytics/query.entities';

export const STATS_API_QUERY_KINDS = ['events', 'sessions'] as const;
export type StatsApiQueryKind = (typeof STATS_API_QUERY_KINDS)[number];

const OTHER_KIND: Record<StatsApiQueryKind, StatsApiQueryKind> = { events: 'sessions', sessions: 'events' };
const ARTICLE: Record<StatsApiQueryKind, string> = { events: 'an', sessions: 'a' };

type KeyList = readonly [string, ...string[]];
type KeyDescription = { key: string; description: string };

// The metadata below only feeds the OpenAPI reference (lib/stats-api/openapi.ts). It stays on schemas this file
// creates: Zod copies metadata onto derived schemas, and MCP's tool list is built from the shared ones.

type ValueGroup = 'Page' | 'Device' | 'Geography' | 'Referrer' | 'UTM' | 'Event' | 'Properties';

/** The group each dimension and filter column is listed under, so long value lists in the reference split up. */
const VALUE_GROUPS: Record<TableFilterColumn | SessionDimensionKey, ValueGroup> = {
  url: 'Page',
  domain: 'Page',
  entry_page: 'Page',
  exit_page: 'Page',
  device_type: 'Device',
  browser: 'Device',
  browser_version: 'Device',
  os: 'Device',
  os_version: 'Device',
  country_code: 'Geography',
  subdivision_code: 'Geography',
  city: 'Geography',
  referrer_source: 'Referrer',
  referrer_source_name: 'Referrer',
  referrer_search_term: 'Referrer',
  referrer_url: 'Referrer',
  utm_source: 'UTM',
  utm_medium: 'UTM',
  utm_campaign: 'UTM',
  utm_term: 'UTM',
  utm_content: 'UTM',
  event_type: 'Event',
  custom_event_name: 'Event',
  outbound_link_url: 'Event',
};

/** Per-value descriptions, which the reference shows next to each allowed value, and the values' groups if any. */
function enumMeta(entries: readonly KeyDescription[]) {
  const groups: Record<string, string> = Object.fromEntries(
    entries.flatMap(({ key }) => (key in VALUE_GROUPS ? [[key, VALUE_GROUPS[key as keyof typeof VALUE_GROUPS]]] : [])),
  );
  return {
    'x-enumDescriptions': Object.fromEntries(entries.map(({ key, description }) => [key, description])),
    ...(Object.keys(groups).length > 0 && { 'x-enumGroups': groups }),
  };
}

/** A metric or dimension of one kind; one that belongs to the other kind says which kind to send instead. */
function kindKey<T extends KeyList>(
  kind: StatsApiQueryKind,
  noun: 'metric' | 'dimension',
  keys: T,
  otherKeys: KeyList,
  descriptions: readonly KeyDescription[],
) {
  const other = OTHER_KIND[kind];
  return z
    .enum(keys, {
      error: ({ input }) => {
        if (typeof input !== 'string') return undefined;
        if (otherKeys.includes(input)) {
          return `${input} is ${ARTICLE[other]} ${other} ${noun}; use "kind": "${other}"`;
        }
        return `Unknown ${noun} "${input}". Use one of: ${keys.join(', ')}`;
      },
    })
    .meta(enumMeta(descriptions));
}

function orderByKey<T extends KeyList>(keys: T) {
  return z.enum(keys, {
    error: ({ input }) => (typeof input === 'string' ? orderByKeysMessage(keys) : undefined),
  });
}

// A code span, so Markdown renderers such as the reference page keep the angle brackets.
const PROPERTY_KEY_PLACEHOLDER = '`<key>`';

/**
 * The column fields accept any string before checking it, so the reference would only show a string. This lists
 * the fixed columns and the property column forms instead.
 */
function filterColumnMeta(fixedColumns: readonly KeyDescription[]) {
  return {
    override: {
      anyOf: [
        {
          type: 'string' as const,
          enum: fixedColumns.map(({ key }) => key),
          ...enumMeta(fixedColumns),
        },
        ...PROPERTY_SOURCE_LIST.map(({ prefix }) => ({
          type: 'string' as const,
          // The prefix, then the runtime key pattern without its leading ^.
          pattern: `^${prefix.replace('.', '\\.')}${PROPERTY_KEY_PATTERN.source.slice(1)}`,
          description: getFilterColumnDescription(`${prefix}${PROPERTY_KEY_PLACEHOLDER}` as FilterColumn),
          // A pattern stands for one value of the list, so it carries its group itself.
          'x-group': 'Properties' satisfies ValueGroup,
        })),
      ],
    },
  };
}

const EVENT_FILTER_COLUMNS = FILTER_COLUMNS.map((key) => ({ key, description: getFilterColumnDescription(key) }));
const SESSION_FILTER_COLUMNS = [
  ...SESSION_PAGE_FILTER_COLUMNS.map((key) => ({ key, description: getSessionDimensionByKey(key)!.description })),
  ...EVENT_FILTER_COLUMNS,
];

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
  .pipe(FilterColumnSchema)
  .meta(filterColumnMeta(EVENT_FILTER_COLUMNS));

const SessionFilterColumnSchema = z
  .string()
  .superRefine((column, ctx) => {
    if (isSessionPageFilterColumn(column) || FilterColumnSchema.safeParse(column).success) return;
    ctx.addIssue({ code: 'custom', message: `Unknown filter column "${column}"` });
  })
  .pipe(z.union([z.enum(SESSION_PAGE_FILTER_COLUMNS), FilterColumnSchema]))
  .meta(filterColumnMeta(SESSION_FILTER_COLUMNS));

function filtersOf<Column extends z.ZodType>(column: Column, description: string) {
  return queryFiltersSchema(queryFilterSchema(column).strict()).optional().meta({ description });
}

const sharedFields = {
  timeRange: z.enum(TIME_RANGE_VALUES).meta({ description: QUERY_FIELD_DESCRIPTIONS.timeRange }),
  startDate: QueryStartDateSchema.meta({ description: QUERY_FIELD_DESCRIPTIONS.startDate, example: '2026-01-01' }),
  endDate: QueryEndDateSchema.meta({ description: QUERY_FIELD_DESCRIPTIONS.endDate, example: '2026-01-31' }),
  timezone: z
    .string({ error: (issue) => (issue.input === undefined ? TIMEZONE_REQUIRED_MESSAGE : undefined) })
    .meta({ description: QUERY_FIELD_DESCRIPTIONS.timezone, example: 'Europe/Berlin' })
    .transform(timezoneTransform),
  granularity: z.enum(QUERY_GRANULARITIES).optional().meta({ description: QUERY_FIELD_DESCRIPTIONS.granularity }),
  order: QueryOrderSchema.meta({ description: QUERY_FIELD_DESCRIPTIONS.order }),
  limit: QueryLimitSchema.meta({ description: QUERY_FIELD_DESCRIPTIONS.limit }),
};

const EventsQuerySchema = z
  .object({
    kind: z.literal('events').meta({
      description:
        'The query kind. "events" counts the events in the range, with the event metrics, dimensions and filter columns.',
    }),
    ...sharedFields,
    metrics: queryMetricsSchema(kindKey('events', 'metric', METRIC_KEYS, SESSION_METRIC_KEYS, METRICS)).meta({
      description: QUERY_FIELD_DESCRIPTIONS.metrics,
    }),
    dimensions: z
      .array(kindKey('events', 'dimension', DIMENSION_KEYS, SESSION_DIMENSION_KEYS, DIMENSIONS))
      .optional()
      .meta({ description: QUERY_FIELD_DESCRIPTIONS.dimensions }),
    filters: filtersOf(EventFilterColumnSchema, QUERY_FIELD_DESCRIPTIONS.filters),
    orderBy: orderByKey(EVENT_ORDER_BY_KEYS).optional().meta({ description: QUERY_FIELD_DESCRIPTIONS.orderBy }),
  })
  .strict()
  .meta({ id: 'EventsQuery', title: 'events' });

const SESSION_METRIC_DESCRIPTIONS = SESSION_METRICS.map(({ key, unit, description }) => ({
  key,
  description: `${description} Unit: ${unit}.`,
}));

const SessionsQuerySchema = z
  .object({
    kind: z.literal('sessions').meta({
      description:
        'The query kind. "sessions" aggregates the sessions that started in the range, with the session metrics, dimensions and filter columns.',
    }),
    ...sharedFields,
    metrics: queryMetricsSchema(
      kindKey('sessions', 'metric', SESSION_METRIC_KEYS, METRIC_KEYS, SESSION_METRIC_DESCRIPTIONS),
    ).meta({ description: SESSION_QUERY_FIELD_DESCRIPTIONS.metrics }),
    dimensions: z
      .array(kindKey('sessions', 'dimension', SESSION_DIMENSION_KEYS, DIMENSION_KEYS, SESSION_DIMENSIONS))
      .optional()
      .meta({ description: SESSION_QUERY_FIELD_DESCRIPTIONS.dimensions }),
    filters: filtersOf(
      SessionFilterColumnSchema,
      'Filters to apply. Accepts the events filter columns plus entry_page and exit_page.',
    ),
    orderBy: orderByKey(SESSION_ORDER_BY_KEYS).optional().meta({ description: QUERY_FIELD_DESCRIPTIONS.orderBy }),
  })
  .strict()
  .meta({ id: 'SessionsQuery', title: 'sessions' });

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
