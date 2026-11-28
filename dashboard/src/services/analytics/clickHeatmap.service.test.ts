import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getCaptureOrigin, getHeatmapBackground } from './clickHeatmap.service';
import { getMostVisitedHost } from '@/repositories/clickhouse/clickHeatmap.repository';
import { findLatestReplaySnapshot } from '@/repositories/clickhouse/replaySnapshots.repository';
import { findDashboardById } from '@/repositories/postgres/dashboard.repository';
import { findHeatmapCaptureAddressSources } from '@/repositories/postgres/heatmapCaptures.repository';
import type { BASiteQuery } from '@/entities/analytics/analyticsQuery.entities';

vi.mock('@/repositories/clickhouse/clickHeatmap.repository', () => ({
  getHeatmapClickAnchors: vi.fn(),
  getHeatmapPages: vi.fn(),
  getMostVisitedHost: vi.fn(),
  hasHeatmapClicks: vi.fn(),
}));

vi.mock('@/repositories/clickhouse/replaySnapshots.repository', () => ({
  findLatestReplaySnapshot: vi.fn(),
}));

vi.mock('@/repositories/postgres/dashboard.repository', () => ({
  findDashboardById: vi.fn(),
}));

vi.mock('@/repositories/postgres/heatmapCaptures.repository', () => ({
  findHeatmapCaptureAddressSources: vi.fn(),
}));

const mockEnv = vi.hoisted(() => ({ IS_DEVELOPMENT: false, PUBLIC_BASE_URL: 'http://run-3.localhost:3020' }));
vi.mock('@/lib/env', () => ({ env: mockEnv }));

const siteQuery = { siteId: 'test-site' } as unknown as BASiteQuery;

beforeEach(() => {
  vi.resetAllMocks();
});

describe('getHeatmapBackground', () => {
  it("uses a visitor's replay snapshot of the page on that device", async () => {
    const snapshot = {
      sessionId: '42',
      filename: '1755600020000-abc123-0001.json',
      snapshotMs: 1755600005000,
      viewportWidth: 1263,
      viewportHeight: 900,
      recordedAtMs: 1755600005000,
    };
    vi.mocked(findLatestReplaySnapshot).mockResolvedValue(snapshot);

    await expect(getHeatmapBackground(siteQuery, '/pricing', 'desktop')).resolves.toEqual({
      kind: 'replay',
      snapshot,
    });
    expect(findLatestReplaySnapshot).toHaveBeenCalledWith(siteQuery, '/pricing', 'desktop');
  });

  it('has no background without a snapshot', async () => {
    vi.mocked(findLatestReplaySnapshot).mockResolvedValue(null);

    await expect(getHeatmapBackground(siteQuery, '/pricing', 'mobile')).resolves.toEqual({ kind: 'none' });
  });
});

