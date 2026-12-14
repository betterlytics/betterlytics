import { describe, it, expect } from 'vitest';
import {
  isMcpWriteScope,
  MCP_READ_SCOPE,
  MCP_WRITE_SCOPE_DEFINITIONS,
  MCP_WRITE_SCOPES,
  TOKEN_WRITE_SCOPES,
  writeScopesIn,
} from '@/mcp/auth/scopes';

describe('write scope registry', () => {
  it('names each write scope after the family it changes', () => {
    for (const scope of MCP_WRITE_SCOPES) {
      expect(scope).toMatch(/^[a-z]+:(write|create)$/);
      expect(MCP_WRITE_SCOPE_DEFINITIONS[scope].label.length).toBeGreaterThan(0);
      expect(MCP_WRITE_SCOPE_DEFINITIONS[scope].description).toMatch(/\.$/);
    }
    expect(MCP_WRITE_SCOPES).not.toContain(MCP_READ_SCOPE);
  });

  it('lets tokens hold every write scope but creating dashboards', () => {
    expect(TOKEN_WRITE_SCOPES).toEqual(MCP_WRITE_SCOPES.filter((scope) => scope !== 'dashboards:create'));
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
