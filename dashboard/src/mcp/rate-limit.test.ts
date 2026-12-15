import { describe, it, expect } from 'vitest';
import { checkMcpRateLimit, rateLimitKeys } from '@/mcp/rate-limit';
import { testMcpContext } from '@/mcp/test-utils/mcpContext';

const SHOP = { dashboardId: 'dash-shop', siteId: 'site-shop', domain: 'shop.example.com', role: 'owner' as const };
const BLOG = {
  dashboardId: 'dash-blog',
  siteId: 'site-blog',
  domain: 'blog.example.com',
  role: 'viewer' as const,
};

const single = testMcpContext({ credentialId: 'mcp-token:1', dashboards: [SHOP] });
const several = testMcpContext({ credentialId: 'mcp-token:2', dashboards: [SHOP, BLOG] });

const DASHBOARD_TOOLS = new Set(['query']);
const QUERY_ARGS = { metrics: ['visitors'] };

const toolCall = (name: string, args: Record<string, unknown>, id = 1) => ({
  jsonrpc: '2.0',
  id,
  method: 'tools/call',
  params: { name, arguments: args },
});

const mcpRequest = (body: unknown) =>
  new Request('http://localhost/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const keysFor = (body: unknown) => rateLimitKeys(several, DASHBOARD_TOOLS, mcpRequest(body));

describe('rateLimitKeys', () => {
  it('counts a single call of a single-dashboard credential once, against its site', async () => {
    const keysForSingle = (body: unknown) => rateLimitKeys(single, DASHBOARD_TOOLS, mcpRequest(body));

    for (const body of [toolCall('query', QUERY_ARGS), toolCall('describe', {}), 'not json', []]) {
      expect(await keysForSingle(body)).toEqual(['site-shop']);
    }
  });

  it('counts each message of a batch from a single-dashboard credential against its site', async () => {
    const keys = await rateLimitKeys(
      single,
      DASHBOARD_TOOLS,
      mcpRequest([
        toolCall('query', QUERY_ARGS, 1),
        toolCall('describe', {}, 2),
        toolCall('no_such_tool', { dashboardId: 'dash-blog' }, 3),
        { jsonrpc: '2.0', method: 'notifications/initialized' },
      ]),
    );
    expect(keys).toEqual(['site-shop', 'site-shop', 'site-shop', 'site-shop']);
  });

  it('counts a tool call against the site of the dashboard it names', async () => {
    expect(await keysFor(toolCall('query', { ...QUERY_ARGS, dashboardId: 'dash-blog' }))).toEqual(['site-blog']);
  });

  it('counts a call against the site it names even when its arguments are invalid', async () => {
    expect(await keysFor(toolCall('query', { metrics: [], dashboardId: 'dash-blog' }))).toEqual(['site-blog']);
  });

  it('counts calls that read no dashboard against the credential', async () => {
    const bodies = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      toolCall('describe', {}),
      toolCall('list_dashboards', {}),
      toolCall('query', QUERY_ARGS),
    ];
    for (const body of bodies) {
      expect(await keysFor(body)).toEqual(['mcp-token:2']);
    }
  });

  it('counts describe and list_dashboards against the credential even when they are given a dashboardId', async () => {
    for (const name of ['describe', 'list_dashboards']) {
      expect(await keysFor(toolCall(name, { dashboardId: 'dash-blog' }))).toEqual(['mcp-token:2']);
    }
  });

  it('counts a tool that is not registered against the credential even when it is given a dashboardId', async () => {
    expect(await keysFor(toolCall('no_such_tool', { dashboardId: 'dash-blog' }))).toEqual(['mcp-token:2']);
  });

  it('counts a dashboardId outside the allowed set against the credential', async () => {
    expect(await keysFor(toolCall('query', { ...QUERY_ARGS, dashboardId: 'site-blog' }))).toEqual(['mcp-token:2']);
  });

  it('falls back to the credential when the body is not JSON', async () => {
    expect(await keysFor('not json')).toEqual(['mcp-token:2']);
  });

  it('counts each message of a batch against the site it reads', async () => {
    const keys = await keysFor([
      toolCall('query', { ...QUERY_ARGS, dashboardId: 'dash-shop' }, 1),
      toolCall('query', { ...QUERY_ARGS, dashboardId: 'dash-blog' }, 2),
      toolCall('describe', {}, 3),
    ]);
    expect(keys).toEqual(['site-shop', 'site-blog', 'mcp-token:2']);
  });

  it('leaves the request body for the transport to read', async () => {
    for (const context of [single, several]) {
      const req = mcpRequest(toolCall('query', { ...QUERY_ARGS, dashboardId: 'dash-blog' }));

      await rateLimitKeys(context, DASHBOARD_TOOLS, req);

      expect((await req.json()).id).toBe(1);
    }
  });
});

describe('checkMcpRateLimit', () => {
  it('allows 60 requests per key a minute and then reports when to retry', () => {
    for (let i = 0; i < 60; i++) {
      expect(checkMcpRateLimit(['site-limit-a']).allowed).toBe(true);
    }

    const blocked = checkMcpRateLimit(['site-limit-a']);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);

    expect(checkMcpRateLimit(['site-limit-b']).allowed).toBe(true);
  });

  it('counts the messages before the first one over its limit and stops there', () => {
    for (let i = 0; i < 60; i++) checkMcpRateLimit(['site-full']);

    expect(checkMcpRateLimit(['site-before', 'site-full', 'site-after']).allowed).toBe(false);

    for (let i = 0; i < 59; i++) {
      expect(checkMcpRateLimit(['site-before']).allowed).toBe(true);
    }
    expect(checkMcpRateLimit(['site-before']).allowed).toBe(false);
    for (let i = 0; i < 60; i++) {
      expect(checkMcpRateLimit(['site-after']).allowed).toBe(true);
    }
  });
});
