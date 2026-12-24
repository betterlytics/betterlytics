import { describe, it, expect } from 'vitest';
import {
  connectionMissingScopesMessage,
  missingWriteScopes,
  requireDashboardWrite,
  requireScope,
  roleRefusalMessage,
  tokenMissingScopeMessage,
} from '@/mcp/auth/write-access';
import { MCP_WRITE_SCOPES, type McpWriteScope } from '@/mcp/auth/scopes';
import { AI_ACCESS_DISABLED, DASHBOARD_ID_REQUIRED, DASHBOARD_NOT_FOUND } from '@/mcp/context';
import { ToolRefusal } from '@/mcp/run-tool';
import { testMcpContext } from '@/mcp/test-utils/mcpContext';

function refusal(check: () => unknown): ToolRefusal {
  try {
    check();
  } catch (error) {
    if (error instanceof ToolRefusal) return error;
    throw error;
  }
  throw new Error('Expected a refusal');
}

const SHOP = {
  dashboardId: 'dash-shop',
  siteId: 'site-shop',
  domain: 'shop.example.com',
  role: 'editor' as const,
};
const BLOG = {
  dashboardId: 'dash-blog',
  siteId: 'site-blog',
  domain: 'blog.example.com',
  role: 'viewer' as const,
};

const token = testMcpContext({ userId: 'user-7', dashboards: [SHOP, BLOG], writeScopes: ['funnels:write'] });
const connection = testMcpContext({
  credentialKind: 'oauth',
  credentialId: 'oauth-consent:1',
  dashboards: [SHOP, BLOG],
  writeScopes: ['funnels:write'],
});

// RFC 6750 error_description characters, without the quote and backslash a quoted header value would need escaped
const HEADER_SAFE = /^[\x20\x21\x23-\x5B\x5D-\x7E]*$/;

describe('requireScope', () => {
  it('lets a credential holding the scope through', () => {
    expect(() => requireScope(token, 'funnels:write')).not.toThrow();
    expect(() => requireScope(connection, 'funnels:write')).not.toThrow();
  });

  it('tells a token without the scope to create a token that has it', () => {
    expect(() => requireScope(token, 'annotations:write')).toThrow(
      "This token doesn't have the Add annotations permission (annotations:write). Create a token with Add annotations ticked under Account settings > MCP.",
    );
  });

  it('tells a token that only connections can hold the scope', () => {
    expect(() => requireScope(token, 'dashboards:create')).toThrow(
      "Tokens can't have the Create dashboards permission (dashboards:create). Connect Betterlytics in your agent instead and tick Create dashboards.",
    );
  });

  it('tells a connection without the scope to approve it or reconnect', () => {
    expect(() => requireScope(connection, 'annotations:write')).toThrow(
      "This connection doesn't have the Add annotations permission (annotations:write). Approve it when your agent asks, or reconnect Betterlytics in your agent and tick Add annotations.",
    );
  });

  it('refuses for the missing scope, which the audit log keeps apart from errors', () => {
    expect(refusal(() => requireScope(token, 'annotations:write')).reason).toBe('missing_scope');
    expect(refusal(() => requireScope(connection, 'annotations:write')).reason).toBe('missing_scope');
  });
});

describe('connectionMissingScopesMessage', () => {
  it('names every missing permission of a batch at once', () => {
    expect(connectionMissingScopesMessage(['funnels:write', 'annotations:write'])).toBe(
      "This connection doesn't have the Create funnels and Add annotations permissions (funnels:write, annotations:write). Approve them when your agent asks, or reconnect Betterlytics in your agent and tick them.",
    );
    expect(connectionMissingScopesMessage(['funnels:write', 'annotations:write', 'errors:write'])).toContain(
      'the Create funnels, Add annotations and Change error status permissions (funnels:write, annotations:write, errors:write)',
    );
  });
});

describe('refusal texts', () => {
  it.each(MCP_WRITE_SCOPES)('fit the %s refusals in a WWW-Authenticate header', (scope) => {
    const messages = [
      connectionMissingScopesMessage([scope]),
      tokenMissingScopeMessage(scope),
      roleRefusalMessage('shop.example.com', 'viewer', scope),
    ];
    for (const message of messages) {
      expect(message).toMatch(HEADER_SAFE);
      expect(message).not.toMatch(/scope=|error=/);
    }
  });

  it('fit every permission missing at once in a WWW-Authenticate header', () => {
    expect(connectionMissingScopesMessage(MCP_WRITE_SCOPES)).toMatch(HEADER_SAFE);
  });
});

