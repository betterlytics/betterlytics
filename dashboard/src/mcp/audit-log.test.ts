import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { McpAuditRecord } from '@/entities/dashboard/mcpAuditLog.entities';

const mocks = vi.hoisted(() => ({
  createMcpAuditLogEntries: vi.fn(),
  findMcpCredentialName: vi.fn(),
  findUserById: vi.fn(),
  findMcpConsentGrant: vi.fn(),
  findUserMemberships: vi.fn(),
}));

vi.mock('@/repositories/postgres/mcpAuditLog.repository', () => ({
  createMcpAuditLogEntries: mocks.createMcpAuditLogEntries,
  findMcpCredentialName: mocks.findMcpCredentialName,
}));
// The auth layer builds the contexts, so the credential ids are the ones real calls carry
vi.mock('next-intl/server', () => ({ getTranslations: vi.fn(async () => (key: string) => key) }));
vi.mock('@/repositories/postgres/user.repository', () => ({ findUserById: mocks.findUserById }));
vi.mock('@/repositories/postgres/mcpGrant.repository', () => ({
  findMcpConsentGrant: mocks.findMcpConsentGrant,
  touchMcpGrantLastUsed: vi.fn(async () => {}),
}));
vi.mock('@/repositories/postgres/mcpToken.repository', () => ({ updateMcpTokenLastUsed: vi.fn(async () => {}) }));
vi.mock('@/repositories/postgres/dashboard.repository', () => ({
  findUserMemberships: mocks.findUserMemberships,
}));

import { cappedJson, recordRejectedCall, recordScopeRefusals, recordToolCall } from '@/mcp/audit-log';
import { connectionMissingScopesMessage } from '@/mcp/auth/write-access';
import type { McpContext, McpDashboard } from '@/mcp/context';
import { mcpAuditLogFailuresTotal } from '@/mcp/metrics';
import { testMcpContext } from '@/mcp/test-utils/mcpContext';
import { resolveOAuthMcpContext, resolveTokenMcpContext } from '@/services/auth/mcpAccess.service';

const SHOP: McpDashboard = {
  dashboardId: 'dash-shop',
  siteId: 'site-shop',
  domain: 'shop.example.com',
  role: 'owner',
};
const BLOG: McpDashboard = {
  dashboardId: 'dash-blog',
  siteId: 'site-blog',
  domain: 'blog.example.com',
  role: 'viewer',
};

const CONTEXT = testMcpContext({ credentialId: 'mcp-token:token-1', dashboards: [SHOP, BLOG] });
const SUCCESS = { outcome: 'success' as const, result: { ok: true }, durationMs: 12 };

function recorded(): McpAuditRecord[] {
  return mocks.createMcpAuditLogEntries.mock.calls.flatMap(([records]) => records as McpAuditRecord[]);
}

async function failures(): Promise<number> {
  return (await mcpAuditLogFailuresTotal.get()).values[0]?.value ?? 0;
}

function toolCallRequest(messages: unknown) {
  return new Request('http://localhost/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(messages),
  });
}

const call = (name: string, args: Record<string, unknown>, id = 1) => ({
  jsonrpc: '2.0',
  id,
  method: 'tools/call',
  params: { name, arguments: args },
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createMcpAuditLogEntries.mockResolvedValue(undefined);
  mocks.findMcpCredentialName.mockResolvedValue('Laptop');
});

