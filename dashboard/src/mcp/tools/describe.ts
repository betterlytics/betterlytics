import { METRICS, METRIC_KEYS } from '@/mcp/registry/metrics';
import { DIMENSIONS, DIMENSION_KEYS } from '@/mcp/registry/dimensions';
import { SESSION_METRICS } from '@/mcp/registry/sessionMetrics';
import { SESSION_DIMENSIONS } from '@/mcp/registry/sessionDimensions';
import { FILTER_COLUMNS, FILTER_OPERATORS } from '@/entities/analytics/filter.entities';
import { getFilterColumnDescription } from '@/mcp/registry/filterColumns';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';
import { MCP_GRANULARITIES } from '@/mcp/entities/mcp.entities';
import { DASHBOARD_ID_DESCRIPTION, WRITE_DASHBOARD_ID_DESCRIPTION } from '@/mcp/context';
import type { McpWriteScope } from '@/mcp/auth/scopes';
import type { WriteTool } from '@/mcp/tools/write/types';

export type ToolInput = { name: string; type: string; required: boolean; description: string };
// scope: the permission a write tool needs on top of reading
export type ToolDescription = { name: string; description: string; scope?: McpWriteScope; inputs: ToolInput[] };
export type ToolAvailability = { uptimeMonitoring: boolean; publicStatusPages: boolean };