describe('requireDashboardWrite', () => {
  it('hands the tool the dashboard and the user the change is made for', () => {
    expect(requireDashboardWrite(token, 'dash-shop', 'funnels:write')).toEqual({
      userId: 'user-7',
      dashboardId: 'dash-shop',
      siteId: 'site-shop',
      domain: 'shop.example.com',
      role: 'editor',
    });
  });

  it('uses the only dashboard when no dashboardId is given', () => {
    const single = testMcpContext({ dashboards: [SHOP], writeScopes: ['funnels:write'] });

    expect(requireDashboardWrite(single, undefined, 'funnels:write').dashboardId).toBe('dash-shop');
  });

  it('asks for a dashboardId when the credential covers several', () => {
    expect(() => requireDashboardWrite(token, undefined, 'funnels:write')).toThrow(DASHBOARD_ID_REQUIRED);
  });

  it('checks the scope before the dashboard, so a missing scope reveals nothing about dashboards', () => {
    const refused = refusal(() => requireDashboardWrite(token, 'dash-unknown', 'annotations:write'));

    expect(refused.message).toBe(tokenMissingScopeMessage('annotations:write'));
    expect(refused.reason).toBe('missing_scope');
  });

  it('refuses a dashboard the credential was not granted', () => {
    expect(() => requireDashboardWrite(token, 'dash-unknown', 'funnels:write')).toThrow(DASHBOARD_NOT_FOUND);
  });

  it('refuses a dashboard whose AI access is off', () => {
    const blogOff = testMcpContext({
      dashboards: [SHOP],
      aiAccessDisabledDashboardIds: ['dash-blog'],
      writeScopes: ['funnels:write'],
    });

    expect(() => requireDashboardWrite(blogOff, 'dash-blog', 'funnels:write')).toThrow(AI_ACCESS_DISABLED);
  });

  it('refuses a viewer by default for the role, and names the role that may make the change', () => {
    const refused = refusal(() => requireDashboardWrite(token, 'dash-blog', 'funnels:write'));

    expect(refused.message).toBe(
      "Your role on blog.example.com is Viewer, which can't create funnels. An owner or admin can make you an Editor.",
    );
    expect(refused.reason).toBe('role');
  });

  it('applies the role requirement a tool asks for', () => {
    const editor = testMcpContext({ dashboards: [SHOP], writeScopes: ['errors:write'] });

    expect(() =>
      requireDashboardWrite(editor, 'dash-shop', 'errors:write', { permission: 'canPublishStatusPages' }),
    ).toThrow(
      "Your role on shop.example.com is Editor, which can't change error status. An owner or admin can make you an Admin.",
    );
  });
});

describe('roleRefusalMessage', () => {
  it('names no role to ask for when none may make the change', () => {
    expect(roleRefusalMessage('shop.example.com', 'editor', 'funnels:write', { allowedRoles: [] })).toBe(
      "Your role on shop.example.com is Editor, which can't create funnels.",
    );
  });
});

describe('missingWriteScopes', () => {
  const WRITE_TOOL_SCOPES: ReadonlyMap<string, McpWriteScope> = new Map<string, McpWriteScope>([
    ['create_funnel', 'funnels:write'],
    ['add_annotation', 'annotations:write'],
    ['set_error_status', 'errors:write'],
  ]);

  const call = (name: string, id = 1) => ({
    jsonrpc: '2.0',
    id,
    method: 'tools/call',
    params: { name, arguments: {} },
  });

  it('names the scope a write call needs and the credential lacks', () => {
    expect(missingWriteScopes(connection, WRITE_TOOL_SCOPES, [call('add_annotation')])).toEqual([
      'annotations:write',
    ]);
  });

  it('needs nothing for a write the credential holds', () => {
    expect(missingWriteScopes(connection, WRITE_TOOL_SCOPES, [call('create_funnel')])).toEqual([]);
  });

  it('needs nothing for read tools, unknown tools, other methods or no messages', () => {
    for (const message of [call('query'), call('no_such_tool'), { jsonrpc: '2.0', id: 1, method: 'tools/list' }]) {
      expect(missingWriteScopes(connection, WRITE_TOOL_SCOPES, [message])).toEqual([]);
    }
    expect(missingWriteScopes(connection, WRITE_TOOL_SCOPES, [])).toEqual([]);
  });

  it('collects the scopes of every call in a batch, each once and in registry order', () => {
    const batch = [
      call('set_error_status', 1),
      call('create_funnel', 2),
      call('add_annotation', 3),
      call('set_error_status', 4),
    ];

    expect(missingWriteScopes(connection, WRITE_TOOL_SCOPES, batch)).toEqual([
      'annotations:write',
      'errors:write',
    ]);
  });

  it('needs nothing while no write tool is registered', () => {
    expect(missingWriteScopes(connection, new Map(), [call('add_annotation')])).toEqual([]);
  });
});
