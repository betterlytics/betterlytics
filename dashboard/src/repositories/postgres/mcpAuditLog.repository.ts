import 'server-only';

import { Prisma, type McpCredentialKind, type McpToolAccess } from '@prisma/client';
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
  refusals: { outcome: 'refused' },
};

export async function createMcpAuditLogEntries(records: McpAuditRecord[]): Promise<void> {
  await prisma.mcpAuditLog.createMany({
    data: records.map((record) => ({ ...record, result: record.result ?? Prisma.DbNull })),
  });
}

/** The personal token's name, or the name the connection's client registered with. */
export async function findMcpCredentialName(kind: McpCredentialKind, id: string): Promise<string | null> {
  if (kind === 'token') {
    const token = await prisma.mcpToken.findUnique({ where: { id }, select: { name: true } });
    return token?.name ?? null;
  }
  const consent = await prisma.oauthConsent.findUnique({
    where: { id },
    select: { client: { select: { name: true } } },
  });
  return consent?.client.name ?? null;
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
