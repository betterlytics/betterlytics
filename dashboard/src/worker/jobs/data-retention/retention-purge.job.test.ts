import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockWorkerEnv = vi.hoisted(() => ({ REPLAY_RETENTION_DAYS: 60 }));
vi.mock('@/lib/env/worker.env', () => ({ workerEnv: mockWorkerEnv }));
vi.mock('@/worker/workerClickhouse', () => ({ getWorkerClickHouseClient: vi.fn() }));
vi.mock('@/repositories/postgres/dashboardSettings.repository', () => ({ findRetentionPurgeCandidates: vi.fn() }));
vi.mock('@/repositories/postgres/heatmapCaptures.repository', () => ({
  deleteExpiredHeatmapCaptures: vi.fn(),
  deleteSurplusHeatmapCaptures: vi.fn(),
}));

import {
  deleteExpiredHeatmapCaptures,
  deleteSurplusHeatmapCaptures,
} from '@/repositories/postgres/heatmapCaptures.repository';
import { purgeHeatmapCaptures } from './retention-purge.job';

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
