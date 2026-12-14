import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';

const prismaMock = vi.hoisted(() => ({
  mcpAuditLog: { createMany: vi.fn(), findMany: vi.fn(), count: vi.fn(), deleteMany: vi.fn() },
  mcpToken: { findUnique: vi.fn() },
  oauthConsent: { findUnique: vi.fn() },
}));

vi.mock('@/lib/postgres', () => ({ default: prismaMock }));

import {
  createMcpAuditLogEntries,
  findMcpCredentialName,
  listMcpAuditLogEntries,
} from '@/repositories/postgres/mcpAuditLog.repository';
import type { McpAuditRecord } from '@/entities/dashboard/mcpAuditLog.entities';

const RECORD: McpAuditRecord = {
  userId: 'user-1',
  credentialKind: 'token',
  credentialId: 'mcp-token:token-1',
  credentialName: 'Laptop',
  dashboardId: 'dash-1',
  domain: 'shop.example.com',
  tool: 'query',
  access: 'read',
  outcome: 'success',
  refusalReason: null,
  error: null,
  durationMs: 12,
  args: { timeRange: '7d' },
  result: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.mcpAuditLog.findMany.mockResolvedValue([]);
  prismaMock.mcpAuditLog.count.mockResolvedValue(0);
});

describe('createMcpAuditLogEntries', () => {
  it('stores no result as SQL null', async () => {
    await createMcpAuditLogEntries([RECORD, { ...RECORD, access: 'write', result: { id: 'f-1' } }]);

    expect(prismaMock.mcpAuditLog.createMany).toHaveBeenCalledWith({
      data: [
        { ...RECORD, result: Prisma.DbNull },
        { ...RECORD, access: 'write', result: { id: 'f-1' } },
      ],
    });
  });
});

describe('findMcpCredentialName', () => {
  it("reads a token's name, and a connection's from its client", async () => {
    prismaMock.mcpToken.findUnique.mockResolvedValue({ name: 'Laptop' });
    prismaMock.oauthConsent.findUnique.mockResolvedValue({ client: { name: 'Claude' } });

    expect(await findMcpCredentialName('token', 'token-1')).toBe('Laptop');
    expect(await findMcpCredentialName('oauth', 'consent-1')).toBe('Claude');
    expect(prismaMock.oauthConsent.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'consent-1' } }),
    );
  });

  it('gives none for a credential that is gone', async () => {
    prismaMock.mcpToken.findUnique.mockResolvedValue(null);

    expect(await findMcpCredentialName('token', 'token-gone')).toBeNull();
  });
});

describe('listMcpAuditLogEntries', () => {
  it.each([
    ['all', {}],
    ['reads', { access: 'read' }],
    ['writes', { access: 'write' }],
    ['refusals', { outcome: 'refused' }],
  ] as const)('filters %s, newest first', async (filter, where) => {
    await listMcpAuditLogEntries({ filter, page: 2 });

    expect(prismaMock.mcpAuditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: 50, take: 50 }),
    );
    expect(prismaMock.mcpAuditLog.count).toHaveBeenCalledWith({ where });
  });

  it("searches the user's email and returns it with each entry", async () => {
    prismaMock.mcpAuditLog.findMany.mockResolvedValue([
      { ...RECORD, id: 'log-1', createdAt: new Date(), user: { email: 'ana@example.com' } },
    ]);
    prismaMock.mcpAuditLog.count.mockResolvedValue(1);

    const { entries, total } = await listMcpAuditLogEntries({ filter: 'writes', search: 'ANA', page: 1 });

    expect(prismaMock.mcpAuditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { access: 'write', user: { email: { contains: 'ANA', mode: 'insensitive' } } },
      }),
    );
    expect(total).toBe(1);
    expect(entries[0]).toMatchObject({ id: 'log-1', userEmail: 'ana@example.com', tool: 'query' });
  });
});
