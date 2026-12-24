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
  findHeatmapCapturePaths: vi.fn(),
  findHeatmapCaptures: vi.fn(),
}));
vi.mock('@/repositories/heatmapCaptureSnapshots.repository', () => ({ captureSnapshotStoreFor: vi.fn() }));
vi.mock('@/lib/feature-flags', () => ({ isFeatureEnabled: vi.fn() }));
vi.mock('@/lib/billing/capabilityAccess', () => ({
  getDashboardCapabilities: vi.fn(),
  requireCapability: (allowed: boolean, message: string) => {
    if (!allowed) throw new Error(message);
  },
}));

import {
  createHeatmapCaptureLink,
  deleteHeatmapCaptureRow,
  findHeatmapCaptureLocation,
  findHeatmapCapturePaths,
  findHeatmapCaptures,
} from '@/repositories/postgres/heatmapCaptures.repository';
import { captureSnapshotStoreFor } from '@/repositories/heatmapCaptureSnapshots.repository';
import { getDashboardCapabilities } from '@/lib/billing/capabilityAccess';
import { getPlan } from '@/lib/billing/catalog';
import { isFeatureEnabled } from '@/lib/feature-flags';
import type { HeatmapCapture } from '@/entities/analytics/heatmapCaptures.entities';
import type { HeatmapPageRow } from '@/entities/analytics/clickHeatmap.entities';
import {
  canViewHeatmapOfPage,
  createCaptureLink,
  deleteCapture,
  HeatmapCapturesForbiddenError,
  listCapturedPages,
  listCaptures,
  listViewableHeatmapPages,
  openCaptureSnapshot,
} from '@/services/analytics/heatmapCaptures.service';

const createLinkRow = vi.mocked(createHeatmapCaptureLink);
const capturedPaths = vi.mocked(findHeatmapCapturePaths);
const dashboardCapabilities = vi.mocked(getDashboardCapabilities);
const featureEnabled = vi.mocked(isFeatureEnabled);

const ctx: AuthContext = {
  dashboardId: 'dash-1',
  siteId: 'site-1',
  userId: 'user-1',
  role: 'editor',
  isDemo: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  featureEnabled.mockImplementation((flag) => flag === 'isCloud');
  mockEnv.REPLAY_RETENTION_DAYS = 60;
  createLinkRow.mockResolvedValue({ expiresAt: new Date('2030-01-01T00:15:00Z') });
  capturedPaths.mockResolvedValue([]);
  dashboardCapabilities.mockResolvedValue(getPlan('free').capabilities);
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

  it('refuses a public demo view, also on Cloud', async () => {
    const demoCtx: AuthContext = { ...ctx, userId: 'demo', role: 'viewer', isDemo: true };

    await expect(createCaptureLink(demoCtx, { path: '/pricing', device: 'desktop' })).rejects.toThrow(
      HeatmapCapturesForbiddenError,
    );
    expect(createLinkRow).not.toHaveBeenCalled();
  });

  it("refuses a new page once the owner's plan has no heatmap pages left", async () => {
    capturedPaths.mockResolvedValue(['/', '/pricing', '/signup']);

    await expect(createCaptureLink(ctx, { path: '/blog', device: 'mobile' })).rejects.toThrow(
      'capabilities.heatmapPageLimit',
    );
    expect(dashboardCapabilities).toHaveBeenCalledWith('dash-1');
    expect(createLinkRow).not.toHaveBeenCalled();
  });

  it('captures a page that already counts again, also at the limit', async () => {
    capturedPaths.mockResolvedValue(['/', '/pricing', '/signup']);

    await createCaptureLink(ctx, { path: '/pricing', device: 'mobile' });

    expect(createLinkRow).toHaveBeenCalledOnce();
  });

  it('captures any page on a plan without a page limit', async () => {
    dashboardCapabilities.mockResolvedValue(getPlan('enterprise').capabilities);
    capturedPaths.mockResolvedValue(Array.from({ length: 500 }, (_, index) => `/page-${index}`));

    await createCaptureLink(ctx, { path: '/blog', device: 'desktop' });

    expect(createLinkRow).toHaveBeenCalledOnce();
  });
});

describe('listCapturedPages', () => {
  it('counts pages with a capture younger than REPLAY_RETENTION_DAYS', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-28T12:00:00Z'), toFake: ['Date'] });
    capturedPaths.mockResolvedValue(['/pricing']);

    await expect(listCapturedPages(ctx)).resolves.toEqual(['/pricing']);
    expect(capturedPaths).toHaveBeenCalledWith('dash-1', new Date('2026-09-29T12:00:00Z'));
  });

  it('refuses a public demo view, also on Cloud', async () => {
    const demoCtx: AuthContext = { ...ctx, userId: 'demo', role: 'viewer', isDemo: true };

    await expect(listCapturedPages(demoCtx)).rejects.toThrow(HeatmapCapturesForbiddenError);
  });
});

