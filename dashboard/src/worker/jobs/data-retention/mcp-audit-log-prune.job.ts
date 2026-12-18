import type { McpToolAccess } from '@prisma/client';
import { MCP_AUDIT_RETENTION } from '@/entities/dashboard/mcpAuditLog.entities';
import { deleteMcpAuditLogEntriesBefore } from '@/repositories/postgres/mcpAuditLog.repository';
import type { Job } from '@/worker/jobs/types';
import { mcpAuditLogPruneJobDefinition } from '@/worker/jobs/definitions';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Deletes the MCP tool calls past retention: writes after 12 months, the others after 90 days. */
export async function pruneMcpAuditLog(now: Date): Promise<Record<McpToolAccess, number>> {
  const readCutoff = new Date(now.getTime() - MCP_AUDIT_RETENTION.readDays * DAY_MS);
  const writeCutoff = new Date(now);
  writeCutoff.setUTCMonth(writeCutoff.getUTCMonth() - MCP_AUDIT_RETENTION.writeMonths);

  return {
    read: await deleteMcpAuditLogEntriesBefore('read', readCutoff),
    unknown: await deleteMcpAuditLogEntriesBefore('unknown', readCutoff),
    write: await deleteMcpAuditLogEntriesBefore('write', writeCutoff),
  };
}

export const mcpAuditLogPruneJob: Job = {
  ...mcpAuditLogPruneJobDefinition,
  runOnStart: false,
  handler: async () => {
    const deleted = await pruneMcpAuditLog(new Date());
    console.info({ job: 'mcp-audit-log-prune', ...deleted });
  },
};
