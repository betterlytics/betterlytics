import { METRICS, type FieldScope } from '@/lib/analytics-query/registry/metrics';
import { DIMENSIONS, PROPERTY_DIMENSIONS } from '@/lib/analytics-query/registry/dimensions';
import {
  DEPRECATED_DIMENSIONS,
  DEPRECATED_METRICS,
  DEPRECATED_OPERATORS,
  DEPRECATED_PROPERTY_PREFIXES,
  DEPRECATED_TIME_RANGES,
  REMOVED_NAMES,
} from '@/lib/analytics-query/registry/names';
import { QUERY_PRESETS } from '@/lib/analytics-query/registry/timeRanges';
import { FILTER_COLUMNS, FILTER_OPERATORS } from '@/entities/analytics/filter.entities';
import { getFilterColumnDescription } from '@/lib/analytics-query/registry/filterColumns';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';
import {
  QUERY_FILTER_FIELD_DESCRIPTIONS,
  QUERY_FILTER_OPERATORS,
  QUERY_GRANULARITIES,
  QUERY_MAX_CUSTOM_DAYS,
  QUERY_MAX_DIMENSIONS,
} from '@/entities/analytics/query.entities';
import { DASHBOARD_ID_DESCRIPTION } from '@/mcp/context';
import { MCP_QUERY_FIELD_DESCRIPTIONS } from '@/mcp/entities/mcp.entities';

type ToolInput = { name: string; type: string; required: boolean; description: string };
type ToolDescription = { name: string; description: string; inputs: ToolInput[] };
export type ToolAvailability = { uptimeMonitoring: boolean; publicStatusPages: boolean };

const TIMEZONE_INPUT: ToolInput = {
  name: 'timezone',
  type: 'string',
  required: true,
  description: 'IANA time zone, e.g. "Europe/Berlin" or "UTC". Unknown time zones are rejected.',
};

const DASHBOARD_ID_INPUT: ToolInput = {
  name: 'dashboardId',
  type: 'string',
  required: false,
  description: DASHBOARD_ID_DESCRIPTION,
};

const LIST_DASHBOARDS_TOOL: ToolDescription = {
  name: 'list_dashboards',
  description:
    "List the dashboards this connection can read, newest membership first, with each dashboard's id, domain and your role on it. Pass an id as dashboardId to the other tools.",
  inputs: [],
};

type SchemaDescription = {
  dashboards: { description: string };
  metrics: { key: string; scope: FieldScope; unit: string; description: string }[];
  dimensions: { key: string; scope: FieldScope; description: string }[];
  scopes: Record<FieldScope, string> & { description: string };
  combining: string[];
  filters: {
    description: string;
    operators: readonly string[];
    example: { dimension: string; operator: string; values: string[] };
  };
  nullValues: string;
  timeSeries: string;
  deprecatedNames: DeprecatedNamesDescription;
  dashboardFilters: {
    description: string;
    columns: { key: string; description: string }[];
    operators: readonly string[];
    example: { column: string; operator: string; values: string[] };
  };
  globalProperties: { description: string };
  customEventProperties: { description: string };
  timeRanges: { key: string; description: string }[];
  dashboardTimeRanges: { description: string; values: string[] };
  customDateRange: { description: string; example: { timeRange: string; startDate: string; endDate: string } };
  granularities: readonly string[];
  granularityRules: string;
  orderBy: { description: string };
  order: { description: string; validValues: string[] };
  timezone: { format: string; examples: string[]; unknown: string };
  tools: { name: string; description: string; inputs: ToolInput[] }[];
};

type DeprecatedNamesDescription = {
  description: string;
  metrics: Record<string, string>;
  dimensions: Record<string, string>;
  propertyPrefixes: Record<string, string>;
  operators: Record<string, string>;
  timeRanges: Record<string, string>;
  filterFields: Record<string, string>;
  removed: Record<string, string>;
  changedMeaning: Record<string, string>;
};

export function getSchemaDescription(available: ToolAvailability): SchemaDescription {
  const schema = describeDashboardSchema(available);
  return {
    dashboards: {
      description:
        'Every tool except describe and list_dashboards reads one dashboard. Call list_dashboards to see the dashboards this connection can read, then pass the id of the one to read as dashboardId. dashboardId may be left out when the connection can read only one dashboard.',
    },
    ...schema,
    tools: [
      LIST_DASHBOARDS_TOOL,
      ...schema.tools.map((tool) => ({ ...tool, inputs: [...tool.inputs, DASHBOARD_ID_INPUT] })),
    ],
  };
}

