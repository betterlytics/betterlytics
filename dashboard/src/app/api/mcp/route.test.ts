import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import type { McpWriteScope } from '@/mcp/auth/scopes';
import type { McpContext, McpDashboard } from '@/mcp/context';
import { testMcpContext } from '@/mcp/test-utils/mcpContext';

const RESOURCE_METADATA = vi.hoisted(
  () => 'https://betterlytics.example/.well-known/oauth-protected-resource/api/mcp',
);

const mocks = vi.hoisted(() => ({
  validateToken: vi.fn(),
  validateOAuthToken: vi.fn(),
  oauthEnabled: false,
  executeQuery: vi.fn(async () => ({ ok: true })),
  executeWrite: vi.fn(async () => ({ created: true })),
}));

vi.mock('@/mcp/auth/token', () => ({ validateToken: mocks.validateToken }));
vi.mock('@/mcp/auth/oauth-token', () => ({ validateOAuthToken: mocks.validateOAuthToken }));
vi.mock('@/mcp/auth/oauth', () => ({
  isMcpOAuthEnabled: () => mocks.oauthEnabled,
  MCP_RESOURCE_METADATA_URL: RESOURCE_METADATA,
}));
vi.mock('@/lib/feature-flags', () => ({ isFeatureEnabled: () => false }));
// The tool modules are kept for their input schemas; the services behind them are never reached.
vi.mock('@/lib/env', () => ({ env: {} }));
vi.mock('@/services/analytics/userJourney.service', () => ({}));
vi.mock('@/services/analytics/funnels.service', () => ({}));
vi.mock('@/services/analytics/errors.service', () => ({}));
vi.mock('@/services/analytics/monitoring.service', () => ({}));
vi.mock('@/services/analytics/statusPage.service', () => ({}));
vi.mock('@/services/analytics/publicStatusPage.service', () => ({}));
vi.mock('@/services/analytics/statusPageIncident.service', () => ({}));
vi.mock('@/services/dashboard/annotations.service', () => ({}));
vi.mock('@/repositories/clickhouse/globalProperties.repository', () => ({}));
vi.mock('@/mcp/tools/query', () => ({ executeQuery: mocks.executeQuery }));
vi.mock('@/mcp/tools/querySessions', () => ({ executeQuerySessions: vi.fn() }));
// A write tool needing funnels:write, next to the real ones
vi.mock('@/mcp/tools/write', async (importOriginal) => {
  const { z } = await import('zod');
  const { CREATE_ONLY } = await import('@/mcp/tools/write/types');
  const actual = await importOriginal<typeof import('@/mcp/tools/write')>();
  const stub = {
    name: 'test_write',
    title: 'Test write',
    description: 'Creates a test record.',
    inputSchema: z.object({ name: z.string() }),
    scope: 'funnels:write' as const,
    annotations: CREATE_ONLY,
    describe: { description: 'Creates a test record.', inputs: [] },
    execute: mocks.executeWrite,
  };
  return { ...actual, WRITE_TOOLS: [...actual.WRITE_TOOLS, stub] };
});
const audit = vi.hoisted(() => ({
  recordToolCall: vi.fn(),
  recordScopeRefusals: vi.fn(),
  recordRejectedCall: vi.fn(),
}));
vi.mock('@/mcp/audit-log', () => audit);

import { DEFAULT_MAX_REQUEST_BODY_SIZE } from '@modelcontextprotocol/sdk/server/requestBody.js';
import { POST } from '@/app/api/mcp/route';
import { dashboardToolNames } from '@/mcp/server';

const LIMIT = 60;
const QUERY_ARGS = { timeRange: '7d', timezone: 'UTC', metrics: ['visitors'] };
const USER_AGENT = 'claude-code/2.1.0';
// no trace is active without monitoring
const REQUEST = { userAgent: USER_AGENT, traceId: null };

