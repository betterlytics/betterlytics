import { z } from 'zod';
import type { DashboardRole } from '@prisma/client';
import { UserException } from '@/lib/exceptions';
import type { ClientTrust } from '@/mcp/auth/client-identity';
import type { McpWriteScope } from '@/mcp/auth/scopes';

export type McpDashboard = {
  dashboardId: string;
  siteId: string;
  domain: string;
  role: DashboardRole;
};

// A connection is an OAuth client the user approved; a token is a personal access token they created
export type McpCredentialKind = 'oauth' | 'token';

export type McpContext = {
  // The user the credential acts as: changes are made in their name, with their role on the dashboard.
  userId: string;
  credentialKind: McpCredentialKind;
  // Rate-limit key for calls that read no single dashboard when the credential covers several.
  credentialId: string;
  // the token's name, or the connection's client as settings names it
  credentialName: string;
  // null for a token
  clientTrust: ClientTrust | null;
  // What it may change on top of reading. A connection needs each on its access token, its current consent and its
  // grant, so unticking one on a reconnect stops older tokens too.
  writeScopes: McpWriteScope[];
  // Ordered like the dashboards page: newest membership first.
  dashboards: McpDashboard[];
  // Granted, but their owners or admins turned AI access off: named only so calls to them say why they fail.
  aiAccessDisabledDashboardIds: string[];
};

export const DASHBOARD_NOT_FOUND = 'Dashboard not found';
export const AI_ACCESS_DISABLED =
  "AI access to this dashboard is turned off by the dashboard's owners or admins, so no agent or token can read or change it. One of them can turn it back on under the dashboard's Settings > MCP.";
export const AI_ACCESS_DISABLED_ALL =
  "AI access is turned off by their owners or admins on every dashboard this connection can use. One of them can turn it back on under the dashboard's Settings > MCP.";
export const DASHBOARD_ID_REQUIRED =
  'This connection can use several dashboards, so pass dashboardId. Call list_dashboards to see their ids.';

export const DASHBOARD_ID_DESCRIPTION =
  'Id of the dashboard to read, as returned by list_dashboards (also the id in the dashboard URL). May be left out when the connection can use only one dashboard.';

export const DashboardIdInputSchema = z.string().optional().describe(DASHBOARD_ID_DESCRIPTION);

export const WRITE_DASHBOARD_ID_DESCRIPTION =
  'Id of the dashboard to change, as returned by list_dashboards (also the id in the dashboard URL). May be left out when the connection can use only one dashboard.';

export const WriteDashboardIdInputSchema = z.string().optional().describe(WRITE_DASHBOARD_ID_DESCRIPTION);

export function resolveDashboard(context: McpContext, dashboardId: string | undefined): McpDashboard {
  const disabled = context.aiAccessDisabledDashboardIds;
  if (dashboardId === undefined) {
    if (context.dashboards.length === 1) return context.dashboards[0]!;
    if (context.dashboards.length > 0) throw new UserException(DASHBOARD_ID_REQUIRED);
    if (disabled.length === 0) throw new UserException(DASHBOARD_NOT_FOUND);
    throw new UserException(disabled.length === 1 ? AI_ACCESS_DISABLED : AI_ACCESS_DISABLED_ALL);
  }

  const dashboard = context.dashboards.find((d) => d.dashboardId === dashboardId);
  if (dashboard) return dashboard;
  throw new UserException(disabled.includes(dashboardId) ? AI_ACCESS_DISABLED : DASHBOARD_NOT_FOUND);
}

export function listDashboards(context: McpContext) {
  return {
    dashboards: context.dashboards.map((d) => ({ id: d.dashboardId, domain: d.domain, role: d.role })),
  };
}
