import { describe, it, expect, vi } from 'vitest';

vi.mock('@/repositories/postgres/mcpAuditLog.repository', () => ({
  deleteMcpAuditLogEntriesBefore: vi.fn(async (access: string) => (access === 'read' ? 40 : 2)),
}));

import { deleteMcpAuditLogEntriesBefore } from '@/repositories/postgres/mcpAuditLog.repository';
import { pruneMcpAuditLog } from './mcp-audit-log-prune.job';

describe('pruneMcpAuditLog', () => {
  it('deletes reads older than 90 days and writes older than 12 months', async () => {
    await expect(pruneMcpAuditLog(new Date('2026-12-14T03:30:00Z'))).resolves.toEqual({ reads: 40, writes: 2 });

    expect(deleteMcpAuditLogEntriesBefore).toHaveBeenCalledWith('read', new Date('2026-09-15T03:30:00Z'));
    expect(deleteMcpAuditLogEntriesBefore).toHaveBeenCalledWith('write', new Date('2025-12-14T03:30:00Z'));
  });
});
