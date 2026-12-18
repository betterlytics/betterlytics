import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import { getSchemaDescription, type ToolAvailability } from '@/mcp/tools/describe';
import { executeQuery } from '@/mcp/tools/query';
import { executeQuerySessions } from '@/mcp/tools/querySessions';
import { McpQueryInputSchema, McpQuerySessionsInputSchema } from '@/mcp/entities/mcp.entities';
import { executeUserJourneys, McpUserJourneysInputSchema } from '@/mcp/tools/userJourneys';
import { executeFunnelPreview, McpFunnelPreviewInputSchema } from '@/mcp/tools/funnelPreview';
import { executeListFunnels, McpListFunnelsInputSchema } from '@/mcp/tools/listFunnels';
import { executeListGlobalProperties, McpListGlobalPropertiesInputSchema } from '@/mcp/tools/globalProperties';
import {
  executeListErrors,
  McpListErrorsInputSchema,
  executeGetError,
  McpGetErrorInputBaseSchema,
} from '@/mcp/tools/errors';
import {
  executeListMonitors,
  McpListMonitorsInputSchema,
  executeListMonitorIncidents,
  McpListMonitorIncidentsInputSchema,
} from '@/mcp/tools/monitoring';
import {
  executeListStatusPages,
  McpListStatusPagesInputBaseSchema,
  executeListIncidentSuggestions,
  McpListIncidentSuggestionsInputBaseSchema,
} from '@/mcp/tools/statusPages';
import { isFeatureEnabled } from '@/lib/feature-flags';
import type { McpWriteScope } from '@/mcp/auth/scopes';
import {
  DashboardIdInputSchema,
  listDashboards,
  resolveDashboard,
  type McpContext,
  type McpDashboard,
} from '@/mcp/context';
import { runTool, type RecordToolCall } from '@/mcp/run-tool';
import { WRITE_TOOLS } from '@/mcp/tools/write';
import { registerWriteTool } from '@/mcp/tools/write/register';

// The read tools only read the caller's own Betterlytics data. Each write tool declares its own annotations.
const READ_ONLY: ToolAnnotations = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };

type DashboardTool = {
  name: string;
  title: string;
  description: string;
  inputSchema: z.ZodObject;
  execute: (params: unknown, dashboard: McpDashboard) => Promise<unknown>;
};

const ANALYTICS_TOOLS: DashboardTool[] = [
  {
    name: 'query',
    title: 'Query analytics',
    description:
      'Query analytics data with flexible metrics and dimensions. Use describe first to see available options. For bounce rate, visit duration, pages per session, and landing or exit pages, use query_sessions.',
    inputSchema: McpQueryInputSchema,
    execute: (params, d) => executeQuery(params, d.siteId),
  },
  {
    name: 'query_sessions',
    title: 'Query sessions',
    description:
      'Query aggregate session analytics: sessions, visitors, pageviews, bounce rate, average visit duration, and pages per session, as totals or as an hourly or daily series, broken down by landing page (entry_page), exit page, device, geography, referrer, or UTM fields. Filters take the same columns as query plus entry_page and exit_page. Sessions are picked by when they started, and metrics always cover the whole session. A filter on url, event_type, custom_event_name, outbound_link_url, or cep.<key> keeps a session when any of its events in the range matches, and != drops the whole session. Breakdowns leave out sessions with an empty value for a requested dimension. Use describe first: its querySessions section lists the metrics with units and the dimensions.',
    inputSchema: McpQuerySessionsInputSchema,
    execute: (params, d) => executeQuerySessions(params, d.siteId),
  },
  {
    name: 'user_journeys',
    title: 'User journeys',
    description:
      'Analyze user navigation paths through the site. Returns Sankey diagram data showing page-to-page transitions with traffic volumes. Use describe first to see available filter options.',
    inputSchema: McpUserJourneysInputSchema,
    execute: (params, d) => executeUserJourneys(params, d.siteId),
  },
  {
    name: 'funnel_preview',
    title: 'Preview funnel',
    description:
      'Run an ad-hoc funnel analysis. Define ordered steps, each with a name and filters like url = "/pricing", to see how many visitors progress through each step. Use describe first to see available filter columns. create_funnel saves a funnel with the same steps.',
    inputSchema: McpFunnelPreviewInputSchema,
    execute: (params, d) => executeFunnelPreview(params, d.siteId),
  },
  {
    name: 'list_global_properties',
    title: 'List global properties',
    description:
      'List the global properties recorded for the dashboard. Without a "key" argument it returns the property keys, each as a column in the gp.<key> form you can use directly in a filter, e.g. { column: "gp.plan", operator: "=", values: ["pro"] }. Pass a "key" argument to see example values for that specific property. Use this to discover which global properties are filterable.',
    inputSchema: McpListGlobalPropertiesInputSchema,
    execute: (params, d) => executeListGlobalProperties(params, d.siteId),
  },
  {
    name: 'list_funnels',
    title: 'List funnels',
    description:
      'List all saved funnels for the dashboard and return their step-by-step conversion data for the given time range.',
    inputSchema: McpListFunnelsInputSchema,
    execute: (params, d) => executeListFunnels(params, d.siteId, d.dashboardId),
  },
  {
    name: 'list_errors',
    title: 'List errors',
    description:
      'List client-side JavaScript errors grouped by type. Returns error groups with occurrence counts, affected sessions, status, and first/last seen timestamps. Use this to identify the most impactful errors on the site.',
    inputSchema: McpListErrorsInputSchema,
    execute: (params, d) => executeListErrors(params, d.siteId, d.dashboardId),
  },
  {
    name: 'get_error',
    title: 'Get error details',
    description:
      'Get detailed information about a specific error, including the full stack trace, browser/OS/device context, and the session trail of events leading up to the error. Use the fingerprint from list_errors, or ask the user to retrieve it from the error details page in the Betterlytics dashboard.',
    inputSchema: McpGetErrorInputBaseSchema,
    execute: (params, d) => executeGetError(params, d.siteId, d.dashboardId),
  },
];

