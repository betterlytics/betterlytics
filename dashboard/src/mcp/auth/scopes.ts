import { z } from 'zod';

export const MCP_READ_SCOPE = 'dashboards:read';
export const OFFLINE_ACCESS_SCOPE = 'offline_access';

export const MCP_WRITE_SCOPES = [
  'dashboards:create',
  'funnels:write',
  'annotations:write',
  'errors:write',
] as const;

export type McpWriteScope = (typeof MCP_WRITE_SCOPES)[number];

export const MCP_OAUTH_SCOPES = [MCP_READ_SCOPE, ...MCP_WRITE_SCOPES, OFFLINE_ACCESS_SCOPE];

export const McpWriteScopesSchema = z.array(z.enum(MCP_WRITE_SCOPES)).max(MCP_WRITE_SCOPES.length);

export type McpScope = typeof MCP_READ_SCOPE | McpWriteScope;

// The messages files describe each group by naming its scopes, so update them when a scope joins a group
export const MCP_WRITE_SCOPE_GROUPS = ['inside'] as const;

export type McpWriteScopeGroup = (typeof MCP_WRITE_SCOPE_GROUPS)[number];

type McpWriteScopeDefinition = {
  // the name tool errors give it, in English; the messages files label it the same way, under writeScopes
  label: string;
  // false: only OAuth connections can hold it
  tokens: boolean;
  // some tool needs it, so consent and the token dialog offer it
  offered: boolean;
  // without one, a plain row after the groups
  group?: McpWriteScopeGroup;
};

export const MCP_WRITE_SCOPE_DEFINITIONS: Record<McpWriteScope, McpWriteScopeDefinition> = {
  'dashboards:create': { label: 'Create dashboards', tokens: false, offered: false },
  'funnels:write': { label: 'Create funnels', tokens: true, offered: true, group: 'inside' },
  'annotations:write': { label: 'Add annotations', tokens: true, offered: true, group: 'inside' },
  'errors:write': { label: 'Change error status', tokens: true, offered: true, group: 'inside' },
};

export const OFFERED_WRITE_SCOPES: McpWriteScope[] = MCP_WRITE_SCOPES.filter(
  (scope) => MCP_WRITE_SCOPE_DEFINITIONS[scope].offered,
);

export type McpWriteScopeEntry =
  { kind: 'scope'; scope: McpWriteScope } | { kind: 'group'; group: McpWriteScopeGroup; scopes: McpWriteScope[] };

/** The given write scopes as consent and the token dialog list them: a group of one is a plain row. */
export function groupWriteScopes(scopes: readonly McpWriteScope[]): McpWriteScopeEntry[] {
  const present = writeScopesIn(scopes);
  const groups = MCP_WRITE_SCOPE_GROUPS.flatMap((group): McpWriteScopeEntry[] => {
    const members = present.filter((scope) => MCP_WRITE_SCOPE_DEFINITIONS[scope].group === group);
    if (members.length === 0) return [];
    if (members.length === 1) return [{ kind: 'scope', scope: members[0] }];
    return [{ kind: 'group', group, scopes: members }];
  });
  const ungrouped = present
    .filter((scope) => !MCP_WRITE_SCOPE_DEFINITIONS[scope].group)
    .map((scope): McpWriteScopeEntry => ({ kind: 'scope', scope }));
  return [...groups, ...ungrouped];
}

export const TOKEN_WRITE_SCOPES: McpWriteScope[] = MCP_WRITE_SCOPES.filter(
  (scope) => MCP_WRITE_SCOPE_DEFINITIONS[scope].tokens,
);

export function isMcpWriteScope(value: string): value is McpWriteScope {
  return (MCP_WRITE_SCOPES as readonly string[]).includes(value);
}

export function writeScopesIn(scopes: readonly string[]): McpWriteScope[] {
  return MCP_WRITE_SCOPES.filter((scope) => scopes.includes(scope));
}