function describeDashboardSchema(available: ToolAvailability): Omit<SchemaDescription, 'dashboards'> {
  return {
    metrics: METRICS.map(({ key, scope, unit, description }) => ({ key, scope, unit, description })),
    dimensions: [
      ...DIMENSIONS.map(({ key, scope, description }) => ({ key, scope, description })),
      ...PROPERTY_DIMENSIONS.map(({ prefix, description }) => ({
        key: `${prefix}<key>`,
        scope: 'event' as const,
        description,
      })),
    ],
    scopes: {
      description:
        'Each metric and dimension belongs to each event, to the whole session, or reads the same on both. query answers each metric from the table that holds it and merges the rows on the date and the dimensions.',
      event:
        'A value of each event: the event counts, page, hostname, event_name, outbound_link and the properties.',
      session:
        'One value per session: bounce_rate, avg_session_duration and pages_per_session, entry_page and exit_page, and what brought the session: channel, the referrer and the utm_* fields.',
      either: 'The same on both: visitors, sessions, and the device and geography dimensions.',
    },
    combining: [
      'Event and session metrics can be asked for together, also in a time series or a breakdown.',
      'A breakdown needs every metric to hold its dimensions: pageviews by entry_page, custom_events by utm_source and bounce_rate by page are refused with an error that names both fields. To break sessions down by the page they started on, use entry_page.',
      `An event dimension and a session dimension can't be combined in one breakdown. A query takes at most ${QUERY_MAX_DIMENSIONS} dimensions.`,
      'Any filter works with any metric. A session filter (channel, referrer, utm_*, entry_page, exit_page) on event metrics keeps the events of the matching sessions. An event filter (page, hostname, event_name, outbound_link, event_property.<key>) on session metrics keeps a session when any of its events in the range matches, and is_not drops the whole session. global_property.<key> keeps a session when any of its events carried the property.',
      'avg_scroll_depth and avg_time_on_page are measured per page: add page to dimensions or filters.',
      'visitors and sessions count the sessions that started in the range, and session metrics cover the whole session, also after the range end.',
    ],
    filters: {
      description: `Each filter is { dimension, operator, values }, and every filter must match. ${QUERY_FILTER_FIELD_DESCRIPTIONS.operator} values is always an array of non-empty strings, even for one value.`,
      operators: QUERY_FILTER_OPERATORS,
      example: { dimension: 'device_type', operator: 'is', values: ['mobile'] },
    },
    nullValues:
      'A dimension is null where it isn\'t set: untagged sessions in a utm_* breakdown, an unknown country, sessions without a pageview by entry_page, and so on. A breakdown has a row for it, so the rows cover everything in the totals. To leave that row out, or to limit totals to tagged traffic, filter with { dimension: "utm_source", operator: "is", values: ["*"] }: "*" alone matches any value that is set, and is_not "*" keeps only that row. event_name, outbound_link and event_property.<key> have no null row, because it would hold every other event, so breakdowns by them can add up to less than the totals. A rate or an average is null when there was nothing to measure; counts are 0. null sorts last, with asc and with desc.',
    timeSeries:
      'With a granularity, rows are bucketed in the requested timezone, in the size you asked for: event counts by when the event happened, sessions and session metrics by when the session started, and each visitor only in the bucket of their first session, so the buckets add up to the total. Without dimensions, dates without data are filled: counts read 0, and rates and averages null. With dimensions, a missing date means nothing happened. Rows stop at the current bucket, so today, mtd, ytd and custom ranges that end today or later get no rows for time that hasn\'t happened. A day row\'s date is the local date ("2026-12-11"), a week row\'s its Monday ("2026-12-07"), a month row\'s its 1st ("2026-12-01") and a year row\'s Jan 1 ("2026-01-01"); an hour or minute row\'s date is its local start time with the UTC offset ("2026-10-25T02:00:00+01:00"), so the hour a DST change repeats comes as two rows. The first and last week, month or year can be partial: they hold only the days of the range, which meta.range names.',
    deprecatedNames: {
      description:
        'query and query_sessions still take the names they took before, and each result row keeps the name you sent. They are deprecated and will be removed, so use the current names.',
      metrics: DEPRECATED_METRICS,
      dimensions: DEPRECATED_DIMENSIONS,
      propertyPrefixes: DEPRECATED_PROPERTY_PREFIXES,
      operators: DEPRECATED_OPERATORS,
      timeRanges: DEPRECATED_TIME_RANGES,
      filterFields: { column: 'dimension' },
      removed: REMOVED_NAMES,
      changedMeaning: {
        '1y': '1y ran through today. It now means 365d, which ends at the start of today.',
        pageviews:
          'query_sessions counted every pageview of the sessions, also after the range end. pageviews now counts the pageviews in the range; pages_per_session keeps the per-session count.',
        channel:
          'query broke pageviews and other event counts down by the referrer of each event. channel, referrer_domain and the utm_* fields now always describe what brought the session, so they are session dimensions.',
      },
    },
    dashboardFilters: {
      description:
        'user_journeys, funnel_preview steps and list_errors take filters in the dashboard form { column, operator, values }, with these columns and operators.',
      columns: FILTER_COLUMNS.map((key) => ({ key, description: getFilterColumnDescription(key) })),
      operators: FILTER_OPERATORS,
      example: { column: 'device_type', operator: '=', values: ['mobile'] },
    },
    globalProperties: {
      description:
        'Global properties are key-value metadata attached to every analytics event sent from a page. In query, use global_property.<key> as a dimension or a filter, e.g. { dimension: "global_property.plan", operator: "is", values: ["pro"] }; in dashboardFilters the column is gp.<key>. Call the list_global_properties tool to list the available keys, then call it again with a "key" argument to see example values for a specific property.',
    },
    customEventProperties: {
      description:
        'Custom event properties are the per-event payload of a specific tracked event. In query, use event_property.<key> as a dimension or a filter, and filter event_name to target one event, e.g. { dimension: "event_name", operator: "is", values: ["purchase"] } plus { dimension: "event_property.currency", operator: "is", values: ["USD"] }. In dashboardFilters the columns are custom_event_name and cep.<key>, and both must match the same event. There is no discovery tool for these keys yet, so use keys known from the site\'s tracking setup.',
    },
    timeRanges: QUERY_PRESETS.map(({ key, description }) => ({ key, description })),
    dashboardTimeRanges: {
      description:
        "The time ranges of every tool besides query and query_sessions, which take the dashboard's own presets: realtime is the last 30 minutes, and 1y the year through today.",
      values: TIME_RANGE_VALUES.filter((t) => t !== 'custom'),
    },
    customDateRange: {
      description: `Set timeRange to "custom" and provide startDate and endDate (YYYY-MM-DD, both included) for any other range. In query and query_sessions a custom range can be up to 5 years (${QUERY_MAX_CUSTOM_DAYS.toLocaleString('en-US')} days), and startDate and endDate with any other timeRange are an error. The other tools read at most 366 days of a custom range, and ignore startDate and endDate with any other timeRange.`,
      example: { timeRange: 'custom', startDate: '2026-01-01', endDate: '2026-01-31' },
    },
    granularities: QUERY_GRANULARITIES,
    granularityRules: `${MCP_QUERY_FIELD_DESCRIPTIONS.granularity} A size the range doesn't take returns an error that names the sizes that fit. Pick the coarsest size that answers the question: 365d by day is 365 rows, by week 53.`,
    orderBy: { description: MCP_QUERY_FIELD_DESCRIPTIONS.orderBy },
    order: { description: MCP_QUERY_FIELD_DESCRIPTIONS.order, validValues: ['asc', 'desc'] },
    timezone: {
      format: 'IANA time zone identifier',
      examples: ['UTC', 'Europe/Berlin', 'America/New_York', 'Asia/Tokyo'],
      unknown: 'An unknown time zone is rejected with an input validation error and returns no data.',
    },
    tools: [
      {
        name: 'query',
        description:
          'Query analytics with any of the metrics and dimensions above. See scopes and combining for which fields combine.',
        inputs: QUERY_INPUTS,
      },
      {
        name: 'query_sessions',
        description:
          'The same tool as query, with the same inputs and results, kept for clients that call it by this name.',
        inputs: QUERY_INPUTS,
      },
      {
        name: 'user_journeys',
        description:
          'Analyze user navigation paths. Returns Sankey diagram data (nodes + links) showing page-to-page transitions.',
        inputs: [
          {
            name: 'timeRange',
            type: 'string',
            required: true,
            description:
              'Time range preset. Valid values are listed in the dashboardTimeRanges field of this schema.',
          },
          TIMEZONE_INPUT,
          {
            name: 'filters',
            type: 'array',
            required: false,
            description: 'Filters to apply (see dashboardFilters above).',
          },
          {
            name: 'maxSteps',
            type: 'number',
            required: false,
            description: 'Maximum journey depth (2-10). Defaults to 3.',
          },
          {
            name: 'limit',
            type: 'number',
            required: false,
            description: 'Max number of top paths to return (1-500). Defaults to 50.',
          },
        ],
      },
      {
        name: 'funnel_preview',
        description:
          'Run ad-hoc funnel analysis. Define ordered steps (filter conditions) to see visitor dropoff.',
        inputs: [
          {
            name: 'timeRange',
            type: 'string',
            required: true,
            description:
              'Time range preset. Valid values are listed in the dashboardTimeRanges field of this schema.',
          },
          TIMEZONE_INPUT,
          {
            name: 'steps',
            type: 'array',
            required: true,
            description:
              'Ordered funnel steps (min 2). Each: { name, column, operator, values } using the columns and operators of dashboardFilters above.',
          },
          {
            name: 'isStrict',
            type: 'boolean',
            required: false,
            description:
              'If true, steps must occur sequentially without other pages in between. Defaults to false.',
          },
        ],
      },
      {
        name: 'list_funnels',
        description: 'List saved funnels for the dashboard with conversion data.',
        inputs: [
          {
            name: 'timeRange',
            type: 'string',
            required: true,
            description:
              'Time range preset. Valid values are listed in the dashboardTimeRanges field of this schema.',
          },
          TIMEZONE_INPUT,
        ],
      },
      {
        name: 'list_global_properties',
        description:
          "Discover the global properties recorded for the dashboard. Without a key, lists the property keys (each as a gp.<key> filter column); with a key, lists that property's example values.",
        inputs: [
          {
            name: 'timeRange',
            type: 'string',
            required: true,
            description:
              'Time range preset. Valid values are listed in the dashboardTimeRanges field of this schema.',
          },
          TIMEZONE_INPUT,
          {
            name: 'key',
            type: 'string',
            required: false,
            description:
              'A property key as returned by this tool, e.g. "gp.plan". If given, returns example values for that key instead of the key list.',
          },
        ],
      },
      {
        name: 'list_errors',
        description:
          'List client-side JavaScript errors grouped by type, sorted by occurrence count. Returns fingerprints, types, messages, counts, status, and timestamps.',
        inputs: [
          {
            name: 'timeRange',
            type: 'string',
            required: true,
            description:
              'Time range preset. Valid values are listed in the dashboardTimeRanges field of this schema.',
          },
          TIMEZONE_INPUT,
          {
            name: 'search',
            type: 'string',
            required: false,
            description:
              'Case-insensitive text search across error type and message. E.g. "TypeError" or "Cannot read properties".',
          },
          {
            name: 'fingerprint',
            type: 'string',
            required: false,
            description:
              'Look up a specific error by its fingerprint ID. Use a fingerprint from a previous list_errors call, or ask the user to retrieve it from the error details page in the Betterlytics dashboard.',
          },
          {
            name: 'filters',
            type: 'array',
            required: false,
            description:
              'Filters to narrow results, as { column, operator, values } (see dashboardFilters above).',
          },
          {
            name: 'limit',
            type: 'number',
            required: false,
            description: 'Max error groups to return (1-50). Defaults to 10.',
          },
        ],
      },
      {
        name: 'get_error',
        description:
          'Get detailed info about a specific error: stack trace, browser/OS/device context, and breadcrumbs (user actions leading up to the error). Use the fingerprint from list_errors, or ask the user to retrieve it from the error details page in the Betterlytics dashboard.',
        inputs: [
          {
            name: 'fingerprint',
            type: 'string',
            required: true,
            description:
              'The error fingerprint identifier. Use list_errors to find it, or ask the user to retrieve it from the error details page in the Betterlytics dashboard.',
          },
          {
            name: 'occurrenceOffset',
            type: 'number',
            required: false,
            description: 'Occurrence index. 0 = latest, 1 = second latest, etc. Defaults to 0.',
          },
          {
            name: 'includeBreadcrumbs',
            type: 'boolean',
            required: false,
            description:
              'Include breadcrumbs. The trail of user actions (page views, clicks, navigations) before the error. Defaults to true.',
          },
        ],
      },
      ...(available.uptimeMonitoring ? MONITORING_TOOLS : []),
      ...(available.publicStatusPages ? STATUS_PAGE_TOOLS : []),
    ],
  };
}