const MONITORING_TOOLS: DashboardTool[] = [
  {
    name: 'list_monitors',
    title: 'List monitors',
    description:
      'List the uptime monitors configured for the dashboard with their current operational state (up, down, degraded, preparing, paused), plus uptime percentage and response time summary over the given time range. Use timeRange "24h" to answer "is my site up right now".',
    inputSchema: McpListMonitorsInputSchema,
    execute: (params, d) => executeListMonitors(params, d.siteId, d.dashboardId),
  },
  {
    name: 'list_monitor_incidents',
    title: 'List monitor incidents',
    description:
      "List detected downtime incidents (ongoing and resolved) for the dashboard's uptime monitors, newest first, with severity, duration, and failure reason. Filterable by monitor and incident state. SSL certificate incidents are not included; cert health is reported per monitor by list_monitors.",
    inputSchema: McpListMonitorIncidentsInputSchema,
    execute: (params, d) => executeListMonitorIncidents(params, d.siteId, d.dashboardId),
  },
];

const STATUS_PAGE_TOOLS: DashboardTool[] = [
  {
    name: 'list_status_pages',
    title: 'List status pages',
    description:
      "List the dashboard's public status pages exactly as visitors currently see them: published state, public URL, derived overall status, each attached monitor with its public name, status and uptime, and the incidents shown on the page with their full update timelines.",
    inputSchema: McpListStatusPagesInputBaseSchema,
    execute: (params, d) => executeListStatusPages(params, d.dashboardId),
  },
  {
    name: 'list_incident_suggestions',
    title: 'List incident suggestions',
    description:
      'List detected outages that are NOT covered by any incident posted on the status page. Use this to find out whether an ongoing outage is missing an incident, or whether a recent one was never documented. Each suggestion carries the detected incident id and the affected monitors. Every status page and every monitor attached to them is swept, so an empty result means nothing is uncovered. Only the last 90 days count, and a resolved outage stops being suggested 3 days after it recovered.',
    inputSchema: McpListIncidentSuggestionsInputBaseSchema,
    execute: (params, d) => executeListIncidentSuggestions(params, d.dashboardId),
  },
];

function toolAvailability(): ToolAvailability {
  return {
    uptimeMonitoring: isFeatureEnabled('enableUptimeMonitoring'),
    publicStatusPages: isFeatureEnabled('enablePublicStatusPages'),
  };
}

function dashboardTools(available: ToolAvailability): DashboardTool[] {
  return [
    ...ANALYTICS_TOOLS,
    ...(available.uptimeMonitoring ? MONITORING_TOOLS : []),
    ...(available.publicStatusPages ? STATUS_PAGE_TOOLS : []),
  ];
}

export function dashboardToolNames(): ReadonlySet<string> {
  return new Set([...dashboardTools(toolAvailability()), ...WRITE_TOOLS].map((tool) => tool.name));
}

/** The scope each write tool needs, so the route can refuse a connection's call before the transport runs it. */
export function writeToolScopes(): ReadonlyMap<string, McpWriteScope> {
  return new Map(WRITE_TOOLS.map((tool) => [tool.name, tool.scope]));
}

export function toolAccess(): ReadonlyMap<string, 'read' | 'write'> {
  const reads = ['describe', 'list_dashboards', ...dashboardTools(toolAvailability()).map((tool) => tool.name)];
  return new Map([
    ...reads.map((name) => [name, 'read'] as const),
    ...WRITE_TOOLS.map((tool) => [tool.name, 'write'] as const),
  ]);
}

export function createMcpServer(context: McpContext, record?: RecordToolCall): McpServer {
  const server = new McpServer({
    name: 'betterlytics',
    version: '0.1.0',
  });

  const available = toolAvailability();

  server.registerTool(
    'describe',
    {
      title: 'Describe schema',
      description:
        'Returns available metrics, dimensions, filter columns, time ranges, and granularities. Call this first to understand what you can query.',
      annotations: READ_ONLY,
    },
    (extra) =>
      runTool(
        { context, tool: 'describe', access: 'read', dashboardId: null, requestId: extra.requestId },
        () => getSchemaDescription(available, WRITE_TOOLS),
        record,
      ),
  );

  server.registerTool(
    'list_dashboards',
    {
      title: 'List dashboards',
      description:
        "List the dashboards this connection can use, newest membership first, with each dashboard's id, domain and your role on it. Pass an id as dashboardId to any other tool to work on that dashboard.",
      annotations: READ_ONLY,
    },
    (extra) =>
      runTool(
        { context, tool: 'list_dashboards', access: 'read', dashboardId: null, requestId: extra.requestId },
        () => listDashboards(context),
        record,
      ),
  );

  for (const tool of dashboardTools(available)) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: { ...tool.inputSchema.shape, dashboardId: DashboardIdInputSchema },
        annotations: READ_ONLY,
      },
      (args: { dashboardId?: string }, extra) => {
        const { dashboardId, ...params } = args;
        return runTool(
          { context, tool: tool.name, access: 'read', dashboardId, args, requestId: extra.requestId },
          () => tool.execute(params, resolveDashboard(context, dashboardId)),
          record,
        );
      },
    );
  }

  for (const tool of WRITE_TOOLS) {
    registerWriteTool(server, context, tool, record);
  }

  return server;
}
