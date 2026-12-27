import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import { getSchemaDescription, type ToolAvailability } from '@/mcp/tools/describe';
import { executeQuery } from '@/mcp/tools/query';
import { executeQuerySessions } from '@/mcp/tools/querySessions';
import { executeQueryRevenue } from '@/mcp/tools/queryRevenue';
import {
  McpQueryInputSchema,
  McpQueryRevenueInputSchema,
  McpQuerySessionsInputSchema,
} from '@/mcp/entities/mcp.entities';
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
import { mcpToolCallsTotal, mcpToolDurationSeconds } from '@/mcp/metrics';
import { isFeatureEnabled } from '@/lib/feature-flags';
import {
  DashboardIdInputSchema,
  listDashboards,
  resolveDashboard,
  type McpContext,
  type McpDashboard,
} from '@/mcp/context';

type ToolResult = {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
};

function errorMessage(error: unknown): string {
  if (error instanceof z.ZodError) return error.issues.map((issue) => issue.message).join('; ');
  return error instanceof Error ? error.message : 'Unknown error';
}

async function runTool(toolName: string, fn: () => Promise<unknown> | unknown): Promise<ToolResult> {
  const endTimer = mcpToolDurationSeconds.startTimer({ tool: toolName });
  try {
    const result = await fn();
    endTimer({ status: 'ok' });
    mcpToolCallsTotal.inc({ tool: toolName, status: 'ok' });
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  } catch (error) {
    endTimer({ status: 'error' });
    mcpToolCallsTotal.inc({ tool: toolName, status: 'error' });
    return { content: [{ type: 'text', text: `Error: ${errorMessage(error)}` }], isError: true };
  }
}

// Every tool only reads the caller's own Betterlytics data.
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
      'Run an ad-hoc funnel analysis. Define ordered steps (each a filter condition like url = "/pricing") to see how many visitors progress through each step. Use describe first to see available filter columns.',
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

const REVENUE_TOOLS: DashboardTool[] = [
  {
    name: 'query_revenue',
    title: 'Query revenue',
    description:
      'Query revenue from the connected payment providers: net and gross revenue, refunds, payments, new customers, average payment and revenue per visit, as totals or as an hourly or daily series, broken down by the visit that gets the credit (landing page, device, geography, referrer, UTM fields) or by billing type and provider. Every answer names the currency, says how many payments were matched to a visit, when payments were last imported, and which visit gets the credit. Payments without a visit stay in breakdowns as "(not matched)". Filters take the same columns as query_sessions and leave those payments out. Amounts are totals: single payments and customers are never returned. Use describe first: its queryRevenue section lists the metrics with units and the dimensions.',
    inputSchema: McpQueryRevenueInputSchema,
    execute: (params, d) => executeQueryRevenue(params, d.siteId, d.dashboardId, d.role),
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
    revenue: isFeatureEnabled('enableRevenue'),
    uptimeMonitoring: isFeatureEnabled('enableUptimeMonitoring'),
    publicStatusPages: isFeatureEnabled('enablePublicStatusPages'),
  };
}

function dashboardTools(available: ToolAvailability): DashboardTool[] {
  return [
    ...ANALYTICS_TOOLS,
    ...(available.revenue ? REVENUE_TOOLS : []),
    ...(available.uptimeMonitoring ? MONITORING_TOOLS : []),
    ...(available.publicStatusPages ? STATUS_PAGE_TOOLS : []),
  ];
}

export function dashboardToolNames(): ReadonlySet<string> {
  return new Set(dashboardTools(toolAvailability()).map((tool) => tool.name));
}

export function createMcpServer(context: McpContext): McpServer {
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
    () => runTool('describe', () => getSchemaDescription(available)),
  );

  server.registerTool(
    'list_dashboards',
    {
      title: 'List dashboards',
      description:
        "List the dashboards this connection can read, newest membership first, with each dashboard's id, domain and your role on it. Pass an id as dashboardId to any other tool to read that dashboard.",
      annotations: READ_ONLY,
    },
    () => runTool('list_dashboards', () => listDashboards(context)),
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
      ({ dashboardId, ...params }: { dashboardId?: string }) =>
        runTool(tool.name, () => tool.execute(params, resolveDashboard(context, dashboardId))),
    );
  }

  return server;
}