// The limiter is per process, so each test gets its own credential and sites.
function severalDashboards(name: string): McpContext {
  return testMcpContext({
    credentialId: `credential-${name}`,
    dashboards: [
      { dashboardId: 'dash-a', siteId: `site-a-${name}`, domain: 'a.example.com', role: 'owner' },
      { dashboardId: 'dash-b', siteId: `site-b-${name}`, domain: 'b.example.com', role: 'viewer' },
    ],
  });
}

const toolCall = (name: string, args: Record<string, unknown>, id = 1) => ({
  jsonrpc: '2.0',
  id,
  method: 'tools/call',
  params: { name, arguments: args },
});

function postText(body: string, authorization: string | null = 'Bearer btl_test') {
  mocks.executeQuery.mockClear();
  return POST(
    new NextRequest('http://localhost/api/mcp', {
      method: 'POST',
      headers: {
        ...(authorization ? { authorization } : {}),
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'user-agent': USER_AGENT,
      },
      body,
    }),
  );
}

function post(body: unknown, authorization: string | null = 'Bearer btl_test') {
  return postText(JSON.stringify(body), authorization);
}

function callTool(name: string, args: Record<string, unknown> = {}) {
  return post(toolCall(name, args));
}

async function exhaust(name: string, args: Record<string, unknown> = {}) {
  for (let i = 0; i < LIMIT; i++) {
    expect((await callTool(name, args)).status).toBe(200);
  }
}

