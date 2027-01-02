import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { isRoleAuthorized, ROLE_HIERARCHY } from '@/lib/permissions';
import {
  connectionMissingScopesMessage,
  roleRefusalMessage,
  tokenMissingScopeMessage,
} from '@/mcp/auth/write-access';
import type { McpContext, McpDashboard } from '@/mcp/context';
import { testMcpContext } from '@/mcp/test-utils/mcpContext';
import { WRITE_TOOLS } from '@/mcp/tools/write';
import { registerWriteTool } from '@/mcp/tools/write/register';
import type { WriteTool } from '@/mcp/tools/write/types';

const VIEWED: McpDashboard = {
  dashboardId: 'dash-viewed',
  siteId: 'site-viewed',
  domain: 'viewed.example.com',
  role: 'viewer',
};

async function connect(context: McpContext, tool: WriteTool) {
  const server = new McpServer({ name: 'test', version: '1.0.0' });
  registerWriteTool(server, context, tool);
  const client = new Client({ name: 'test', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return client;
}

function text(result: Awaited<ReturnType<Client['callTool']>>) {
  return (result.content as { type: string; text: string }[])[0]!.text;
}

/**
 * What every write tool has to pass, as its own test file's describe block. `args` are valid arguments for the tool,
 * without dashboardId. The tool's execute is stubbed, so nothing is written.
 */
export function writeToolContract(tool: WriteTool, args: Record<string, unknown>): void {
  describe(`${tool.name} as a write tool`, () => {
    // the weakest role the tool allows, so the boundary is what gets tested
    const EDITED: McpDashboard = {
      dashboardId: 'dash-edited',
      siteId: 'site-edited',
      domain: 'edited.example.com',
      role: ROLE_HIERARCHY.findLast((role) => isRoleAuthorized(role, tool.roles)) ?? 'owner',
    };
    const withScope = (overrides: Partial<McpContext> = {}) =>
      testMcpContext({ writeScopes: [tool.scope], dashboards: [EDITED, VIEWED], ...overrides });
    const call = (context: McpContext, dashboardId?: string) =>
      connect(context, tool).then((client) =>
        client.callTool({ name: tool.name, arguments: dashboardId ? { ...args, dashboardId } : args }),
      );

    let execute: MockInstance<WriteTool['execute']>;
    beforeEach(() => {
      execute = vi.spyOn(tool, 'execute').mockResolvedValue({ ok: true });
    });
    afterEach(() => {
      execute.mockRestore();
    });

    it('is registered with the other write tools', () => {
      expect(WRITE_TOOLS).toContain(tool);
    });

    it('is listed for a read-only credential, with an optional dashboardId and write annotations', async () => {
      const client = await connect(testMcpContext({ dashboards: [EDITED] }), tool);
      const listed = (await client.listTools()).tools.find((t) => t.name === tool.name)!;

      expect(listed.title?.trim()).toBeTruthy();
      expect(listed.inputSchema.properties).toHaveProperty('dashboardId');
      expect(listed.inputSchema.required ?? []).not.toContain('dashboardId');
      expect(listed.annotations).toMatchObject({ readOnlyHint: false, openWorldHint: false });
      expect(typeof listed.annotations?.destructiveHint).toBe('boolean');
      expect(typeof listed.annotations?.idempotentHint).toBe('boolean');
    });

    it('documents exactly its inputs in describe', () => {
      expect(tool.describe.inputs.map((input) => input.name).sort()).toEqual(
        Object.keys(tool.inputSchema.shape).sort(),
      );
    });

    it('refuses a token without its scope, saying how to get one', async () => {
      const result = await call(withScope({ writeScopes: [] }), EDITED.dashboardId);

      expect(result.isError).toBe(true);
      expect(text(result)).toBe(`Error: ${tokenMissingScopeMessage(tool.scope)}`);
      expect(execute).not.toHaveBeenCalled();
    });

    it('refuses a connection without its scope', async () => {
      const result = await call(withScope({ credentialKind: 'oauth', writeScopes: [] }), EDITED.dashboardId);

      expect(result.isError).toBe(true);
      expect(text(result)).toBe(`Error: ${connectionMissingScopesMessage([tool.scope])}`);
      expect(execute).not.toHaveBeenCalled();
    });

    it('refuses a viewer, whatever the credential may do', async () => {
      const result = await call(withScope(), VIEWED.dashboardId);

      expect(result.isError).toBe(true);
      expect(text(result)).toBe(`Error: ${roleRefusalMessage(VIEWED.domain, 'viewer', tool.scope, tool.roles)}`);
      expect(execute).not.toHaveBeenCalled();
    });

    it("runs on the named dashboard as the credential's user", async () => {
      const result = await call(withScope({ userId: 'user-42' }), EDITED.dashboardId);

      expect(result.isError, text(result)).toBeFalsy();
      expect(execute).toHaveBeenCalledWith(expect.not.objectContaining({ dashboardId: expect.anything() }), {
        userId: 'user-42',
        ...EDITED,
      });
    });

    it('runs on the only dashboard without a dashboardId, like the read tools', async () => {
      const result = await call(withScope({ dashboards: [EDITED] }));

      expect(result.isError, text(result)).toBeFalsy();
      expect(execute).toHaveBeenCalledWith(expect.anything(), { userId: 'user-1', ...EDITED });
    });
  });
}
