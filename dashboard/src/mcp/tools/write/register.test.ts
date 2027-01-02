import { describe, it, expect, vi, beforeEach } from 'vitest';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { McpContext, McpDashboard } from '@/mcp/context';
import type { RecordToolCall } from '@/mcp/run-tool';
import { testMcpContext } from '@/mcp/test-utils/mcpContext';
import { registerWriteTool } from '@/mcp/tools/write/register';
import { CREATE_ONLY, type WriteTool } from '@/mcp/tools/write/types';

const EDITED: McpDashboard = {
  dashboardId: 'dash-edit',
  siteId: 'site-edit',
  domain: 'edit.example.com',
  role: 'editor',
};
const VIEWED: McpDashboard = {
  dashboardId: 'dash-view',
  siteId: 'site-view',
  domain: 'view.example.com',
  role: 'viewer',
};

const execute = vi.fn<WriteTool['execute']>();
const TOOL: WriteTool = {
  name: 'test_write',
  title: 'Test write',
  description: 'Creates a test record.',
  inputSchema: z.object({ name: z.string() }),
  scope: 'funnels:write',
  annotations: CREATE_ONLY,
  describe: { description: 'Creates a test record.', inputs: [] },
  execute,
};

const record = vi.fn<RecordToolCall>(async () => {});

async function call(context: McpContext, args: Record<string, unknown>) {
  const server = new McpServer({ name: 'test', version: '1.0.0' });
  registerWriteTool(server, context, TOOL, record);
  const client = new Client({ name: 'test', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  const result = await client.callTool({ name: TOOL.name, arguments: args });
  return (result.content as { text: string }[])[0]!.text;
}

const withScope = (overrides: Partial<McpContext> = {}) =>
  testMcpContext({ writeScopes: ['funnels:write'], dashboards: [EDITED, VIEWED], ...overrides });

beforeEach(() => {
  vi.clearAllMocks();
  execute.mockResolvedValue({ id: 'record-1' });
});

describe('registerWriteTool with the audit log', () => {
  it('records a write that ran, with the arguments as sent and its result', async () => {
    await call(withScope(), { name: 'Signup', dashboardId: 'dash-edit' });

    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        tool: 'test_write',
        access: 'write',
        dashboardId: 'dash-edit',
        args: { name: 'Signup', dashboardId: 'dash-edit' },
      }),
      expect.objectContaining({ outcome: 'success', result: { id: 'record-1' } }),
    );
  });

  it.each([
    ['token', testMcpContext({ dashboards: [EDITED] })],
    ['connection', testMcpContext({ credentialKind: 'oauth', dashboards: [EDITED] })],
  ])('records a %s without the scope as refused for it, with the guard message', async (_kind, context) => {
    const text = await call(context, { name: 'Signup' });

    expect(record).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ outcome: 'refused', reason: 'missing_scope', error: text.replace('Error: ', '') }),
    );
    expect(text).toContain('(funnels:write)');
    expect(execute).not.toHaveBeenCalled();
  });

  it('records a viewer as refused for the role', async () => {
    const text = await call(withScope(), { name: 'Signup', dashboardId: 'dash-view' });

    expect(text).toBe(
      "Error: Your role on view.example.com is Viewer, which can't create funnels. An owner or admin can make you an Editor.",
    );
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ dashboardId: 'dash-view' }),
      expect.objectContaining({ outcome: 'refused', reason: 'role' }),
    );
  });

  it('records a dashboard it cannot use, and a failing write, as errors', async () => {
    await call(withScope(), { name: 'Signup', dashboardId: 'dash-other' });
    execute.mockRejectedValue(new Error('A funnel with this name exists'));
    await call(withScope(), { name: 'Signup', dashboardId: 'dash-edit' });

    expect(record.mock.calls.map(([, outcome]) => outcome)).toEqual([
      expect.objectContaining({ outcome: 'error', error: 'Dashboard not found' }),
      expect.objectContaining({ outcome: 'error', error: 'A funnel with this name exists' }),
    ]);
  });
});
