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

const keysFor = (messages: unknown[]) => rateLimitKeys(several, DASHBOARD_TOOLS, messages);

describe('rateLimitKeys', () => {
  it('counts a single call of a single-dashboard credential once, against its site', () => {
    for (const messages of [[toolCall('query', QUERY_ARGS)], [toolCall('describe', {})], [null], []]) {
      expect(rateLimitKeys(single, DASHBOARD_TOOLS, messages)).toEqual(['site-shop']);
    }
  });

  it('counts each message of a batch from a single-dashboard credential against its site', () => {
    const keys = rateLimitKeys(single, DASHBOARD_TOOLS, [
      toolCall('query', QUERY_ARGS, 1),
      toolCall('describe', {}, 2),
      toolCall('no_such_tool', { dashboardId: 'dash-blog' }, 3),
      { jsonrpc: '2.0', method: 'notifications/initialized' },
    ]);
    expect(keys).toEqual(['site-shop', 'site-shop', 'site-shop', 'site-shop']);
  });

  it('counts a tool call against the site of the dashboard it names', () => {
    expect(keysFor([toolCall('query', { ...QUERY_ARGS, dashboardId: 'dash-blog' })])).toEqual(['site-blog']);
  });

  it('counts a call against the site it names even when its arguments are invalid', () => {
    expect(keysFor([toolCall('query', { metrics: [], dashboardId: 'dash-blog' })])).toEqual(['site-blog']);
  });

  it('counts calls that read no dashboard against the credential', () => {
    const messages = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      toolCall('describe', {}),
      toolCall('list_dashboards', {}),
      toolCall('query', QUERY_ARGS),
    ];
    for (const message of messages) {
      expect(keysFor([message])).toEqual(['mcp-token:2']);
    }
  });

  it('counts describe and list_dashboards against the credential even when they are given a dashboardId', () => {
    for (const name of ['describe', 'list_dashboards']) {
      expect(keysFor([toolCall(name, { dashboardId: 'dash-blog' })])).toEqual(['mcp-token:2']);
    }
  });

  it('counts a tool that is not registered against the credential even when it is given a dashboardId', () => {
    expect(keysFor([toolCall('no_such_tool', { dashboardId: 'dash-blog' })])).toEqual(['mcp-token:2']);
  });

  it('counts a dashboardId outside the allowed set against the credential', () => {
    expect(keysFor([toolCall('query', { ...QUERY_ARGS, dashboardId: 'site-blog' })])).toEqual(['mcp-token:2']);
  });

  it('counts a request without messages, such as one whose body is not JSON, once against the credential', () => {
    expect(keysFor([])).toEqual(['mcp-token:2']);
  });

  it('counts each message of a batch against the site it reads', () => {
    const keys = keysFor([
      toolCall('query', { ...QUERY_ARGS, dashboardId: 'dash-shop' }, 1),
      toolCall('query', { ...QUERY_ARGS, dashboardId: 'dash-blog' }, 2),
      toolCall('describe', {}, 3),
    ]);
    expect(keys).toEqual(['site-shop', 'site-blog', 'mcp-token:2']);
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