describe('POST /api/mcp', () => {
  it('reads the named dashboard from the body the route read for its checks', async () => {
    mocks.validateToken.mockResolvedValue({ valid: true, context: severalDashboards('read') });

    const response = await callTool('query', { ...QUERY_ARGS, dashboardId: 'dash-b' });

    expect(response.status).toBe(200);
    expect(mocks.executeQuery).toHaveBeenCalledWith(expect.anything(), 'site-b-read');
  });

  it('answers 429 with Retry-After for a site over its limit and leaves the other site alone', async () => {
    mocks.validateToken.mockResolvedValue({ valid: true, context: severalDashboards('site') });
    await exhaust('query', { ...QUERY_ARGS, dashboardId: 'dash-a' });

    const limited = await callTool('query', { ...QUERY_ARGS, dashboardId: 'dash-a' });
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(mocks.executeQuery).not.toHaveBeenCalled();

    const other = await callTool('query', { ...QUERY_ARGS, dashboardId: 'dash-b' });
    expect(other.status).toBe(200);
  });

  it.each([
    ['a tool that does not exist', 'no_such_tool'],
    ['describe', 'describe'],
    ['list_dashboards', 'list_dashboards'],
  ])('charges %s to the credential even when it is given a dashboardId', async (_label, name) => {
    mocks.validateToken.mockResolvedValue({ valid: true, context: severalDashboards(`credential-${name}`) });
    await exhaust('list_dashboards');

    expect((await callTool(name, { dashboardId: 'dash-a' })).status).toBe(429);
    expect((await callTool('query', { ...QUERY_ARGS, dashboardId: 'dash-a' })).status).toBe(200);
  });

  it('does not use up a site when a call that reads no dashboard names it', async () => {
    mocks.validateToken.mockResolvedValue({ valid: true, context: severalDashboards('unused') });
    await callTool('no_such_tool', { dashboardId: 'dash-a' });

    await exhaust('query', { ...QUERY_ARGS, dashboardId: 'dash-a' });
    expect((await callTool('query', { ...QUERY_ARGS, dashboardId: 'dash-a' })).status).toBe(429);
  });

  it('counts a call with invalid arguments against the site it names', async () => {
    mocks.validateToken.mockResolvedValue({ valid: true, context: severalDashboards('invalid') });
    await exhaust('query', { ...QUERY_ARGS, metrics: [], dashboardId: 'dash-a' });

    expect((await callTool('query', { ...QUERY_ARGS, dashboardId: 'dash-a' })).status).toBe(429);
    expect((await callTool('query', { ...QUERY_ARGS, dashboardId: 'dash-b' })).status).toBe(200);
  });

  it('counts each message of a batch against the site it reads', async () => {
    mocks.validateToken.mockResolvedValue({ valid: true, context: severalDashboards('batch') });
    const read = (dashboardId: string, id: number) => toolCall('query', { ...QUERY_ARGS, dashboardId }, id);

    expect((await post([read('dash-a', 1), read('dash-a', 2), read('dash-b', 3)])).status).toBe(200);

    for (let i = 0; i < LIMIT - 2; i++) {
      expect((await callTool('query', { ...QUERY_ARGS, dashboardId: 'dash-a' })).status).toBe(200);
    }
    expect((await callTool('query', { ...QUERY_ARGS, dashboardId: 'dash-a' })).status).toBe(429);
  });

  it('answers a batch with a message over its limit with 429 and runs none of it', async () => {
    mocks.validateToken.mockResolvedValue({ valid: true, context: severalDashboards('batch-limited') });
    await exhaust('query', { ...QUERY_ARGS, dashboardId: 'dash-b' });

    const rejected = await post([
      toolCall('query', { ...QUERY_ARGS, dashboardId: 'dash-a' }, 1),
      toolCall('query', { ...QUERY_ARGS, dashboardId: 'dash-b' }, 2),
    ]);
    expect(rejected.status).toBe(429);
    expect(Number(rejected.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(mocks.executeQuery).not.toHaveBeenCalled();
  });

  it('counts an invalid call of a single-dashboard credential against its site, as before', async () => {
    const { dashboards } = severalDashboards('single-invalid');
    mocks.validateToken.mockResolvedValue({
      valid: true,
      context: testMcpContext({ credentialId: 'credential-single-invalid', dashboards: [dashboards[0]!] }),
    });
    await exhaust('query', { ...QUERY_ARGS, metrics: [] });

    expect((await callTool('query', QUERY_ARGS)).status).toBe(429);
  });

  it('counts every request of a single-dashboard credential against its site', async () => {
    const { dashboards } = severalDashboards('single');
    mocks.validateToken.mockResolvedValue({
      valid: true,
      context: testMcpContext({ credentialId: 'credential-single', dashboards: [dashboards[0]!] }),
    });
    await exhaust('describe');

    expect((await callTool('no_such_tool')).status).toBe(429);
    expect((await callTool('query', QUERY_ARGS)).status).toBe(429);
  });

  it('counts each message of a batch from a single-dashboard credential against its site', async () => {
    const { dashboards } = severalDashboards('single-batch');
    mocks.validateToken.mockResolvedValue({
      valid: true,
      context: testMcpContext({ credentialId: 'credential-single-batch', dashboards: [dashboards[0]!] }),
    });
    const batch = [toolCall('query', QUERY_ARGS, 1), toolCall('describe', {}, 2), toolCall('no_such_tool', {}, 3)];

    expect((await post(batch)).status).toBe(200);
    for (let i = 0; i < LIMIT - batch.length; i++) {
      expect((await callTool('describe')).status).toBe(200);
    }
    expect((await callTool('describe')).status).toBe(429);
  });

  it('refuses a batch past the limit of a single-dashboard credential as it does one of several dashboards', async () => {
    const read = (id: number) => toolCall('query', { ...QUERY_ARGS, dashboardId: 'dash-a' }, id);
    const overLimit = async (context: McpContext) => {
      mocks.validateToken.mockResolvedValue({ valid: true, context });
      for (let i = 0; i < LIMIT - 1; i++) {
        expect((await post(read(1))).status).toBe(200);
      }
      const answer = await post([read(1), read(2)]);
      expect(answer.status).toBe(429);
      expect(Number(answer.headers.get('Retry-After'))).toBeGreaterThan(0);
      expect(mocks.executeQuery).not.toHaveBeenCalled();
      return answer.json();
    };

    const { dashboards } = severalDashboards('single-over');
    const single = testMcpContext({ credentialId: 'credential-single-over', dashboards: [dashboards[0]!] });
    const singleAnswer = await overLimit(single);
    expect(singleAnswer).toEqual(await overLimit(severalDashboards('several-over')));
    expect(singleAnswer).toEqual({
      jsonrpc: '2.0',
      error: { code: -32005, message: 'Rate limit exceeded' },
      id: null,
    });
  });

  it("answers a body that is not JSON with the SDK's parse error, and counts it once", async () => {
    mocks.validateToken.mockResolvedValue({ valid: true, context: severalDashboards('not-json') });

    const response = await postText('{"jsonrpc": "2.0", "id": 1,');

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      jsonrpc: '2.0',
      error: { code: -32700, message: 'Parse error: Invalid JSON' },
      id: null,
    });
    for (let i = 0; i < LIMIT - 1; i++) {
      expect((await callTool('describe')).status).toBe(200);
    }
    expect((await callTool('describe')).status).toBe(429);
  });

  it("answers a body over the SDK's cap with 413 and runs nothing", async () => {
    mocks.validateToken.mockResolvedValue({ valid: true, context: severalDashboards('too-large') });
    const padding = 'x'.repeat(DEFAULT_MAX_REQUEST_BODY_SIZE);

    const response = await post(toolCall('query', { ...QUERY_ARGS, dashboardId: 'dash-a', padding }));

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: `Payload Too Large: Request body must not exceed ${DEFAULT_MAX_REQUEST_BODY_SIZE} bytes`,
      },
      id: null,
    });
    expect(mocks.executeQuery).not.toHaveBeenCalled();
  });
});

