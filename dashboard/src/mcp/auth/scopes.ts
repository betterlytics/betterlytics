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

type McpWriteScopeDefinition = {
  // English until the copy is translated
  label: string;
  description: string;
  // false: only OAuth connections can hold it
  tokens: boolean;
};

export const MCP_WRITE_SCOPE_DEFINITIONS: Record<McpWriteScope, McpWriteScopeDefinition> = {
  'dashboards:create': {
    label: 'Create dashboards',
    description: 'Add new dashboards to your account.',
    tokens: false,
  },
  'funnels:write': {
    label: 'Create funnels',
    description: 'Save new funnels on the dashboards you pick.',
    tokens: true,
  },
  'annotations:write': {
    label: 'Add annotations',
    description: 'Mark events on the charts of the dashboards you pick.',
    tokens: true,
  },
  'errors:write': {
    label: 'Change error status',
    description: 'Resolve, ignore or reopen errors on the dashboards you pick.',
    tokens: true,
  },
  'statuspage:write': {
    label: 'Post status page incidents',
    description: 'Post incidents and updates on the status pages of the dashboards you pick.',
    tokens: true,
  },
};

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