export const TIMEZONE_INPUT: ToolInput = {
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

const WRITE_DASHBOARD_ID_INPUT: ToolInput = { ...DASHBOARD_ID_INPUT, description: WRITE_DASHBOARD_ID_DESCRIPTION };

const LIST_DASHBOARDS_TOOL: ToolDescription = {
  name: 'list_dashboards',
  description:
    "List the dashboards this connection can read, newest membership first, with each dashboard's id, domain and your role on it. Pass an id as dashboardId to the other tools.",
  inputs: [],
};

type SchemaDescription = {
  dashboards: { description: string };
  metrics: { key: string; description: string }[];
  dimensions: { key: string; description: string }[];
  filterColumns: { key: string; description: string; note?: string }[];
  globalProperties: { description: string };
  customEventProperties: { description: string };
  filterOperators: readonly string[];
  filterFormat: { description: string; example: { column: string; operator: string; values: string[] } };
  timeRanges: string[];
  customDateRange: { description: string; example: { timeRange: string; startDate: string; endDate: string } };
  granularities: readonly string[];
  orderBy: { validValues: string[]; description: string };
  order: { validValues: string[]; default: string };
  timezone: { format: string; examples: string[]; unknown: string };
  querySessions: QuerySessionsDescription;
  tools: ToolDescription[];
};

type QuerySessionsDescription = {
  description: string;
  metrics: { key: string; unit: string; description: string }[];
  dimensions: { key: string; description: string }[];
  filterColumns: { description: string; extraColumns: { key: string; description: string }[] };
  sessionDates: string;
  filterSemantics: { sessionColumns: string; eventColumns: string; globalProperties: string };
  emptyValues: string;
  timeSeries: string;
};

export function getSchemaDescription(
  available: ToolAvailability,
  writeTools: readonly Pick<WriteTool, 'name' | 'scope' | 'describe'>[] = [],
): SchemaDescription {
  const schema = describeDashboardSchema(available);
  return {
    dashboards: {
      description:
        'Every tool except describe and list_dashboards reads or changes one dashboard. Call list_dashboards to see the dashboards this connection can read, then pass the id of the one to use as dashboardId. dashboardId may be left out when the connection can read only one dashboard.',
    },
    ...schema,
    tools: [
      LIST_DASHBOARDS_TOOL,
      ...schema.tools.map((tool) => ({ ...tool, inputs: [...tool.inputs, DASHBOARD_ID_INPUT] })),
      ...writeTools.map((tool) => ({
        name: tool.name,
        description: tool.describe.description,
        scope: tool.scope,
        inputs: [...tool.describe.inputs, WRITE_DASHBOARD_ID_INPUT],
      })),
    ],
  };
}

function describeDashboardSchema(available: ToolAvailability): Omit<SchemaDescription, 'dashboards'> {
  return {
    metrics: METRICS.map((m) => ({ key: m.key, description: m.description })),
    dimensions: DIMENSIONS.map((d) => ({ key: d.key, description: d.description })),
    filterColumns: FILTER_COLUMNS.map((col) => {
      const isDimension = (DIMENSION_KEYS as readonly string[]).includes(col);
      return {
        key: col,
        description: getFilterColumnDescription(col),
        ...(isDimension ? {} : { note: 'filter only, not available as a dimension' }),
      };
    }),
    globalProperties: {
      description:
        'Global properties are key-value metadata attached to every analytics event sent from a page. Filter them with the gp.<key> form, e.g. { column: "gp.plan", operator: "=", values: ["pro"] }. These are filter-only (not metrics or dimensions). Call the list_global_properties tool to list the available keys, then call it again with a "key" argument to see example values for a specific property.',
    },
    customEventProperties: {
      description:
        'Custom event properties are the per-event payload of a specific tracked event. Filter them with the cep.<key> form, combined with a custom_event_name filter to target one event type - both must match the same event, e.g. { column: "custom_event_name", operator: "=", values: ["purchase"] } plus { column: "cep.currency", operator: "=", values: ["USD"] }. These are filter-only. There is no discovery tool for these keys yet, so use keys known from the site\'s tracking setup.',
    },
    filterOperators: FILTER_OPERATORS,
    filterFormat: {
      description:
        'Each filter is an object with column, operator, and values (always an array of strings, even for a single value).',
      example: { column: 'device_type', operator: '=', values: ['mobile'] },
    },
    timeRanges: TIME_RANGE_VALUES.filter((t) => t !== 'custom'),
    customDateRange: {
      description:
        'Set timeRange to "custom" and provide startDate and endDate (YYYY-MM-DD) for arbitrary date ranges.',
      example: { timeRange: 'custom', startDate: '2026-01-01', endDate: '2026-01-31' },
    },
    granularities: MCP_GRANULARITIES,
    orderBy: {
      validValues: ['date', ...METRIC_KEYS, ...DIMENSION_KEYS],
      description:
        'Sort results by this field. Defaults to first metric. Time-series queries (with granularity) are always sorted by date.',
    },
    order: {
      validValues: ['asc', 'desc'],
      default: 'desc',
    },
    timezone: {
      format: 'IANA time zone identifier',
      examples: ['UTC', 'Europe/Berlin', 'America/New_York', 'Asia/Tokyo'],
      unknown: 'An unknown time zone is rejected with an input validation error and returns no data.',
    },
    querySessions: QUERY_SESSIONS_DESCRIPTION,
    tools: [
      {
        name: 'query',
        description: 'Query analytics data with flexible metrics and dimensions.',
        inputs: [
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
            description: 'YYYY-MM-DD. Required when timeRange is "custom".',
          },
          {
            name: 'endDate',
            type: 'string',
            required: false,
            description: 'YYYY-MM-DD. Required when timeRange is "custom".',
          },
          TIMEZONE_INPUT,
          {
            name: 'filters',
            type: 'array',
            required: false,
            description: 'Filters to apply (see filterFormat above).',
          },
          {
            name: 'granularity',
            type: 'string',
            required: false,
            description: 'Time-series granularity: "hour" or "day". Omit for aggregate totals.',
          },
          {
            name: 'orderBy',
            type: 'string',
            required: false,
            description: 'Field to sort by (see orderBy above). Defaults to first metric.',
          },
          { name: 'order', type: 'string', required: false, description: '"asc" or "desc". Defaults to "desc".' },
          {
            name: 'limit',
            type: 'number',
            required: false,
            description: 'Max rows to return (1-10000). Defaults to 100.',
          },
        ],
      },
      QUERY_SESSIONS_TOOL,
      {
        name: 'user_journeys',
        description:
          'Analyze user navigation paths. Returns Sankey diagram data (nodes + links) showing page-to-page transitions.',
        inputs: [
          {
            name: 'timeRange',
            type: 'string',
            required: true,
            description: 'Time range preset. Valid values are listed in the timeRanges field of this schema.',
          },
          TIMEZONE_INPUT,
          {
            name: 'filters',
            type: 'array',
            required: false,
            description: 'Filters to apply (see filterColumns and filterOperators above).',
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
          'Run ad-hoc funnel analysis. Define ordered steps, each with filter conditions, to see visitor dropoff. create_funnel saves a funnel with the same steps.',
        inputs: [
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
            description: 'YYYY-MM-DD. Required when timeRange is "custom".',
          },
          {
            name: 'endDate',
            type: 'string',
            required: false,
            description: 'YYYY-MM-DD. Required when timeRange is "custom".',
          },
          TIMEZONE_INPUT,
          {
            name: 'steps',
            type: 'array',
            required: true,
            description:
              'Ordered funnel steps (min 2). Each: { name, filters: [{ column, operator, values }] } using filterColumns and filterOperators above. A step matches when all its filters match. Values cannot be empty.',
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
            description: 'Time range preset. Valid values are listed in the timeRanges field of this schema.',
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
            description: 'Time range preset. Valid values are listed in the timeRanges field of this schema.',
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
            description: 'Time range preset. Valid values are listed in the timeRanges field of this schema.',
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
            description: 'Filters to narrow results. Same format as the query tool: { column, operator, values }.',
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

const QUERY_SESSIONS_DESCRIPTION: QuerySessionsDescription = {
  description:
    'The query_sessions tool aggregates sessions instead of events. The top-level metrics, dimensions and orderBy fields belong to query; query_sessions uses the metrics and dimensions below. timeRanges, customDateRange, granularities, order, timezone, filterOperators and filterFormat work the same for both tools.',
  metrics: SESSION_METRICS.map((m) => ({ key: m.key, unit: m.unit, description: m.description })),
  dimensions: SESSION_DIMENSIONS.map((d) => ({ key: d.key, description: d.description })),
  filterColumns: {
    description:
      'Every column in the top-level filterColumns list works, including gp.<key> and cep.<key>, plus these two columns that only query_sessions accepts.',
    extraColumns: [
      { key: 'entry_page', description: "Landing page: URL path of the session's first pageview" },
      { key: 'exit_page', description: "URL path of the session's last pageview" },
    ],
  },
  sessionDates:
    'Sessions are picked by when they started: a session belongs to the range, and to a time-series bucket, by the time of its first event. A session that started before the range is left out even if it continues into it, and a session that started inside the range counts in full, including events after the range end.',
  filterSemantics: {
    sessionColumns:
      "Filters on device, browser, os, geography, referrer, utm_*, entry_page and exit_page match the session's own value. Referrer and UTM values come from the session's first event.",
    eventColumns:
      'Filters on url, event_type, custom_event_name, outbound_link_url and cep.<key> match the events of the session within the range: = keeps a session when any of its events matches, and != drops the whole session when any of its events matches. Metrics still cover the whole session, not only the matching events. A url filter keeps sessions that viewed the page at any point; to filter by where sessions started or ended, use entry_page or exit_page.',
    globalProperties: 'gp.<key> keeps a session when any of its events carried a matching global property.',
  },
  emptyValues:
    'Breakdowns leave out sessions with an empty value for a requested dimension: sessions without a landing page, untagged sessions in a utm_* breakdown, an unknown country, and so on. Totals without dimensions still count every session, so a breakdown can add up to less than the total. To limit totals to tagged traffic, filter with { column: "utm_source", operator: "=", values: ["*"] }: "*" alone matches any non-empty value, and != "*" keeps only sessions where the value is empty.',
  timeSeries:
    'With a granularity, rows are bucketed by session start in the requested timezone. Without dimensions, dates without sessions are filled with zeros; with dimensions, only dates where a value had sessions are returned, so a missing date means zero. visitors counts each visitor only in the bucket of their first session, so the buckets add up to the total visitors.',
};

const QUERY_SESSIONS_TOOL: ToolDescription = {
  name: 'query_sessions',
  description:
    'Query aggregate session analytics (bounce rate, visit duration, pages per session, landing and exit pages). See the querySessions field of this schema for metrics, dimensions and semantics.',
  inputs: [
    {
      name: 'metrics',
      type: 'string[]',
      required: true,
      description: 'Metrics to query (see querySessions.metrics). At least one required.',
    },
    {
      name: 'dimensions',
      type: 'string[]',
      required: false,
      description: 'Dimensions to group by (see querySessions.dimensions).',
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
      description: 'YYYY-MM-DD. Required when timeRange is "custom".',
    },
    {
      name: 'endDate',
      type: 'string',
      required: false,
      description: 'YYYY-MM-DD. Required when timeRange is "custom".',
    },
    TIMEZONE_INPUT,
    {
      name: 'filters',
      type: 'array',
      required: false,
      description: 'Filters to apply (see filterFormat and querySessions.filterColumns).',
    },
    {
      name: 'granularity',
      type: 'string',
      required: false,
      description: 'Time-series granularity: "hour" or "day". Omit for aggregate totals.',
    },
    {
      name: 'orderBy',
      type: 'string',
      required: false,
      description:
        'A requested metric or dimension to sort by. Defaults to first metric. Time-series queries are always sorted by date.',
    },
    { name: 'order', type: 'string', required: false, description: '"asc" or "desc". Defaults to "desc".' },
    {
      name: 'limit',
      type: 'number',
      required: false,
      description: 'Max rows to return (1-10000). Defaults to 100.',
    },
  ],
};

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
          'Time range the uptime and response time summary covers. Valid values are listed in the timeRanges field of this schema. 7d, 28d and 90d cover that many calendar days including today, as on the monitor detail page. Operational state is always current, regardless of this range.',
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
          'Time range to search. Incidents overlapping the range are returned, including ones that started before it. Valid values are listed in the timeRanges field of this schema. 7d, 28d and 90d cover that many calendar days including today, the same window list_monitors uses.',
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