describe('POST /api/mcp authentication', () => {
  const LIST = { jsonrpc: '2.0', id: 1, method: 'tools/list' };
  const context = severalDashboards('auth');

  beforeEach(() => {
    mocks.validateToken.mockReset();
    mocks.validateOAuthToken.mockReset();
  });
  afterEach(() => {
    mocks.oauthEnabled = false;
  });

  describe('on cloud', () => {
    beforeEach(() => {
      mocks.oauthEnabled = true;
    });

    it('points a call without a token to the protected resource metadata and the read scope', async () => {
      const response = await post(LIST, null);

      expect(response.status).toBe(401);
      expect(response.headers.get('WWW-Authenticate')).toBe(
        `Bearer realm="betterlytics-mcp", resource_metadata="${RESOURCE_METADATA}", scope="dashboards:read"`,
      );
    });

    it('checks any other bearer as an OAuth access token', async () => {
      mocks.validateOAuthToken.mockResolvedValue({ valid: true, context });

      const response = await post(LIST, 'Bearer eyJ.oauth.token');

      expect(response.status).toBe(200);
      expect(mocks.validateOAuthToken).toHaveBeenCalledWith('eyJ.oauth.token');
      expect(mocks.validateToken).not.toHaveBeenCalled();
    });

    it('keeps checking personal tokens as before', async () => {
      mocks.validateToken.mockResolvedValue({ valid: true, context });

      expect((await post(LIST, 'Bearer btl_personal')).status).toBe(200);
      expect(mocks.validateToken).toHaveBeenCalledWith('btl_personal');
      expect(mocks.validateOAuthToken).not.toHaveBeenCalled();
    });

    it.each(['bearer btl_personal', 'BEARER btl_personal', 'btl_personal', '  Bearer   btl_personal  '])(
      'accepts a personal token sent as %j',
      async (authorization) => {
        mocks.validateToken.mockResolvedValue({ valid: true, context });

        expect((await post(LIST, authorization)).status).toBe(200);
        expect(mocks.validateToken).toHaveBeenCalledWith('btl_personal');
      },
    );

    it('accepts an OAuth access token with the scheme in any case', async () => {
      mocks.validateOAuthToken.mockResolvedValue({ valid: true, context });

      expect((await post(LIST, 'bearer eyJ.oauth.token')).status).toBe(200);
      expect(mocks.validateOAuthToken).toHaveBeenCalledWith('eyJ.oauth.token');
    });

    it.each(['eyJ.oauth.token', 'Basic dXNlcjpwYXNz', 'btl_a btl_b', 'Bearer', 'Bearer btl_a btl_b'])(
      'refuses %j without checking it',
      async (authorization) => {
        const response = await post(LIST, authorization);

        expect(response.status).toBe(401);
        expect(response.headers.get('WWW-Authenticate')).toBe(
          `Bearer realm="betterlytics-mcp", resource_metadata="${RESOURCE_METADATA}", scope="dashboards:read"`,
        );
        expect(mocks.validateToken).not.toHaveBeenCalled();
        expect(mocks.validateOAuthToken).not.toHaveBeenCalled();
      },
    );

    it('answers a revoked OAuth token with an invalid_token challenge', async () => {
      mocks.validateOAuthToken.mockResolvedValue({ valid: false, reason: 'Access has been revoked' });

      const response = await post(LIST, 'Bearer eyJ.revoked');

      expect(response.status).toBe(401);
      expect(response.headers.get('WWW-Authenticate')).toBe(
        `Bearer realm="betterlytics-mcp", resource_metadata="${RESOURCE_METADATA}", scope="dashboards:read", error="invalid_token", error_description="Access has been revoked"`,
      );
    });
  });

  describe('on self-host', () => {
    it('keeps the plain challenge for a call without a token', async () => {
      const response = await post(LIST, null);

      expect(response.status).toBe(401);
      expect(response.headers.get('WWW-Authenticate')).toBe('Bearer realm="betterlytics-mcp"');
    });

    it('accepts a bare personal token', async () => {
      mocks.validateToken.mockResolvedValue({ valid: true, context });

      expect((await post(LIST, 'btl_personal')).status).toBe(200);
      expect(mocks.validateToken).toHaveBeenCalledWith('btl_personal');
    });

    it('refuses a bare value that is not a personal token', async () => {
      const response = await post(LIST, 'eyJ.oauth.token');

      expect(response.status).toBe(401);
      expect(response.headers.get('WWW-Authenticate')).toBe('Bearer realm="betterlytics-mcp"');
      expect(mocks.validateToken).not.toHaveBeenCalled();
    });

    it('treats any token as a personal token', async () => {
      mocks.validateToken.mockResolvedValue({ valid: false, reason: 'Invalid MCP token' });

      const response = await post(LIST, 'Bearer eyJ.oauth.token');

      expect(response.status).toBe(401);
      expect(mocks.validateToken).toHaveBeenCalledWith('eyJ.oauth.token');
      expect(mocks.validateOAuthToken).not.toHaveBeenCalled();
      expect(response.headers.get('WWW-Authenticate')).toBe(
        'Bearer realm="betterlytics-mcp", error="invalid_token", error_description="Invalid MCP token"',
      );
    });
  });
});

