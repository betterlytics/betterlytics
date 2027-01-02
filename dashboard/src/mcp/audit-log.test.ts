import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { McpAuditRecord } from '@/entities/dashboard/mcpAuditLog.entities';

const mocks = vi.hoisted(() => {
  const afterAnswer: (() => Promise<void>)[] = [];
  return {
    afterAnswer,
    after: vi.fn((task: () => Promise<void>) => {
      afterAnswer.push(task);
    }),
    createMcpAuditLogEntries: vi.fn(),
    findUserById: vi.fn(),
    findMcpConsentGrant: vi.fn(),
    findUserMemberships: vi.fn(),
  };
});

vi.mock('next/server', () => ({ after: mocks.after }));
vi.mock('@/repositories/postgres/mcpAuditLog.repository', () => ({
  createMcpAuditLogEntries: mocks.createMcpAuditLogEntries,
}));
// The auth layer builds the contexts, so the credential's name and trust are the ones real calls carry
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

import {
  cappedJson,
  recordRejectedCall,
  recordScopeRefusals,
  recordToolCall,
  type McpRequestInfo,
} from '@/mcp/audit-log';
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
const REQUEST: McpRequestInfo = { userAgent: 'claude-code/2.1.0', traceId: '0af7651916cd43dd8448eb211c80319c' };
const SUCCESS = { outcome: 'success' as const, result: { ok: true }, durationMs: 12 };

async function answerSent(): Promise<void> {
  for (const task of mocks.afterAnswer.splice(0)) await task();
}

function recorded(): McpAuditRecord[] {
  return mocks.createMcpAuditLogEntries.mock.calls.flatMap(([records]) => records as McpAuditRecord[]);
}

async function failures(): Promise<number> {
  return (await mcpAuditLogFailuresTotal.get()).values[0]?.value ?? 0;
}

const call = (name: string, args: Record<string, unknown>, id = 1) => ({
  jsonrpc: '2.0',
  id,
  method: 'tools/call',
  params: { name, arguments: args },
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.afterAnswer.length = 0;
  mocks.createMcpAuditLogEntries.mockResolvedValue(undefined);
});

