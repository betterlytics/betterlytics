import { describe, it, expect, vi } from 'vitest';
import en from '../../../messages/en.json';

// The write tools are read for their scopes; the services behind them are never reached
vi.mock('@/lib/env', () => ({ env: {} }));
vi.mock('@/services/analytics/funnels.service', () => ({}));
vi.mock('@/services/analytics/errors.service', () => ({}));
vi.mock('@/services/dashboard/annotations.service', () => ({}));

import {
  groupWriteScopes,
  isMcpWriteScope,
  MCP_OAUTH_SCOPES,
  MCP_READ_SCOPE,
  MCP_WRITE_SCOPE_DEFINITIONS,
  MCP_WRITE_SCOPES,
  OFFERED_WRITE_SCOPES,
  TOKEN_WRITE_SCOPES,
  writeScopesIn,
} from '@/mcp/auth/scopes';
import { WRITE_TOOLS } from '@/mcp/tools/write';

describe('write scope registry', () => {
  it('names each write scope after the family it changes', () => {
    for (const scope of MCP_WRITE_SCOPES) {
      expect(scope).toMatch(/^[a-z]+:(write|create)$/);
    }
    expect(MCP_WRITE_SCOPES).not.toContain(MCP_READ_SCOPE);
  });

  it('labels each write scope in the English UI with the name tool errors give it', () => {
    for (const scope of MCP_WRITE_SCOPES) {
      const label = MCP_WRITE_SCOPE_DEFINITIONS[scope].label;
      expect(en.public.auth.consent.permissions.writeScopes[scope].label).toBe(label);
      expect(en.components.userSettings.aiAccess.writeScopes[scope].label).toBe(label);
    }
  });

  it('offers exactly the write scopes some write tool needs', () => {
    expect(OFFERED_WRITE_SCOPES).toEqual(writeScopesIn(WRITE_TOOLS.map((tool) => tool.scope)));
  });

  it('lets tokens hold every write scope but creating dashboards', () => {
    expect(TOKEN_WRITE_SCOPES).toEqual(MCP_WRITE_SCOPES.filter((scope) => scope !== 'dashboards:create'));
  });

  it('lets OAuth clients ask for reading, every write scope and refresh tokens', () => {
    expect(MCP_OAUTH_SCOPES).toEqual(['dashboards:read', ...MCP_WRITE_SCOPES, 'offline_access']);
  });

  it('recognises only registered write scopes', () => {
    expect(isMcpWriteScope('funnels:write')).toBe(true);
    expect(isMcpWriteScope(MCP_READ_SCOPE)).toBe(false);
    expect(isMcpWriteScope('offline_access')).toBe(false);
  });
});

describe('writeScopesIn', () => {
  it('keeps the write scopes, each once and in registry order', () => {
    expect(
      writeScopesIn([
        'errors:write',
        'dashboards:read',
        'funnels:write',
        'unknown:write',
        'errors:write',
        'offline_access',
      ]),
    ).toEqual(['funnels:write', 'errors:write']);
  });
});

describe('groupWriteScopes', () => {
  it('lists the changes inside dashboards as one group, then the scopes in no group as plain rows', () => {
    expect(groupWriteScopes(MCP_WRITE_SCOPES)).toEqual([
      { kind: 'group', group: 'inside', scopes: ['funnels:write', 'annotations:write', 'errors:write'] },
      { kind: 'scope', scope: 'dashboards:create' },
    ]);
  });

  it('shows a group of one as a plain row and leaves out an empty group', () => {
    expect(groupWriteScopes(TOKEN_WRITE_SCOPES)).toEqual([
      { kind: 'group', group: 'inside', scopes: ['funnels:write', 'annotations:write', 'errors:write'] },
    ]);
    expect(groupWriteScopes(['annotations:write'])).toEqual([{ kind: 'scope', scope: 'annotations:write' }]);
    expect(groupWriteScopes(['dashboards:create'])).toEqual([{ kind: 'scope', scope: 'dashboards:create' }]);
    expect(groupWriteScopes([])).toEqual([]);
  });
});