describe('getCaptureOrigin', () => {
  const dashboard = (domain: string) => ({ domain }) as Awaited<ReturnType<typeof findDashboardById>>;

  beforeEach(() => {
    vi.mocked(findHeatmapCaptureAddressSources).mockResolvedValue([]);
  });

  it('opens the host most visitors used, over https', async () => {
    vi.mocked(getMostVisitedHost).mockResolvedValue('www.example.com');
    vi.mocked(findDashboardById).mockResolvedValue(dashboard('example.com'));

    await expect(getCaptureOrigin(siteQuery, 'dash', 'me', '/pricing')).resolves.toEqual({
      origin: 'https://www.example.com',
      domain: 'example.com',
      address: 'https://www.example.com/pricing',
    });
    expect(getMostVisitedHost).toHaveBeenCalledWith(siteQuery, '/pricing', 'example.com', { anyHost: true });
    expect(findHeatmapCaptureAddressSources).toHaveBeenCalledWith('dash', '/pricing', 'me');
    expect(findHeatmapCaptureAddressSources).toHaveBeenCalledWith('dash', '/pricing');
  });

  it("opens a host off the dashboard's domain when the page is only visited there", async () => {
    vi.mocked(getMostVisitedHost).mockResolvedValue('shop.example.de');
    vi.mocked(findDashboardById).mockResolvedValue(dashboard('example.com'));

    await expect(getCaptureOrigin(siteQuery, 'dash', 'me', '/pricing')).resolves.toEqual({
      origin: 'https://shop.example.de',
      domain: 'example.com',
      address: 'https://shop.example.de/pricing',
    });
  });

  it("falls back to the dashboard's domain, and uses http for local hosts", async () => {
    vi.mocked(getMostVisitedHost).mockResolvedValue(null);
    vi.mocked(findDashboardById).mockResolvedValue(dashboard('shop.localhost'));

    await expect(getCaptureOrigin(siteQuery, 'dash', 'me', '/pricing')).resolves.toEqual({
      origin: 'http://shop.localhost',
      domain: 'shop.localhost',
      address: 'http://shop.localhost/pricing',
    });
  });

  describe('from earlier captures', () => {
    const source = (path: string, capturedFromUrl: string, createdById: string | null = 'other') => ({
      path,
      capturedFromUrl,
      createdById,
    });
    const suggest = async (pagePath: string, sources: ReturnType<typeof source>[]) => {
      vi.mocked(findHeatmapCaptureAddressSources).mockResolvedValue(sources);
      return (await getCaptureOrigin(siteQuery, 'dash', 'me', pagePath)).address;
    };

    beforeEach(() => {
      vi.mocked(getMostVisitedHost).mockResolvedValue('www.example.com');
      vi.mocked(findDashboardById).mockResolvedValue(dashboard('example.com'));
    });

    it('starts from the address the page was captured from last, with its query string', async () => {
      await expect(
        suggest('/profile/*/posts', [
          source('/profile/*/posts', 'https://shop.example.com/profile/b/posts?tab=new'),
          source('/profile/*/posts', 'https://www.example.com/profile/a/posts'),
        ]),
      ).resolves.toBe('https://shop.example.com/profile/b/posts?tab=new');
      await expect(suggest('/profile/*/posts', [])).resolves.toBe('https://www.example.com/profile/*/posts');
    });

    it('fills the wildcards from a page sharing them', async () => {
      await expect(
        suggest('/dashboard/*/referrers', [
          source('/dashboard/*/pages', 'https://app.example.com/dashboard/abc123/pages?tab=new'),
        ]),
      ).resolves.toBe('https://app.example.com/dashboard/abc123/referrers');
    });

    it("prefers the editor's own captures, then the one filling the most wildcards, then the newest", async () => {
      await expect(
        suggest('/dashboard/*/referrers', [
          source('/dashboard/*/referrers', 'https://app.example.com/dashboard/theirs/referrers'),
          source('/dashboard/*', 'https://app.example.com/dashboard/mine', 'me'),
          source('/dashboard/*/pages', 'https://app.example.com/dashboard/older/pages', 'me'),
        ]),
      ).resolves.toBe('https://app.example.com/dashboard/mine/referrers');
      await expect(
        suggest('/org/*/project/*/settings', [
          source('/org/*/members', 'https://example.com/org/acme/members'),
          source('/org/*/project/*/files', 'https://example.com/org/acme/project/42/files'),
        ]),
      ).resolves.toBe('https://example.com/org/acme/project/42/settings');
    });

    it("keeps the editor's own capture when everyone's newest are other members'", async () => {
      vi.mocked(findHeatmapCaptureAddressSources).mockImplementation(async (_dashboardId, _path, createdById) =>
        createdById
          ? [source('/dashboard/*/pages', 'https://app.example.com/dashboard/mine/pages', 'me')]
          : [source('/dashboard/*', 'https://app.example.com/dashboard/theirs')],
      );

      await expect(getCaptureOrigin(siteQuery, 'dash', 'me', '/dashboard/*/referrers')).resolves.toMatchObject({
        address: 'https://app.example.com/dashboard/mine/referrers',
      });
    });

    it('skips captures of pages off the domain, which any link holder could have uploaded', async () => {
      await expect(
        suggest('/profile/*/posts', [
          source('/profile/*/posts', 'https://evil.test/profile/b/posts', 'me'),
          source('/profile/*', 'https://example.com.evil.test/profile/b', 'me'),
          source('/profile/*/posts', 'https://www.example.com/profile/a/posts'),
        ]),
      ).resolves.toBe('https://www.example.com/profile/a/posts');
      await expect(suggest('/pricing', [source('/pricing', 'http://localhost:3000/pricing', 'me')])).resolves.toBe(
        'https://www.example.com/pricing',
      );
    });

    it('skips captures sharing no wildcard with the page', async () => {
      await expect(
        suggest('/dashboard/*/referrers', [
          source('/dashboard/*/pages', 'https://www.example.com/dashboard/a/settings'),
        ]),
      ).resolves.toBe('https://www.example.com/dashboard/*/referrers');
    });
  });

  describe('in development', () => {
    beforeEach(() => {
      mockEnv.IS_DEVELOPMENT = true;
    });
    afterEach(() => {
      mockEnv.IS_DEVELOPMENT = false;
    });

    it("opens the dashboard's own host on its port", async () => {
      vi.mocked(getMostVisitedHost).mockResolvedValue('run-3.localhost');
      vi.mocked(findDashboardById).mockResolvedValue(dashboard('localhost'));

      await expect(getCaptureOrigin(siteQuery, 'dash', 'me', '/pricing')).resolves.toEqual({
        origin: 'http://run-3.localhost:3020',
        domain: 'localhost',
        address: 'http://run-3.localhost:3020/pricing',
      });
    });

    it("doesn't give the dashboard's port to another local host", async () => {
      vi.mocked(getMostVisitedHost).mockResolvedValue(null);
      vi.mocked(findDashboardById).mockResolvedValue(dashboard('localhost'));

      await expect(getCaptureOrigin(siteQuery, 'dash', 'me', '/pricing')).resolves.toEqual({
        origin: 'http://localhost',
        domain: 'localhost',
        address: 'http://localhost/pricing',
      });
    });

    it('leaves other hosts alone', async () => {
      vi.mocked(getMostVisitedHost).mockResolvedValue('www.example.com');
      vi.mocked(findDashboardById).mockResolvedValue(dashboard('example.com'));

      await expect(getCaptureOrigin(siteQuery, 'dash', 'me', '/pricing')).resolves.toEqual({
        origin: 'https://www.example.com',
        domain: 'example.com',
        address: 'https://www.example.com/pricing',
      });
    });
  });
});
