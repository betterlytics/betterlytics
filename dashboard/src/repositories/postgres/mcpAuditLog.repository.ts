import 'server-only';

import { Prisma, type McpToolAccess } from '@prisma/client';
import prisma from '@/lib/postgres';
import {
  McpActivityEntrySchema,
  type McpActivityEntry,
  type McpActivityFilter,
  type McpActivityQuery,
  type McpAuditRecord,
} from '@/entities/dashboard/mcpAuditLog.entities';
import { ADMIN_PAGE_SIZE } from '@/constants/admin';

const FILTER_WHERE: Record<McpActivityFilter, Prisma.McpAuditLogWhereInput> = {
  all: {},
  reads: { access: 'read' },
  writes: { access: 'write' },
  unknown: { access: 'unknown' },
  refusals: { outcome: 'refused' },
};

export async function createMcpAuditLogEntries(records: McpAuditRecord[]): Promise<void> {
  await prisma.mcpAuditLog.createMany({
    data: records.map((record) => ({ ...record, result: record.result ?? Prisma.DbNull })),
  });
}

export async function listMcpAuditLogEntries(
  query: McpActivityQuery,
): Promise<{ entries: McpActivityEntry[]; total: number }> {
  const where: Prisma.McpAuditLogWhereInput = {
    ...FILTER_WHERE[query.filter],
    ...(query.search && { user: { email: { contains: query.search, mode: 'insensitive' } } }),
  };

  const [rows, total] = await Promise.all([
    prisma.mcpAuditLog.findMany({
      where,
      include: { user: { select: { email: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: ADMIN_PAGE_SIZE,
      skip: (query.page - 1) * ADMIN_PAGE_SIZE,
    }),
    prisma.mcpAuditLog.count({ where }),
  ]);

  return {
    entries: rows.map(({ user, ...row }) => McpActivityEntrySchema.parse({ ...row, userEmail: user.email })),
    total,
  };
}

export async function deleteMcpAuditLogEntriesBefore(access: McpToolAccess, before: Date): Promise<number> {
  const { count } = await prisma.mcpAuditLog.deleteMany({ where: { access, createdAt: { lt: before } } });
  return count;
}
