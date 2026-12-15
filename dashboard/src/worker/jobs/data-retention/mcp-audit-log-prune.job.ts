import { MCP_AUDIT_RETENTION } from '@/entities/dashboard/mcpAuditLog.entities';
import { deleteMcpAuditLogEntriesBefore } from '@/repositories/postgres/mcpAuditLog.repository';
import type { Job } from '@/worker/jobs/types';
import { mcpAuditLogPruneJobDefinition } from '@/worker/jobs/definitions';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Deletes the MCP tool calls past retention: reads after 90 days, writes after 12 months. */
export async function pruneMcpAuditLog(now: Date): Promise<{ reads: number; writes: number }> {
  const readCutoff = new Date(now.getTime() - MCP_AUDIT_RETENTION.readDays * DAY_MS);
  const writeCutoff = new Date(now);
  writeCutoff.setUTCMonth(writeCutoff.getUTCMonth() - MCP_AUDIT_RETENTION.writeMonths);

  const reads = await deleteMcpAuditLogEntriesBefore('read', readCutoff);
  const writes = await deleteMcpAuditLogEntriesBefore('write', writeCutoff);
  return { reads, writes };
}

export const mcpAuditLogPruneJob: Job = {
  ...mcpAuditLogPruneJobDefinition,
  runOnStart: false,
  handler: async () => {
    const deleted = await pruneMcpAuditLog(new Date());
    console.info({ job: 'mcp-audit-log-prune', ...deleted });
  },
};
