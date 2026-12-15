import { z } from 'zod';

/** Every MCP credential has it: reading the dashboards it was granted. */
export const MCP_READ_SCOPE = 'dashboards:read';
export const OFFLINE_ACCESS_SCOPE = 'offline_access';

/** One per kind of change, granted on top of the read scope at consent or token creation. */
export const MCP_WRITE_SCOPES = [
  'dashboards:create',
  'funnels:write',
  'annotations:write',
  'errors:write',
  'statuspage:write',
] as const;

export type McpWriteScope = (typeof MCP_WRITE_SCOPES)[number];

/** Write scopes as an action receives them from the consent page or the token dialog. */
export const McpWriteScopesSchema = z.array(z.enum(MCP_WRITE_SCOPES)).max(MCP_WRITE_SCOPES.length);

/** What a connection or token may do, as settings list it. */
export type McpScope = typeof MCP_READ_SCOPE | McpWriteScope;

/** Where a change shows up: on the dashboards an agent was given, or beyond them. */
export type McpWriteScopeGroup = 'inside' | 'outside';

type McpWriteScopeDefinition = {
  // English until the copy is translated
  label: string;
  description: string;
  // false: only OAuth connections can hold it
  tokens: boolean;
  group: McpWriteScopeGroup;
};

export const MCP_WRITE_SCOPE_DEFINITIONS: Record<McpWriteScope, McpWriteScopeDefinition> = {
  'dashboards:create': {
    label: 'Create dashboards',
    description: 'Add new dashboards to your account.',
    tokens: false,
    group: 'outside',
  },
  'funnels:write': {
    label: 'Create funnels',
    description: 'Save new funnels on the dashboards you pick.',
    tokens: true,
    group: 'inside',
  },
  'annotations:write': {
    label: 'Add annotations',
    description: 'Mark events on the charts of the dashboards you pick.',
    tokens: true,
    group: 'inside',
  },
  'errors:write': {
    label: 'Change error status',
    description: 'Resolve, ignore or reopen errors on the dashboards you pick.',
    tokens: true,
    group: 'inside',
  },
  'statuspage:write': {
    label: 'Post status page incidents',
    description: 'Post incidents and updates on the status pages of the dashboards you pick.',
    tokens: true,
    group: 'outside',
  },
};

// English until the copy is translated; each description names every scope in its group
export const MCP_WRITE_SCOPE_GROUPS: Record<McpWriteScopeGroup, { label: string; description: string }> = {
  inside: {
    label: 'Make changes inside dashboards',
    description: 'Funnels, annotations and error status.',
  },
  outside: {
    label: 'Make changes outside dashboards',
    description: 'New dashboards and public status page incidents.',
  },
};

export type McpWriteScopeEntry =
  { kind: 'scope'; scope: McpWriteScope } | { kind: 'group'; group: McpWriteScopeGroup; scopes: McpWriteScope[] };

/** The given write scopes as consent and the token dialog list them: a group of one is a plain row. */
export function groupWriteScopes(scopes: readonly McpWriteScope[]): McpWriteScopeEntry[] {
  const present = writeScopesIn(scopes);
  return (Object.keys(MCP_WRITE_SCOPE_GROUPS) as McpWriteScopeGroup[]).flatMap((group): McpWriteScopeEntry[] => {
    const members = present.filter((scope) => MCP_WRITE_SCOPE_DEFINITIONS[scope].group === group);
    if (members.length === 0) return [];
    if (members.length === 1) return [{ kind: 'scope', scope: members[0] }];
    return [{ kind: 'group', group, scopes: members }];
  });
}

export const TOKEN_WRITE_SCOPES: McpWriteScope[] = MCP_WRITE_SCOPES.filter(
  (scope) => MCP_WRITE_SCOPE_DEFINITIONS[scope].tokens,
);

export function isMcpWriteScope(value: string): value is McpWriteScope {
  return (MCP_WRITE_SCOPES as readonly string[]).includes(value);
}

/** The write scopes among the given ones, each once and in registry order. */
export function writeScopesIn(scopes: readonly string[]): McpWriteScope[] {
  return MCP_WRITE_SCOPES.filter((scope) => scopes.includes(scope));
}
