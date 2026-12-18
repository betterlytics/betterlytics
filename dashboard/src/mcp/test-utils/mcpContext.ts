import type { McpContext } from '@/mcp/context';

/** A read-only personal token's context without dashboards; tests override what they need. */
export function testMcpContext(overrides: Partial<McpContext> = {}): McpContext {
  return {
    userId: 'user-1',
    credentialKind: 'token',
    credentialId: 'mcp-token:1',
    credentialName: 'Laptop',
    clientTrust: null,
    writeScopes: [],
    dashboards: [],
    aiAccessDisabledDashboardIds: [],
    ...overrides,
  };
}