const QUERY_INPUTS: ToolInput[] = [
  {
    name: 'metrics',
    type: 'string[]',
    required: true,
    description: 'Metrics to query (see metrics above). At least one required.',
  },
  {
    name: 'dimensions',
    type: 'string[]',
    required: false,
    description: 'Dimensions to group by (see dimensions above).',
  },
  {
    name: 'timeRange',
    type: 'string',
    required: true,
    description: 'Time range preset. Valid values are listed in the timeRanges field of this schema.',
  },
  {
    name: 'startDate',
    type: 'string',
    required: false,
    description: 'YYYY-MM-DD. Required when timeRange is "custom", and an error with any other timeRange.',
  },
  {
    name: 'endDate',
    type: 'string',
    required: false,
    description:
      'YYYY-MM-DD, included. Required when timeRange is "custom", and an error with any other timeRange. A custom range can be at most 5 years (1,827 days).',
  },
  TIMEZONE_INPUT,
  {
    name: 'filters',
    type: 'array',
    required: false,
    description: 'Filters to apply as { dimension, operator, values } (see filters above).',
  },
  {
    name: 'granularity',
    type: 'string',
    required: false,
    description: `Bucket size of a time series: ${QUERY_GRANULARITIES.map((size) => `"${size}"`).join(', ')} (see granularityRules above). Omit for aggregate totals.`,
  },
  {
    name: 'orderBy',
    type: 'string',
    required: false,
    description: 'Field to sort by (see orderBy above). Defaults to the first metric.',
  },
  {
    name: 'order',
    type: 'string',
    required: false,
    description:
      '"asc" or "desc" (see order above). Defaults to "desc" without a granularity. A time series takes only "asc".',
  },
  {
    name: 'limit',
    type: 'number',
    required: false,
    description: 'Max rows to return (1-10000). Defaults to 100, or 1000 with a granularity.',
  },
  {
    name: 'offset',
    type: 'number',
    required: false,
    description:
      'Rows to skip, for the next page. Defaults to 0. The result has two text blocks: the rows, then {"meta": {...}} with the range, timezone, granularity, limit, offset and hasMore. When hasMore is true, ask again with offset increased by limit.',
  },
];

