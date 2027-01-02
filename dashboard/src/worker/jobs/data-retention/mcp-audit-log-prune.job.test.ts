import { describe, it, expect, vi } from 'vitest';

const COUNTS: Record<string, number> = { read: 40, unknown: 3, write: 2 };

vi.mock('@/repositories/postgres/mcpAuditLog.repository', () => ({
  deleteMcpAuditLogEntriesBefore: vi.fn(async (access: string) => COUNTS[access]),
}));

import { deleteMcpAuditLogEntriesBefore } from '@/repositories/postgres/mcpAuditLog.repository';
import { pruneMcpAuditLog } from './mcp-audit-log-prune.job';

describe('pruneMcpAuditLog', () => {
  it('deletes reads and calls to unknown tools older than 90 days, and writes older than 12 months', async () => {
    await expect(pruneMcpAuditLog(new Date('2026-12-14T03:30:00Z'))).resolves.toEqual(COUNTS);

    expect(deleteMcpAuditLogEntriesBefore).toHaveBeenCalledWith('read', new Date('2026-09-15T03:30:00Z'));
    expect(deleteMcpAuditLogEntriesBefore).toHaveBeenCalledWith('unknown', new Date('2026-09-15T03:30:00Z'));
    expect(deleteMcpAuditLogEntriesBefore).toHaveBeenCalledWith('write', new Date('2025-12-14T03:30:00Z'));
  });
});
