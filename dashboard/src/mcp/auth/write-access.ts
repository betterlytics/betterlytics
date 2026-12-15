import { CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { DashboardRole } from '@prisma/client';
import { UserException } from '@/lib/exceptions';
import { isRoleAuthorized, ROLE_HIERARCHY, type RoleRequirement } from '@/lib/permissions';
import { MCP_WRITE_SCOPE_DEFINITIONS, MCP_WRITE_SCOPES, type McpWriteScope } from '@/mcp/auth/scopes';
import { resolveDashboard, type McpContext } from '@/mcp/context';
import type { WriteTarget } from '@/mcp/tools/write/types';

// The texts below are ASCII without quotes or backslashes, since a connection's also goes into a WWW-Authenticate
// header, and never contain "scope=" or "error=", which clients look for in that header.

function label(scope: McpWriteScope): string {
  return MCP_WRITE_SCOPE_DEFINITIONS[scope].label;
}

function joinWords(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

function roleName(role: DashboardRole): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

/** For a connection whose access token lacks the scopes: the agent can ask the user for them and retry. */
export function connectionMissingScopesMessage(scopes: readonly McpWriteScope[]): string {
  const labels = joinWords(scopes.map(label));
  const ids = scopes.join(', ');
  return scopes.length === 1
    ? `This connection doesn't have the ${labels} permission (${ids}). Approve it when your agent asks, or reconnect Betterlytics in your agent and tick ${labels}.`
    : `This connection doesn't have the ${labels} permissions (${ids}). Approve them when your agent asks, or reconnect Betterlytics in your agent and tick them.`;
}

/** For a personal token without the scope: tokens are never changed, only created again. */
export function tokenMissingScopeMessage(scope: McpWriteScope): string {
  return MCP_WRITE_SCOPE_DEFINITIONS[scope].tokens
    ? `This token doesn't have the ${label(scope)} permission (${scope}). Create a token with ${label(scope)} ticked under Account settings > MCP.`
    : `Tokens can't have the ${label(scope)} permission (${scope}). Connect Betterlytics in your agent instead and tick ${label(scope)}.`;
}

/** For a role that may not make the change, which no scope fixes: names the weakest role that may. */
export function roleRefusalMessage(
  domain: string,
  role: DashboardRole,
  scope: McpWriteScope,
  roles?: RoleRequirement,
): string {
  const action = label(scope).charAt(0).toLowerCase() + label(scope).slice(1);
  const needed = ROLE_HIERARCHY.findLast((candidate) => isRoleAuthorized(candidate, roles));
  const remedy = needed ? ` An owner or admin can make you an ${roleName(needed)}.` : '';
  return `Your role on ${domain} is ${roleName(role)}, which can't ${action}.${remedy}`;
}

/** Refuses a credential without the scope. Enough on its own for a tool that changes no one dashboard. */
export function requireScope(context: McpContext, scope: McpWriteScope): void {
  if (context.writeScopes.includes(scope)) return;
  throw new UserException(
    context.credentialKind === 'oauth' ? connectionMissingScopesMessage([scope]) : tokenMissingScopeMessage(scope),
  );
}

/**
 * The dashboard a write tool may change, checked in this order: the scope (for a connection the route has already
 * answered 403, so this is a backstop), the grant and AI access, then the user's current role on the dashboard.
 */
export function requireDashboardWrite(
  context: McpContext,
  dashboardId: string | undefined,
  scope: McpWriteScope,
  roles?: RoleRequirement,
): WriteTarget {
  requireScope(context, scope);
  const dashboard = resolveDashboard(context, dashboardId);
  if (!isRoleAuthorized(dashboard.role, roles)) {
    throw new UserException(roleRefusalMessage(dashboard.domain, dashboard.role, scope, roles));
  }
  return {
    userId: context.userId,
    dashboardId: dashboard.dashboardId,
    siteId: dashboard.siteId,
    domain: dashboard.domain,
    role: dashboard.role,
  };
}

/**
 * The scopes the request's write tool calls need and the credential lacks, every message of a batch included, in
 * registry order. A body that isn't JSON, and messages other than tool calls, need none: the transport answers them.
 */
export async function missingWriteScopes(
  context: McpContext,
  writeToolScopes: ReadonlyMap<string, McpWriteScope>,
  req: Request,
): Promise<McpWriteScope[]> {
  if (writeToolScopes.size === 0) return [];

  const body = await req
    .clone()
    .json()
    .catch(() => null);
  const messages: unknown[] = Array.isArray(body) ? body : [body];
  const missing = new Set<McpWriteScope>();
  for (const message of messages) {
    const call = CallToolRequestSchema.safeParse(message);
    const scope = call.success ? writeToolScopes.get(call.data.params.name) : undefined;
    if (scope && !context.writeScopes.includes(scope)) missing.add(scope);
  }
  return MCP_WRITE_SCOPES.filter((scope) => missing.has(scope));
}