const MONITORING_TOOLS: ToolDescription[] = [
  {
    name: 'list_monitors',
    description:
      'List uptime monitors with their current operational state (up, down, degraded, preparing, paused), uptime percentage, response time summary, and SSL certificate status. Use timeRange "24h" for a current-state check.',
    inputs: [
      {
        name: 'timeRange',
        type: 'string',
        required: true,
        description:
          'Time range the uptime and response time summary covers. Valid values are listed in the dashboardTimeRanges field of this schema. 7d, 28d and 90d cover that many calendar days including today, as on the monitor detail page. Operational state is always current, regardless of this range.',
      },
      TIMEZONE_INPUT,
    ],
  },
  {
    name: 'list_monitor_incidents',
    description:
      'List detected downtime incidents (ongoing and resolved) for the uptime monitors, newest first, with severity, duration, and failure reason. SSL certificate incidents are excluded; see the ssl field of list_monitors for cert health.',
    inputs: [
      {
        name: 'timeRange',
        type: 'string',
        required: true,
        description:
          'Time range to search. Incidents overlapping the range are returned, including ones that started before it. Valid values are listed in the dashboardTimeRanges field of this schema. 7d, 28d and 90d cover that many calendar days including today, the same window list_monitors uses.',
      },
      TIMEZONE_INPUT,
      {
        name: 'monitorId',
        type: 'string',
        required: false,
        description: 'Only return incidents for this monitor. Use an id from list_monitors.',
      },
      {
        name: 'state',
        type: 'string',
        required: false,
        description: '"ongoing" (still down) or "resolved". Omit for both.',
      },
      {
        name: 'limit',
        type: 'number',
        required: false,
        description: 'Max incidents to return (1-100). Defaults to 20.',
      },
    ],
  },
];

const STATUS_PAGE_TOOLS: ToolDescription[] = [
  {
    name: 'list_status_pages',
    description:
      "The dashboard's public status pages as visitors currently see them: published state, public URL, derived overall status, attached monitors with their public names and uptime, and the incidents shown on the page with their update timelines. Takes no time range; it always reflects right now.",
    inputs: [
      {
        name: 'statusPageId',
        type: 'string',
        required: false,
        description: 'Only look at this status page. Use an id from list_status_pages. Omit for all of them.',
      },
    ],
  },
  {
    name: 'list_incident_suggestions',
    description:
      'Detected outages that no posted status page incident covers, grouped per status page. Use this to tell whether an ongoing outage is missing an incident. Each suggestion includes its detected incident id and the affected monitors. Sweeps every status page and every monitor attached to them, so an empty result means nothing is uncovered. Scope caveats: only the last 90 days are considered, a resolved outage stops being suggested 3 days after it recovered, outages starting within 10 minutes of each other are folded into one suggestion, and at most 20 suggestions are returned per page.',
    inputs: [
      {
        name: 'statusPageId',
        type: 'string',
        required: false,
        description: 'Only look at this status page. Use an id from list_status_pages. Omit for all of them.',
      },
    ],
  },
];