describe('POST /api/mcp write tools', () => {
  const MISSING_FUNNELS =
    "This connection doesn't have the Create funnels permission (funnels:write). Approve it when your agent asks, or reconnect Betterlytics in your agent and tick Create funnels.";
  const WRITE = toolCall('test_write', { name: 'Signup' });

  // its own site per test, as the limiter is per process
  const dashboard = (name: string, role: McpDashboard['role'] = 'editor'): McpDashboard => ({
    dashboardId: 'dash-edit',
    siteId: `site-write-${name}`,
    domain: 'edit.example.com',
    role,
  });
  const connection = (name: string, writeScopes: McpWriteScope[] = [], role?: McpDashboard['role']) =>
    testMcpContext({
      credentialKind: 'oauth',
      credentialId: `oauth-consent:${name}`,
      writeScopes,
      dashboards: [dashboard(name, role)],
    });

  async function toolResult(response: Response) {
    const body = await response.json();
    return { isError: body.result.isError, text: body.result.content[0].text };
  }

  beforeEach(() => {
    mocks.oauthEnabled = true;
    mocks.executeWrite.mockClear();
  });
  afterEach(() => {
    mocks.oauthEnabled = false;
  });

  it('answers a connection without the scope with a 403 step-up challenge, before any tool runs', async () => {
    mocks.validateOAuthToken.mockResolvedValue({ valid: true, context: connection('step-up') });

    const response = await post(WRITE, 'Bearer eyJ.oauth.token');

    expect(response.status).toBe(403);
    expect(response.headers.get('WWW-Authenticate')).toBe(
      `Bearer realm="betterlytics-mcp", error="insufficient_scope", scope="dashboards:read funnels:write", resource_metadata="${RESOURCE_METADATA}", error_description="${MISSING_FUNNELS}"`,
    );
    expect(await response.json()).toEqual({
      jsonrpc: '2.0',
      error: { code: -32003, message: MISSING_FUNNELS },
      id: null,
    });
    expect(mocks.executeWrite).not.toHaveBeenCalled();
  });

  it('asks for the write scopes the connection has along with the missing one', async () => {
    mocks.validateOAuthToken.mockResolvedValue({
      valid: true,
      context: connection('keep', ['annotations:write']),
    });

    const response = await post(WRITE, 'Bearer eyJ.oauth.token');

    expect(response.status).toBe(403);
    expect(response.headers.get('WWW-Authenticate')).toContain(
      'scope="dashboards:read funnels:write annotations:write"',
    );
  });

  it('refuses a whole batch when one of its calls lacks the scope', async () => {
    mocks.validateOAuthToken.mockResolvedValue({ valid: true, context: connection('batch') });

    const response = await post(
      [toolCall('query', QUERY_ARGS, 1), toolCall('test_write', { name: 'x' }, 2)],
      'Bearer eyJ.oauth.token',
    );

    expect(response.status).toBe(403);
    expect(mocks.executeQuery).not.toHaveBeenCalled();
    expect(mocks.executeWrite).not.toHaveBeenCalled();
  });

  it('runs the call of a connection with the scope', async () => {
    mocks.validateOAuthToken.mockResolvedValue({ valid: true, context: connection('granted', ['funnels:write']) });

    const response = await post(WRITE, 'Bearer eyJ.oauth.token');

    expect(response.status).toBe(200);
    expect((await toolResult(response)).isError).toBeFalsy();
    expect(mocks.executeWrite).toHaveBeenCalledWith(
      { name: 'Signup' },
      {
        userId: 'user-1',
        dashboardId: 'dash-edit',
        siteId: 'site-write-granted',
        domain: 'edit.example.com',
        role: 'editor',
      },
    );
  });

  it('answers a personal token without the scope with a tool error saying how to get one', async () => {
    mocks.validateToken.mockResolvedValue({
      valid: true,
      context: testMcpContext({ credentialId: 'mcp-token:write', dashboards: [dashboard('token')] }),
    });

    const response = await post(WRITE, 'Bearer btl_personal');

    expect(response.status).toBe(200);
    expect(await toolResult(response)).toEqual({
      isError: true,
      text: "Error: This token doesn't have the Create funnels permission (funnels:write). Create a token with Create funnels ticked under Account settings > MCP.",
    });
    expect(mocks.executeWrite).not.toHaveBeenCalled();
  });

  it('answers a viewer with a tool error, since a new consent would not help', async () => {
    mocks.validateOAuthToken.mockResolvedValue({
      valid: true,
      context: connection('viewer', ['funnels:write'], 'viewer'),
    });

    const response = await post(WRITE, 'Bearer eyJ.oauth.token');

    expect(response.status).toBe(200);
    expect(await toolResult(response)).toEqual({
      isError: true,
      text: "Error: Your role on edit.example.com is Viewer, which can't create funnels. An owner or admin can make you an Editor.",
    });
    expect(mocks.executeWrite).not.toHaveBeenCalled();
  });

  it("leaves a connection's read calls alone", async () => {
    mocks.validateOAuthToken.mockResolvedValue({ valid: true, context: connection('read') });

    const response = await post(toolCall('query', QUERY_ARGS), 'Bearer eyJ.oauth.token');

    expect(response.status).toBe(200);
    expect(mocks.executeQuery).toHaveBeenCalled();
  });
});