describe('recordToolCall', () => {
  it('keeps the user, the credential with its name, the dashboard, the tool and the outcome', async () => {
    const args = { dashboardId: 'dash-blog', timeRange: '7d' };
    await recordToolCall(
      { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-blog', args },
      SUCCESS,
    );

    expect(mocks.findMcpCredentialName).toHaveBeenCalledWith('token', 'token-1');
    expect(recorded()).toEqual([
      {
        userId: 'user-1',
        credentialKind: 'token',
        credentialId: 'mcp-token:token-1',
        credentialName: 'Laptop',
        dashboardId: 'dash-blog',
        domain: 'blog.example.com',
        tool: 'query',
        access: 'read',
        outcome: 'success',
        refusalReason: null,
        error: null,
        durationMs: 12,
        args,
        result: null,
      },
    ]);
  });

  it("keeps a write's result", async () => {
    await recordToolCall(
      { context: CONTEXT, tool: 'create_funnel', access: 'write', dashboardId: 'dash-shop', args: {} },
      { outcome: 'success', result: { id: 'funnel-1' }, durationMs: 30 },
    );

    expect(recorded()[0]).toMatchObject({ access: 'write', result: { id: 'funnel-1' } });
  });

  it('names the only dashboard when the call leaves dashboardId out', async () => {
    await recordToolCall(
      {
        context: { ...CONTEXT, dashboards: [SHOP] },
        tool: 'query',
        access: 'read',
        dashboardId: undefined,
        args: {},
      },
      SUCCESS,
    );

    expect(recorded()[0]).toMatchObject({ dashboardId: 'dash-shop', domain: 'shop.example.com' });
  });

  it('keeps the id asked for when the dashboard is not readable, and none for a tool on no dashboard', async () => {
    await recordToolCall(
      { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-other', args: {} },
      { outcome: 'error', error: 'Dashboard not found', durationMs: 1 },
    );
    await recordToolCall(
      { context: { ...CONTEXT, dashboards: [SHOP] }, tool: 'describe', access: 'read', dashboardId: null },
      SUCCESS,
    );

    expect(recorded()).toMatchObject([
      { dashboardId: 'dash-other', domain: null, outcome: 'error', error: 'Dashboard not found' },
      { tool: 'describe', dashboardId: null, domain: null, args: {} },
    ]);
  });

  it('keeps a refusal with its reason and message', async () => {
    await recordToolCall(
      { context: CONTEXT, tool: 'create_funnel', access: 'write', dashboardId: 'dash-blog', args: {} },
      { outcome: 'refused', reason: 'role', error: 'Your role on blog.example.com is Viewer.', durationMs: 2 },
    );

    expect(recorded()[0]).toMatchObject({
      outcome: 'refused',
      refusalReason: 'role',
      error: 'Your role on blog.example.com is Viewer.',
      result: null,
    });
  });

  it('cuts long arguments and errors', async () => {
    const name = 'x'.repeat(5_000);
    await recordToolCall(
      { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-shop', args: { name } },
      { outcome: 'error', error: 'e'.repeat(2_000), durationMs: 1 },
    );

    const [record] = recorded();
    expect(record!.args).toEqual({ truncated: true, json: JSON.stringify({ name }).slice(0, 4_000) });
    expect(record!.error!.length).toBeLessThanOrEqual(1_000);
  });

  it('keeps the end of a long error, where a database error names its cause', async () => {
    const cause = 'new row for relation "ErrorGroup" violates check constraint "status_check"';
    await recordToolCall(
      { context: CONTEXT, tool: 'update_error_status', access: 'write', dashboardId: 'dash-shop', args: {} },
      {
        outcome: 'error',
        error: `Invalid \`prisma.$transaction()\` invocation:\n${'code '.repeat(400)}\n${cause}`,
        durationMs: 1,
      },
    );

    const [record] = recorded();
    expect(record!.error).toMatch(/^Invalid `prisma\.\$transaction\(\)` invocation:/);
    expect(record!.error).toContain(' … ');
    expect(record!.error!.endsWith(cause)).toBe(true);
  });

  it('cuts the id asked for, which the agent may make any length', async () => {
    await recordToolCall(
      { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'd'.repeat(5_000), args: {} },
      { outcome: 'error', error: 'Dashboard not found', durationMs: 1 },
    );

    expect(recorded()[0]).toMatchObject({ dashboardId: 'd'.repeat(64), domain: null });
  });

  it('keeps an error Postgres could not store as text', async () => {
    await recordToolCall(
      { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-shop', args: {} },
      { outcome: 'error', error: 'Unknown filter value a\u0000b', durationMs: 1 },
    );

    expect(recorded()[0]!.error).toBe('Unknown filter value a�b');
  });

  it('never rejects when the write fails, and counts the failure', async () => {
    mocks.createMcpAuditLogEntries.mockRejectedValue(new Error('relation "McpAuditLog" does not exist'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = await failures();

    await expect(
      recordToolCall({ context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-shop' }, SUCCESS),
    ).resolves.toBeUndefined();
    expect(await failures()).toBe(before + 1);
  });

  it('looks up the name by the id inside the credential keys the auth layer builds', async () => {
    mocks.findUserById.mockResolvedValue({ id: 'user-1', deletedAt: null, disabledAt: null });
    mocks.findUserMemberships.mockResolvedValue([]);
    mocks.findMcpConsentGrant.mockResolvedValue({
      consentId: 'consent-7',
      createdAt: null,
      scopes: ['dashboards:read'],
      grant: { allDashboards: true, dashboardIds: [] },
    });
    const token = await resolveTokenMcpContext({
      id: 'token-7',
      createdBy: 'user-1',
      expiresAt: null,
      dashboardIds: [],
      scopes: [],
    });
    const connection = (await resolveOAuthMcpContext('user-1', 'client-1', 0, ['dashboards:read']))!;

    for (const context of [token, connection]) {
      await recordToolCall({ context, tool: 'describe', access: 'read', dashboardId: null }, SUCCESS);
    }

    expect(mocks.findMcpCredentialName.mock.calls).toEqual([
      ['token', 'token-7'],
      ['oauth', 'consent-7'],
    ]);
  });
});

describe('recordScopeRefusals', () => {
  const connection: McpContext = testMcpContext({
    credentialKind: 'oauth',
    credentialId: 'oauth-consent:consent-1',
    dashboards: [SHOP],
  });
  const toolScopes = new Map([
    ['create_funnel', 'funnels:write' as const],
    ['create_annotation', 'annotations:write' as const],
  ]);

  it("keeps each write call that lacks its scope as refused, with the route's message", async () => {
    const req = toolCallRequest([
      call('create_funnel', { name: 'Signup', dashboardId: 'dash-shop' }, 1),
      call('query', { timeRange: '7d' }, 2),
      call('create_annotation', { title: 'Launch' }, 3),
    ]);

    await recordScopeRefusals(connection, toolScopes, ['funnels:write'], req);

    expect(mocks.findMcpCredentialName).toHaveBeenCalledWith('oauth', 'consent-1');
    expect(recorded()).toEqual([
      expect.objectContaining({
        credentialKind: 'oauth',
        tool: 'create_funnel',
        access: 'write',
        outcome: 'refused',
        refusalReason: 'missing_scope',
        error: connectionMissingScopesMessage(['funnels:write']),
        durationMs: null,
        dashboardId: 'dash-shop',
        domain: 'shop.example.com',
        args: { name: 'Signup', dashboardId: 'dash-shop' },
        result: null,
      }),
    ]);
  });

  it('leaves the request body for the transport', async () => {
    const req = toolCallRequest(call('create_funnel', {}));

    await recordScopeRefusals(connection, toolScopes, ['funnels:write'], req);

    await expect(req.json()).resolves.toMatchObject({ method: 'tools/call' });
  });

  it('writes nothing for a body that is not JSON, and never rejects when the write fails', async () => {
    const notJson = new Request('http://localhost/api/mcp', { method: 'POST', body: 'not json' });
    await recordScopeRefusals(connection, toolScopes, ['funnels:write'], notJson);
    expect(mocks.createMcpAuditLogEntries).not.toHaveBeenCalled();

    mocks.createMcpAuditLogEntries.mockRejectedValue(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(
      recordScopeRefusals(connection, toolScopes, ['funnels:write'], toolCallRequest(call('create_funnel', {}))),
    ).resolves.toBeUndefined();
  });
});

describe('recordRejectedCall', () => {
  const DASHBOARD_TOOLS = new Set(['query', 'create_funnel']);
  const toolError = (text: string) => ({
    jsonrpc: '2.0' as const,
    id: 1,
    result: { content: [{ type: 'text', text }], isError: true },
  });

  it('keeps the call as an error with the answer the agent got, and the dashboard it asked for', async () => {
    const answer = toolError('MCP error -32602: Input validation error: Invalid arguments for tool query');

    await recordRejectedCall(
      CONTEXT,
      DASHBOARD_TOOLS,
      { tool: 'query', access: 'read', args: { dashboardId: 'dash-shop', metrics: 'nope' } },
      answer,
    );

    expect(recorded()).toEqual([
      expect.objectContaining({
        tool: 'query',
        access: 'read',
        outcome: 'error',
        refusalReason: null,
        error: 'MCP error -32602: Input validation error: Invalid arguments for tool query',
        durationMs: null,
        dashboardId: 'dash-shop',
        domain: 'shop.example.com',
        args: { dashboardId: 'dash-shop', metrics: 'nope' },
        result: null,
      }),
    ]);
  });

  it('keeps the only dashboard of the credential for a dashboard tool called without a dashboardId', async () => {
    await recordRejectedCall(
      { ...CONTEXT, dashboards: [SHOP] },
      DASHBOARD_TOOLS,
      { tool: 'create_funnel', access: 'write', args: { name: 5 } },
      toolError('MCP error -32602: Input validation error: Invalid arguments for tool create_funnel'),
    );

    expect(recorded()[0]).toMatchObject({ dashboardId: 'dash-shop', domain: 'shop.example.com' });
  });

  it('keeps no dashboard for an unknown tool or a tool that works on none', async () => {
    for (const tool of ['drop_tables', 'list_dashboards']) {
      await recordRejectedCall(
        { ...CONTEXT, dashboards: [SHOP] },
        DASHBOARD_TOOLS,
        { tool, access: 'read', args: {} },
        toolError(`Tool ${tool} not found`),
      );
    }

    expect(recorded()).toMatchObject([
      { tool: 'drop_tables', dashboardId: null, domain: null },
      { tool: 'list_dashboards', dashboardId: null, domain: null },
    ]);
  });

  it('cuts and cleans a tool name the agent made up', async () => {
    const name = `x\u0000${'y'.repeat(4_998)}`;

    await recordRejectedCall(
      CONTEXT,
      DASHBOARD_TOOLS,
      { tool: name, access: 'read', args: {} },
      toolError(`Tool ${name} not found`),
    );

    expect(recorded()[0]).toMatchObject({ tool: `x�${'y'.repeat(62)}` });
  });

  it("keeps a JSON-RPC error's message", async () => {
    const answer = { jsonrpc: '2.0' as const, id: 1, error: { code: -32602, message: 'Invalid params' } };

    await recordRejectedCall(CONTEXT, DASHBOARD_TOOLS, { tool: 'query', access: 'read', args: {} }, answer);

    expect(recorded()[0]).toMatchObject({ error: 'Invalid params' });
  });

  it('never rejects when the write fails, and counts the failure', async () => {
    mocks.createMcpAuditLogEntries.mockRejectedValue(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = await failures();

    await expect(
      recordRejectedCall(
        CONTEXT,
        DASHBOARD_TOOLS,
        { tool: 'drop_tables', access: 'read', args: {} },
        toolError('Tool not found'),
      ),
    ).resolves.toBeUndefined();
    expect(await failures()).toBe(before + 1);
  });
});

describe('cappedJson', () => {
  it('keeps short values whole and cuts long ones to the start of their JSON', () => {
    expect(cappedJson({ a: [1, 2] })).toEqual({ a: [1, 2] });
    expect(cappedJson(undefined)).toBeNull();
    expect(cappedJson('y'.repeat(4_100))).toEqual({ truncated: true, json: `"${'y'.repeat(3_999)}` });
  });

  it("replaces the characters Postgres can't store in JSON, in values and keys", () => {
    expect(cappedJson({ 'k\u0000ey': 'a\u0000b', lone: 'x\uD83D', pair: '\u{1F600}' })).toEqual({
      'k�ey': 'a�b',
      lone: 'x�',
      pair: '\u{1F600}',
    });
  });

  it('never ends a cut halfway through a character', () => {
    // the emoji's two halves sit at 3,999 and 4,000, so the cut keeps only the first
    expect(cappedJson(`${'y'.repeat(3_998)}\u{1F600}z`)).toEqual({
      truncated: true,
      json: `"${'y'.repeat(3_998)}�`,
    });
  });
});