describe('a public demo view', () => {
  const demoCtx: AuthContext = { ...ctx, userId: 'demo', role: 'viewer', isDemo: true };
  const capture: HeatmapCapture = {
    id: 'cap-1',
    dashboardId: 'dash-1',
    path: '/',
    device: 'desktop',
    viewportWidth: 1440,
    documentHeight: 4000,
    sizeBytes: 1000,
    createdAt: new Date('2026-11-28T12:00:00Z'),
    createdById: 'user-1',
    capturedFromUrl: 'https://example.com/',
  };
  const storageKey = 'heatmap-captures/site/site-1/cap-1';

  it("lists the demo's captures on Cloud, without who took them", async () => {
    vi.mocked(findHeatmapCaptures).mockResolvedValue([capture]);

    await expect(listCaptures(demoCtx, { path: '/' })).resolves.toEqual([{ ...capture, createdById: null }]);
    expect(findHeatmapCaptures).toHaveBeenCalledWith('dash-1', { path: '/' }, expect.any(Date));
  });

  it("opens the demo's snapshots on Cloud, within its own site", async () => {
    const get = vi.fn().mockResolvedValue({ body: '[]' });
    vi.mocked(findHeatmapCaptureLocation).mockResolvedValue({
      capturedFromUrl: 'https://example.com/',
      storage: 's3',
      storageKey,
    });
    vi.mocked(captureSnapshotStoreFor).mockReturnValue({ get });

    await expect(openCaptureSnapshot(demoCtx, 'cap-1')).resolves.toEqual({ body: '[]' });
    expect(findHeatmapCaptureLocation).toHaveBeenCalledWith('dash-1', 'cap-1', expect.any(Date));
    expect(get).toHaveBeenCalledWith('site-1', storageKey);
  });

  it('hides captures of the signed-in app, which show who took them', async () => {
    const appCapture = {
      ...capture,
      id: 'cap-2',
      path: '/dashboard/*',
      capturedFromUrl: 'https://example.com/dashboard/a',
    };
    vi.mocked(findHeatmapCaptures).mockResolvedValue([capture, appCapture]);
    vi.mocked(findHeatmapCaptureLocation).mockResolvedValue({ ...appCapture, storage: 's3', storageKey });

    await expect(listCaptures(demoCtx, {})).resolves.toEqual([{ ...capture, createdById: null }]);
    await expect(listCaptures(ctx, {})).resolves.toEqual([capture, appCapture]);
    await expect(openCaptureSnapshot(demoCtx, 'cap-2')).resolves.toBeNull();
    expect(captureSnapshotStoreFor).not.toHaveBeenCalled();
  });

  it('hides a capture taken on a signed-in page that the editor walked to from its own', async () => {
    const walkedAway = {
      ...capture,
      id: 'cap-3',
      path: '/share/*',
      capturedFromUrl: 'https://example.com/dashboards',
    };
    vi.mocked(findHeatmapCaptures).mockResolvedValue([walkedAway]);
    vi.mocked(findHeatmapCaptureLocation).mockResolvedValue({ ...walkedAway, storage: 's3', storageKey });

    await expect(listCaptures(demoCtx, { path: '/share/*' })).resolves.toEqual([]);
    await expect(openCaptureSnapshot(demoCtx, 'cap-3')).resolves.toBeNull();
    expect(captureSnapshotStoreFor).not.toHaveBeenCalled();
  });

  it('offers only the pages it can show a capture of', async () => {
    const pages: HeatmapPageRow[] = ['/', '/pricing', '/dashboard/*', '/features'].map((url) => ({
      url,
      devices: ['desktop'],
    }));
    vi.mocked(findHeatmapCaptures).mockResolvedValue([
      capture,
      { ...capture, id: 'cap-2', path: '/pricing', capturedFromUrl: 'https://example.com/dashboard/a' },
      { ...capture, id: 'cap-3', path: '/dashboard/*' },
    ]);

    await expect(listViewableHeatmapPages(demoCtx, pages)).resolves.toEqual([pages[0]]);
    expect(findHeatmapCaptures).toHaveBeenCalledWith('dash-1', {}, expect.any(Date));
    await expect(listViewableHeatmapPages(ctx, pages)).resolves.toEqual(pages);
    expect(findHeatmapCaptures).toHaveBeenCalledTimes(1);
  });

  it("gets click heatmaps of the site's pages, never of the signed-in app", () => {
    expect(canViewHeatmapOfPage(demoCtx, '/')).toBe(true);
    expect(canViewHeatmapOfPage(demoCtx, '/share/*')).toBe(true);
    expect(canViewHeatmapOfPage(demoCtx, '/dashboard/*/campaign')).toBe(false);
    expect(canViewHeatmapOfPage(demoCtx, '/dashboards')).toBe(false);
    expect(canViewHeatmapOfPage(ctx, '/dashboard/*/campaign')).toBe(true);
  });

  it('sees no captures on a self-hosted instance', async () => {
    featureEnabled.mockReturnValue(false);
    vi.mocked(findHeatmapCaptures).mockResolvedValue([capture]);
    vi.mocked(findHeatmapCaptureLocation).mockResolvedValue({ ...capture, storage: 's3', storageKey });

    await expect(listCaptures(demoCtx, { path: '/' })).resolves.toEqual([]);
    await expect(listViewableHeatmapPages(demoCtx, [{ url: '/', devices: ['desktop'] }])).resolves.toEqual([]);
    await expect(openCaptureSnapshot(demoCtx, 'cap-1')).resolves.toBeNull();
    expect(canViewHeatmapOfPage(demoCtx, '/')).toBe(false);
    expect(captureSnapshotStoreFor).not.toHaveBeenCalled();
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
