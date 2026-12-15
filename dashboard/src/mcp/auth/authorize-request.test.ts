import { describe, it, expect, vi } from 'vitest';

vi.mock('@/mcp/auth/oauth', () => ({ MCP_RESOURCE: 'https://betterlytics.example/api/mcp' }));

import { withMcpAuthorizationDefaults } from '@/mcp/auth/authorize-request';

const WRITES = 'dashboards:create funnels:write annotations:write errors:write statuspage:write';

describe('withMcpAuthorizationDefaults', () => {
  it('asks for consent, a refresh token, every write permission and the MCP resource', () => {
    expect(withMcpAuthorizationDefaults({ client_id: 'c', scope: 'dashboards:read' })).toEqual({
      client_id: 'c',
      scope: `dashboards:read offline_access ${WRITES}`,
      requested_scope: 'dashboards:read offline_access',
      prompt: 'consent',
      resource: 'https://betterlytics.example/api/mcp',
    });
  });

  it('keeps what the client already asked for', () => {
    expect(
      withMcpAuthorizationDefaults({
        scope: 'offline_access dashboards:read funnels:write',
        prompt: 'login consent',
        resource: 'https://other.example/api/mcp',
      }),
    ).toEqual({
      scope:
        'offline_access dashboards:read funnels:write dashboards:create annotations:write errors:write statuspage:write',
      requested_scope: 'offline_access dashboards:read funnels:write',
      prompt: 'login consent',
      resource: 'https://other.example/api/mcp',
    });
  });

  it('reads only, unless asked for more, when the client names no scope', () => {
    for (const scope of [undefined, '']) {
      expect(withMcpAuthorizationDefaults({ scope })).toMatchObject({
        scope: `dashboards:read offline_access ${WRITES}`,
        requested_scope: 'dashboards:read offline_access',
      });
    }
  });

  it('leaves a prompt=none request at what it asks for, which only an existing consent can answer', () => {
    expect(withMcpAuthorizationDefaults({ prompt: 'none' })).toMatchObject({
      prompt: 'none',
      scope: 'dashboards:read offline_access',
    });
    expect(withMcpAuthorizationDefaults({ prompt: 'none', scope: 'dashboards:read funnels:write' }).scope).toBe(
      'dashboards:read funnels:write offline_access',
    );
  });

  it('adds consent to other prompts', () => {
    expect(withMcpAuthorizationDefaults({ prompt: 'login' }).prompt).toBe('login consent');
  });

  it('keeps the first stash when the widened request comes back through sign-in', () => {
    const first = withMcpAuthorizationDefaults({ client_id: 'c', scope: 'dashboards:read annotations:write' });

    expect(withMcpAuthorizationDefaults(first)).toEqual(first);
    expect(first.requested_scope).toBe('dashboards:read annotations:write offline_access');
  });
});
