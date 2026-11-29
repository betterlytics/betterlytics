import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AuthContext } from '@/entities/auth/authContext.entities';

vi.mock('next-intl/server', () => ({ getTranslations: vi.fn(async () => (key: string) => key) }));
const mockEnv = vi.hoisted(() => ({ DEMO_DASHBOARD_ID: 'dash-1', REPLAY_RETENTION_DAYS: 60 }));
vi.mock('@/lib/env', () => ({
  env: mockEnv,
  replayStorage: 'clickhouse',
  s3Env: { enabled: false, bucket: undefined },
}));
vi.mock('@/repositories/postgres/heatmapCaptures.repository', () => ({
  createHeatmapCaptureLink: vi.fn(),
  deleteHeatmapCaptureRow: vi.fn(),
  findHeatmapCaptureLocation: vi.fn(),
  findHeatmapCaptures: vi.fn(),
}));
vi.mock('@/repositories/heatmapCaptureSnapshots.repository', () => ({ captureSnapshotStoreFor: vi.fn() }));

import {
  createHeatmapCaptureLink,
  deleteHeatmapCaptureRow,
  findHeatmapCaptureLocation,
  findHeatmapCaptures,
} from '@/repositories/postgres/heatmapCaptures.repository';
import { captureSnapshotStoreFor } from '@/repositories/heatmapCaptureSnapshots.repository';
import {
  createCaptureLink,
  deleteCapture,
  HeatmapCapturesForbiddenError,
  listCaptures,
  openCaptureSnapshot,
} from '@/services/analytics/heatmapCaptures.service';

const createLinkRow = vi.mocked(createHeatmapCaptureLink);

const ctx: AuthContext = {
  dashboardId: 'dash-1',
  siteId: 'site-1',
  userId: 'user-1',
  role: 'editor',
  isDemo: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  mockEnv.REPLAY_RETENTION_DAYS = 60;
  createLinkRow.mockResolvedValue({ expiresAt: new Date('2030-01-01T00:15:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createCaptureLink', () => {
  it.each(['/pricing', '/profile/*/posts'])('stores a link for %s, storing only the token hash', async (path) => {
    const { token } = await createCaptureLink(ctx, { path, device: 'desktop' });

    expect(token).toMatch(/^bhc_site-1\.[\w-]{43}$/);
    expect(createLinkRow).toHaveBeenCalledWith(
      'dash-1',
      'user-1',
      { path, device: 'desktop' },
      expect.any(String),
    );
    expect(createLinkRow.mock.calls[0][3]).not.toBe(token);
  });

  it('refuses a public demo view', async () => {
    const demoCtx: AuthContext = { ...ctx, userId: 'demo', role: 'viewer', isDemo: true };

    await expect(createCaptureLink(demoCtx, { path: '/pricing', device: 'desktop' })).rejects.toThrow(
      HeatmapCapturesForbiddenError,
    );
    expect(createLinkRow).not.toHaveBeenCalled();
  });
});

describe('capture expiry', () => {
  const now = new Date('2026-11-28T12:00:00Z');
  const sixtyDaysAgo = new Date('2026-09-29T12:00:00Z');

  beforeEach(() => {
    vi.useFakeTimers({ now, toFake: ['Date'] });
    vi.mocked(findHeatmapCaptures).mockResolvedValue([]);
    vi.mocked(findHeatmapCaptureLocation).mockResolvedValue(null);
  });

  it('lists captures younger than REPLAY_RETENTION_DAYS', async () => {
    await listCaptures(ctx, { path: '/pricing' });

    expect(findHeatmapCaptures).toHaveBeenCalledWith('dash-1', { path: '/pricing' }, sixtyDaysAgo);
  });

  it('lists captures of any age when REPLAY_RETENTION_DAYS is 0 or less', async () => {
    mockEnv.REPLAY_RETENTION_DAYS = -1;

    await listCaptures(ctx, { path: '/pricing' });

    expect(findHeatmapCaptures).toHaveBeenCalledWith('dash-1', { path: '/pricing' }, undefined);
  });

  it('opens no snapshot for an expired capture', async () => {
    await expect(openCaptureSnapshot(ctx, 'cap-1')).resolves.toBeNull();

    expect(findHeatmapCaptureLocation).toHaveBeenCalledWith('dash-1', 'cap-1', sixtyDaysAgo);
    expect(captureSnapshotStoreFor).not.toHaveBeenCalled();
  });
});

describe('deleteCapture', () => {
  it('deletes only the row and leaves the snapshot to expire in its store', async () => {
    await deleteCapture(ctx, 'cap-1');

    expect(deleteHeatmapCaptureRow).toHaveBeenCalledWith('dash-1', 'cap-1');
    expect(captureSnapshotStoreFor).not.toHaveBeenCalled();
  });
});
