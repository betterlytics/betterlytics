import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';

const prismaMock = vi.hoisted(() => ({
  mcpAuditLog: { createMany: vi.fn(), findMany: vi.fn(), count: vi.fn(), deleteMany: vi.fn() },
}));

vi.mock('@/lib/postgres', () => ({ default: prismaMock }));

import {
  createMcpAuditLogEntries,
  deleteMcpAuditLogEntriesBefore,
  listMcpAuditLogEntries,
} from '@/repositories/postgres/mcpAuditLog.repository';
import type { McpAuditRecord } from '@/entities/dashboard/mcpAuditLog.entities';

const RECORD: McpAuditRecord = {
  userId: 'user-1',
  credentialKind: 'token',
  credentialId: 'mcp-token:token-1',
  credentialName: 'Laptop',
  clientTrust: null,
  dashboardId: 'dash-1',
  domain: 'shop.example.com',
  tool: 'query',
  access: 'read',
  outcome: 'success',
  refusalReason: null,
  error: null,
  internalError: false,
  durationMs: 12,
  args: { timeRange: '7d' },
  result: null,
  userAgent: 'claude-code/2.1.0',
  traceId: null,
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

describe('deleteMcpAuditLogEntriesBefore', () => {
  it('deletes the rows of one access older than the cutoff and counts them', async () => {
    prismaMock.mcpAuditLog.deleteMany.mockResolvedValue({ count: 3 });
    const before = new Date('2026-09-15T03:30:00Z');

    expect(await deleteMcpAuditLogEntriesBefore('unknown', before)).toBe(3);
    expect(prismaMock.mcpAuditLog.deleteMany).toHaveBeenCalledWith({
      where: { access: 'unknown', createdAt: { lt: before } },
    });
  });
});

describe('listMcpAuditLogEntries', () => {
  it.each([
    ['all', {}],
    ['reads', { access: 'read' }],
    ['writes', { access: 'write' }],
    ['unknown', { access: 'unknown' }],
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