describe('recordToolCall', () => {
  it('keeps the user, the credential, the dashboard, the tool, the outcome and the request', async () => {
    const args = { dashboardId: 'dash-blog', timeRange: '7d' };
    recordToolCall(
      { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-blog', args },
      SUCCESS,
      REQUEST,
    );
    await answerSent();

    expect(recorded()).toEqual([
      {
        userId: 'user-1',
        credentialKind: 'token',
        credentialId: 'mcp-token:token-1',
        credentialName: 'Laptop',
        clientTrust: null,
        dashboardId: 'dash-blog',
        domain: 'blog.example.com',
        tool: 'query',
        access: 'read',
        outcome: 'success',
        refusalReason: null,
        error: null,
        internalError: false,
        durationMs: 12,
        args,
        result: null,
        userAgent: 'claude-code/2.1.0',
        traceId: '0af7651916cd43dd8448eb211c80319c',
      },
    ]);
  });

  it('writes once the answer is sent', async () => {
    recordToolCall({ context: CONTEXT, tool: 'describe', access: 'read', dashboardId: null }, SUCCESS, REQUEST);

    expect(mocks.createMcpAuditLogEntries).not.toHaveBeenCalled();
    await answerSent();
    expect(mocks.createMcpAuditLogEntries).toHaveBeenCalledOnce();
  });

  it("keeps a write's result", async () => {
    recordToolCall(
      { context: CONTEXT, tool: 'create_funnel', access: 'write', dashboardId: 'dash-shop', args: {} },
      { outcome: 'success', result: { id: 'funnel-1' }, durationMs: 30 },
      REQUEST,
    );
    await answerSent();

    expect(recorded()[0]).toMatchObject({ access: 'write', result: { id: 'funnel-1' } });
  });

  it('names the only dashboard when the call leaves dashboardId out', async () => {
    recordToolCall(
      {
        context: { ...CONTEXT, dashboards: [SHOP] },
        tool: 'query',
        access: 'read',
        dashboardId: undefined,
        args: {},
      },
      SUCCESS,
      REQUEST,
    );
    await answerSent();

    expect(recorded()[0]).toMatchObject({ dashboardId: 'dash-shop', domain: 'shop.example.com' });
  });

  it('keeps the id asked for when the dashboard is not readable, and none for a tool on no dashboard', async () => {
    recordToolCall(
      { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-other', args: {} },
      { outcome: 'error', error: 'Dashboard not found', internal: false, durationMs: 1 },
      REQUEST,
    );
    recordToolCall(
      { context: { ...CONTEXT, dashboards: [SHOP] }, tool: 'describe', access: 'read', dashboardId: null },
      SUCCESS,
      REQUEST,
    );
    await answerSent();

    expect(recorded()).toMatchObject([
      { dashboardId: 'dash-other', domain: null, outcome: 'error', error: 'Dashboard not found' },
      { tool: 'describe', dashboardId: null, domain: null, args: {} },
    ]);
  });

  it('keeps a refusal with its reason and message', async () => {
    recordToolCall(
      { context: CONTEXT, tool: 'create_funnel', access: 'write', dashboardId: 'dash-blog', args: {} },
      { outcome: 'refused', reason: 'role', error: 'Your role on blog.example.com is Viewer.', durationMs: 2 },
      REQUEST,
    );
    await answerSent();

    expect(recorded()[0]).toMatchObject({
      outcome: 'refused',
      refusalReason: 'role',
      error: 'Your role on blog.example.com is Viewer.',
      internalError: false,
      result: null,
    });
  });

  it('marks an error the agent only got the generic message for', async () => {
    const query = { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-shop' } as const;
    recordToolCall(
      query,
      { outcome: 'error', error: 'ClickHouse timeout', internal: true, durationMs: 1 },
      REQUEST,
    );
    recordToolCall(query, { outcome: 'error', error: 'Unknown metric', internal: false, durationMs: 1 }, REQUEST);
    await answerSent();

    expect(recorded()).toMatchObject([
      { error: 'ClickHouse timeout', internalError: true },
      { error: 'Unknown metric', internalError: false },
    ]);
  });

  it('cuts long arguments and errors', async () => {
    const name = 'x'.repeat(5_000);
    recordToolCall(
      { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-shop', args: { name } },
      { outcome: 'error', error: 'e'.repeat(2_000), internal: true, durationMs: 1 },
      REQUEST,
    );
    await answerSent();

    const [record] = recorded();
    expect(record!.args).toEqual({ truncated: true, json: JSON.stringify({ name }).slice(0, 4_000) });
    expect(record!.error!.length).toBeLessThanOrEqual(1_000);
  });

  it('keeps the end of a long error, where a database error names its cause', async () => {
    const cause = 'new row for relation "ErrorGroup" violates check constraint "status_check"';
    recordToolCall(
      { context: CONTEXT, tool: 'update_error_status', access: 'write', dashboardId: 'dash-shop', args: {} },
      {
        outcome: 'error',
        error: `Invalid \`prisma.$transaction()\` invocation:\n${'code '.repeat(400)}\n${cause}`,
        internal: true,
        durationMs: 1,
      },
      REQUEST,
    );
    await answerSent();

    const [record] = recorded();
    expect(record!.error).toMatch(/^Invalid `prisma\.\$transaction\(\)` invocation:/);
    expect(record!.error).toContain(' … ');
    expect(record!.error!.endsWith(cause)).toBe(true);
  });

  it('cuts the id asked for, which the agent may make any length', async () => {
    recordToolCall(
      { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'd'.repeat(5_000), args: {} },
      { outcome: 'error', error: 'Dashboard not found', internal: false, durationMs: 1 },
      REQUEST,
    );
    await answerSent();

    expect(recorded()[0]).toMatchObject({ dashboardId: 'd'.repeat(64), domain: null });
  });

  it('keeps an error Postgres could not store as text', async () => {
    recordToolCall(
      { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-shop', args: {} },
      { outcome: 'error', error: 'Unknown filter value a\u0000b', internal: false, durationMs: 1 },
      REQUEST,
    );
    await answerSent();

    expect(recorded()[0]!.error).toBe('Unknown filter value a�b');
  });

  it('cuts a long user agent, and keeps none for a request without one', async () => {
    const describeCall = { context: CONTEXT, tool: 'describe', access: 'read', dashboardId: null } as const;
    recordToolCall(describeCall, SUCCESS, { userAgent: `agent/${'v'.repeat(300)}`, traceId: null });
    recordToolCall(describeCall, SUCCESS, { userAgent: null, traceId: null });
    await answerSent();

    expect(recorded()).toMatchObject([
      { userAgent: `agent/${'v'.repeat(250)}`, traceId: null },
      { userAgent: null, traceId: null },
    ]);
  });

  it('counts a failed write, which the call never sees', async () => {
    mocks.createMcpAuditLogEntries.mockRejectedValue(new Error('relation "McpAuditLog" does not exist'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = await failures();

    recordToolCall(
      { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-shop' },
      SUCCESS,
      REQUEST,
    );
    await expect(answerSent()).resolves.toBeUndefined();
    expect(await failures()).toBe(before + 1);
  });

  it('counts a call it could not keep for after the answer, and never throws', async () => {
    mocks.after.mockImplementationOnce(() => {
      throw new Error('`after` was called outside a request scope');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = await failures();

    expect(() =>
      recordToolCall(
        { context: CONTEXT, tool: 'query', access: 'read', dashboardId: 'dash-shop' },
        SUCCESS,
        REQUEST,
      ),
    ).not.toThrow();
    expect(await failures()).toBe(before + 1);
  });

  it('keeps the name and trust the auth layer gives the credential', async () => {
    mocks.findUserById.mockResolvedValue({ id: 'user-1', deletedAt: null, disabledAt: null });
    mocks.findUserMemberships.mockResolvedValue([]);
    const consent = (consentId: string, client: { clientId: string; name: string; discovered: boolean }) => ({
      consentId,
      client: { ...client, redirectUris: ['http://localhost:33418/callback'] },
      createdAt: null,
      scopes: ['dashboards:read'],
      grant: { allDashboards: true, dashboardIds: [], excludedDashboardIds: [], writeScopes: [] },
    });
    mocks.findMcpConsentGrant
      .mockResolvedValueOnce(
        consent('consent-7', {
          clientId: 'https://claude.ai/oauth/claude-code-client-metadata',
          name: 'Claude Code',
          discovered: true,
        }),
      )
      .mockResolvedValueOnce(consent('consent-8', { clientId: 'dcr-1', name: '✅ Claude', discovered: false }));
    const contexts = [
      await resolveTokenMcpContext({
        id: 'token-7',
        name: 'Laptop',
        createdBy: 'user-1',
        expiresAt: null,
        dashboardIds: [],
        scopes: [],
      }),
      (await resolveOAuthMcpContext('user-1', 'client-1', 0, ['dashboards:read']))!,
      (await resolveOAuthMcpContext('user-1', 'dcr-1', 0, ['dashboards:read']))!,
    ];

    for (const context of contexts) {
      recordToolCall({ context, tool: 'describe', access: 'read', dashboardId: null }, SUCCESS, REQUEST);
    }
    await answerSent();

    expect(recorded()).toMatchObject([
      { credentialId: 'mcp-token:token-7', credentialName: 'Laptop', clientTrust: null },
      { credentialId: 'oauth-consent:consent-7', credentialName: 'Claude Code', clientTrust: 'verified' },
      { credentialId: 'oauth-consent:consent-8', credentialName: 'Claude', clientTrust: 'selfRegistered' },
    ]);
  });
});

describe('recordScopeRefusals', () => {
  const connection: McpContext = testMcpContext({
    credentialKind: 'oauth',
    credentialId: 'oauth-consent:consent-1',
    credentialName: 'Claude Code',
    clientTrust: 'verified',
    dashboards: [SHOP],
  });
  const toolScopes = new Map([
    ['create_funnel', 'funnels:write' as const],
    ['create_annotation', 'annotations:write' as const],
  ]);

  it("keeps each write call that lacks its scope as refused, with the route's message", async () => {
    const messages = [
      call('create_funnel', { name: 'Signup', dashboardId: 'dash-shop' }, 1),
      call('query', { timeRange: '7d' }, 2),
      call('create_annotation', { title: 'Launch' }, 3),
    ];

    recordScopeRefusals(connection, toolScopes, ['funnels:write'], messages, REQUEST);
    await answerSent();

    expect(recorded()).toEqual([
      expect.objectContaining({
        credentialKind: 'oauth',
        credentialName: 'Claude Code',
        clientTrust: 'verified',
        tool: 'create_funnel',
        access: 'write',
        outcome: 'refused',
        refusalReason: 'missing_scope',
        error: connectionMissingScopesMessage(['funnels:write']),
        internalError: false,
        durationMs: null,
        dashboardId: 'dash-shop',
        domain: 'shop.example.com',
        args: { name: 'Signup', dashboardId: 'dash-shop' },
        result: null,
        userAgent: 'claude-code/2.1.0',
      }),
    ]);
  });

  it('writes nothing for messages that are not such calls, and counts a failed write', async () => {
    recordScopeRefusals(connection, toolScopes, ['funnels:write'], [null, call('query', {})], REQUEST);
    await answerSent();
    expect(mocks.createMcpAuditLogEntries).not.toHaveBeenCalled();

    mocks.createMcpAuditLogEntries.mockRejectedValue(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = await failures();
    recordScopeRefusals(connection, toolScopes, ['funnels:write'], [call('create_funnel', {})], REQUEST);
    await expect(answerSent()).resolves.toBeUndefined();
    expect(await failures()).toBe(before + 1);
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

    recordRejectedCall(
      CONTEXT,
      DASHBOARD_TOOLS,
      { tool: 'query', access: 'read', args: { dashboardId: 'dash-shop', metrics: 'nope' } },
      answer,
      REQUEST,
    );
    await answerSent();

    expect(recorded()).toEqual([
      expect.objectContaining({
        tool: 'query',
        access: 'read',
        outcome: 'error',
        refusalReason: null,
        error: 'MCP error -32602: Input validation error: Invalid arguments for tool query',
        internalError: false,
        durationMs: null,
        dashboardId: 'dash-shop',
        domain: 'shop.example.com',
        args: { dashboardId: 'dash-shop', metrics: 'nope' },
        result: null,
        traceId: '0af7651916cd43dd8448eb211c80319c',
      }),
    ]);
  });

  it('keeps the only dashboard of the credential for a dashboard tool called without a dashboardId', async () => {
    recordRejectedCall(
      { ...CONTEXT, dashboards: [SHOP] },
      DASHBOARD_TOOLS,
      { tool: 'create_funnel', access: 'write', args: { name: 5 } },
      toolError('MCP error -32602: Input validation error: Invalid arguments for tool create_funnel'),
      REQUEST,
    );
    await answerSent();

    expect(recorded()[0]).toMatchObject({ dashboardId: 'dash-shop', domain: 'shop.example.com' });
  });

  it('keeps no dashboard for an unknown tool or a tool that works on none', async () => {
    recordRejectedCall(
      { ...CONTEXT, dashboards: [SHOP] },
      DASHBOARD_TOOLS,
      { tool: 'drop_tables', access: 'unknown', args: {} },
      toolError('Tool drop_tables not found'),
      REQUEST,
    );
    recordRejectedCall(
      { ...CONTEXT, dashboards: [SHOP] },
      DASHBOARD_TOOLS,
      { tool: 'list_dashboards', access: 'read', args: {} },
      toolError('Tool list_dashboards not found'),
      REQUEST,
    );
    await answerSent();

    expect(recorded()).toMatchObject([
      { tool: 'drop_tables', access: 'unknown', dashboardId: null, domain: null },
      { tool: 'list_dashboards', access: 'read', dashboardId: null, domain: null },
    ]);
  });

  it('cuts and cleans a tool name the agent made up', async () => {
    const name = `x\u0000${'y'.repeat(4_998)}`;

    recordRejectedCall(
      CONTEXT,
      DASHBOARD_TOOLS,
      { tool: name, access: 'unknown', args: {} },
      toolError(`Tool ${name} not found`),
      REQUEST,
    );
    await answerSent();

    expect(recorded()[0]).toMatchObject({ tool: `x�${'y'.repeat(62)}` });
  });

  it("keeps a JSON-RPC error's message", async () => {
    const answer = { jsonrpc: '2.0' as const, id: 1, error: { code: -32602, message: 'Invalid params' } };

    recordRejectedCall(CONTEXT, DASHBOARD_TOOLS, { tool: 'query', access: 'read', args: {} }, answer, REQUEST);
    await answerSent();

    expect(recorded()[0]).toMatchObject({ error: 'Invalid params' });
  });

  it('counts a failed write, which the answer never sees', async () => {
    mocks.createMcpAuditLogEntries.mockRejectedValue(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = await failures();

    recordRejectedCall(
      CONTEXT,
      DASHBOARD_TOOLS,
      { tool: 'drop_tables', access: 'unknown', args: {} },
      toolError('Tool not found'),
      REQUEST,
    );
    await expect(answerSent()).resolves.toBeUndefined();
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