describe('POST /api/mcp audit log', () => {
  beforeEach(() => {
    audit.recordToolCall.mockClear();
    audit.recordScopeRefusals.mockClear();
    audit.recordRejectedCall.mockClear();
  });
  afterEach(() => {
    mocks.oauthEnabled = false;
  });

  it('records each tool call with the credential behind it and the request it came in', async () => {
    const context = severalDashboards('audit-call');
    mocks.validateToken.mockResolvedValue({ valid: true, context });

    await callTool('query', { ...QUERY_ARGS, dashboardId: 'dash-a' });

    expect(audit.recordToolCall).toHaveBeenCalledWith(
      {
        context,
        tool: 'query',
        access: 'read',
        dashboardId: 'dash-a',
        args: expect.objectContaining({ ...QUERY_ARGS, dashboardId: 'dash-a' }),
        requestId: 1,
      },
      expect.objectContaining({ outcome: 'success' }),
      REQUEST,
    );
    expect(audit.recordRejectedCall).not.toHaveBeenCalled();
  });

  it('records a call to a tool the server does not have as unknown, with the answer the agent got', async () => {
    const context = severalDashboards('audit-unknown');
    mocks.validateToken.mockResolvedValue({ valid: true, context });

    const answer = await (await callTool('drop_tables', { dashboardId: 'dash-a' })).json();

    expect(answer.result).toEqual({
      content: [{ type: 'text', text: 'MCP error -32602: Tool drop_tables not found' }],
      isError: true,
    });
    expect(audit.recordRejectedCall).toHaveBeenCalledWith(
      context,
      dashboardToolNames(),
      { tool: 'drop_tables', access: 'unknown', args: { dashboardId: 'dash-a' } },
      answer,
      REQUEST,
    );
    expect(audit.recordToolCall).not.toHaveBeenCalled();
  });

  it('records a call to a read tool switched off on this server as unknown', async () => {
    const context = severalDashboards('audit-switched-off');
    mocks.validateToken.mockResolvedValue({ valid: true, context });

    await callTool('list_monitors', { dashboardId: 'dash-a' });

    expect(audit.recordRejectedCall).toHaveBeenCalledWith(
      context,
      dashboardToolNames(),
      { tool: 'list_monitors', access: 'unknown', args: { dashboardId: 'dash-a' } },
      expect.anything(),
      REQUEST,
    );
  });

  it("records a call whose arguments the tool's schema rejects, as a write for a write tool", async () => {
    const context = severalDashboards('audit-invalid');
    mocks.validateToken.mockResolvedValue({ valid: true, context });
    mocks.executeWrite.mockClear();

    const answer = await (await callTool('test_write', { name: 5, dashboardId: 'dash-a' })).json();

    expect(answer.result.content[0].text).toContain('Input validation error');
    expect(audit.recordRejectedCall).toHaveBeenCalledWith(
      context,
      dashboardToolNames(),
      { tool: 'test_write', access: 'write', args: { name: 5, dashboardId: 'dash-a' } },
      answer,
      REQUEST,
    );
    expect(mocks.executeWrite).not.toHaveBeenCalled();
    expect(audit.recordToolCall).not.toHaveBeenCalled();
  });

  it('tells the calls of one request apart by their ids', async () => {
    const context = severalDashboards('audit-batch');
    mocks.validateToken.mockResolvedValue({ valid: true, context });

    const answers = await (await post([toolCall('describe', {}, 7), toolCall('drop_tables', {}, 8)])).json();

    expect(audit.recordToolCall).toHaveBeenCalledTimes(1);
    expect(audit.recordToolCall).toHaveBeenCalledWith(
      expect.objectContaining({ tool: 'describe', requestId: 7 }),
      expect.objectContaining({ outcome: 'success' }),
      REQUEST,
    );
    expect(audit.recordRejectedCall).toHaveBeenCalledTimes(1);
    expect(audit.recordRejectedCall).toHaveBeenCalledWith(
      context,
      dashboardToolNames(),
      { tool: 'drop_tables', access: 'unknown', args: {} },
      answers.find((answer: { id: number }) => answer.id === 8),
      REQUEST,
    );
  });

  it("records a connection's write calls the route refuses for their scope, and runs nothing", async () => {
    mocks.oauthEnabled = true;
    const context = testMcpContext({
      credentialKind: 'oauth',
      credentialId: 'oauth-consent:audit-refused',
      dashboards: [
        { dashboardId: 'dash-a', siteId: 'site-audit-refused', domain: 'a.example.com', role: 'owner' },
      ],
    });
    mocks.validateOAuthToken.mockResolvedValue({ valid: true, context });

    const write = toolCall('test_write', { name: 'Signup' });
    const response = await post(write, 'Bearer eyJ.oauth.token');

    expect(response.status).toBe(403);
    expect(audit.recordScopeRefusals).toHaveBeenCalledWith(
      context,
      expect.any(Map),
      ['funnels:write'],
      [write],
      REQUEST,
    );
    const toolScopes = audit.recordScopeRefusals.mock.calls[0]![1] as ReadonlyMap<string, string>;
    expect(toolScopes.get('test_write')).toBe('funnels:write');
    expect(audit.recordToolCall).not.toHaveBeenCalled();
  });

  it('records nothing for a request without a valid token, over its rate limit or not JSON', async () => {
    mocks.validateToken.mockResolvedValue({ valid: false, reason: 'Invalid MCP token' });
    expect((await callTool('query', QUERY_ARGS)).status).toBe(401);

    mocks.validateToken.mockResolvedValue({ valid: true, context: severalDashboards('audit-not-json') });
    expect((await postText('not json')).status).toBe(400);

    mocks.validateToken.mockResolvedValue({ valid: true, context: severalDashboards('audit-limited') });
    await exhaust('query', { ...QUERY_ARGS, dashboardId: 'dash-a' });
    audit.recordToolCall.mockClear();
    expect((await callTool('query', { ...QUERY_ARGS, dashboardId: 'dash-a' })).status).toBe(429);

    expect(audit.recordToolCall).not.toHaveBeenCalled();
    expect(audit.recordScopeRefusals).not.toHaveBeenCalled();
  });

  it('records each call of a batch that ran, and nothing for a batch over the rate limit', async () => {
    const { dashboards } = severalDashboards('audit-single-batch');
    mocks.validateToken.mockResolvedValue({
      valid: true,
      context: testMcpContext({ credentialId: 'credential-audit-single-batch', dashboards: [dashboards[0]!] }),
    });
    const batch = (size: number) => Array.from({ length: size }, (_, i) => toolCall('describe', {}, i + 1));

    expect((await post(batch(LIMIT - 1))).status).toBe(200);
    expect(audit.recordToolCall).toHaveBeenCalledTimes(LIMIT - 1);

    audit.recordToolCall.mockClear();
    expect((await post(batch(2))).status).toBe(429);
    expect(audit.recordToolCall).not.toHaveBeenCalled();
    expect(audit.recordRejectedCall).not.toHaveBeenCalled();
  });
});
