import 'server-only';

import type { McpActivityQuery } from '@/entities/dashboard/mcpAuditLog.entities';
import { listMcpAuditLogEntries } from '@/repositories/postgres/mcpAuditLog.repository';
import { ADMIN_PAGE_SIZE } from '@/constants/admin';

export async function getMcpActivity(query: McpActivityQuery) {
  const { entries, total } = await listMcpAuditLogEntries(query);
  return {
    entries,
    total,
    page: query.page,
    pageSize: ADMIN_PAGE_SIZE,
    totalPages: Math.ceil(total / ADMIN_PAGE_SIZE),
  };
}
