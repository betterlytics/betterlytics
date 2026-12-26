import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockWorkerEnv = vi.hoisted(() => ({ REPLAY_RETENTION_DAYS: 60 }));
vi.mock('@/lib/env/worker.env', () => ({ workerEnv: mockWorkerEnv }));
const command = vi.hoisted(() => vi.fn(async (_sql: string, _options: { params: Record<string, unknown> }) => {}));
vi.mock('@/worker/workerClickhouse', () => ({ getWorkerClickHouseClient: () => ({ command }) }));
vi.mock('@/repositories/postgres/dashboardSettings.repository', () => ({ findRetentionPurgeCandidates: vi.fn() }));
vi.mock('@/repositories/postgres/heatmapCaptures.repository', () => ({
  deleteExpiredHeatmapCaptures: vi.fn(),
  deleteSurplusHeatmapCaptures: vi.fn(),
}));

import {
  deleteExpiredHeatmapCaptures,
  deleteSurplusHeatmapCaptures,
} from '@/repositories/postgres/heatmapCaptures.repository';
import { findRetentionPurgeCandidates } from '@/repositories/postgres/dashboardSettings.repository';
import { purgeHeatmapCaptures, retentionPurgeJob } from './retention-purge.job';

const now = new Date('2026-11-28T02:00:00Z');

beforeEach(() => {
  vi.clearAllMocks();
  mockWorkerEnv.REPLAY_RETENTION_DAYS = 60;
  vi.mocked(deleteExpiredHeatmapCaptures).mockResolvedValue(3);
  vi.mocked(deleteSurplusHeatmapCaptures).mockResolvedValue(2);
});

describe('purgeHeatmapCaptures', () => {
  it('deletes captures older than REPLAY_RETENTION_DAYS and those past the kept number', async () => {
    await expect(purgeHeatmapCaptures(now)).resolves.toEqual({ expired: 3, surplus: 2 });

    expect(deleteExpiredHeatmapCaptures).toHaveBeenCalledWith(new Date('2026-09-29T02:00:00Z'));
    expect(deleteSurplusHeatmapCaptures).toHaveBeenCalled();
  });

  it.each([0, -1])('keeps captures of any age when REPLAY_RETENTION_DAYS is %i', async (days) => {
    mockWorkerEnv.REPLAY_RETENTION_DAYS = days;

    await expect(purgeHeatmapCaptures(now)).resolves.toEqual({ expired: 0, surplus: 2 });

    expect(deleteExpiredHeatmapCaptures).not.toHaveBeenCalled();
    expect(deleteSurplusHeatmapCaptures).toHaveBeenCalled();
  });
});

describe('retentionPurgeJob', () => {
  const YEAR = 365;
  const dashboard = (siteId: string, ageInDays: number, hasPayments: boolean) => ({
    siteId,
    createdAt: new Date(now.getTime() - ageInDays * 24 * 60 * 60 * 1000),
    hasPayments,
    dataRetentionDays: YEAR,
    retentionGraceUntil: null,
    retentionGraceRestoreDays: null,
  });

  it('skips dashboards that are younger than what they keep, unless they imported older payments', async () => {
    vi.useFakeTimers({ now });
    vi.mocked(findRetentionPurgeCandidates).mockResolvedValue([
      dashboard('old', 400, false),
      dashboard('young', 30, false),
      dashboard('young-with-payments', 30, true),
    ]);
    await retentionPurgeJob.handler(undefined);
    vi.useRealTimers();

    const deletes = command.mock.calls.filter(([sql]) => sql.includes('DELETE FROM analytics.payments'));
    expect(deletes).toHaveLength(1);
    expect(deletes[0][1].params).toEqual({
      siteIds: ['old', 'young-with-payments'],
      cutoff: Math.floor(now.getTime() / 1000) - YEAR * 24 * 60 * 60,
    });
  });
});
