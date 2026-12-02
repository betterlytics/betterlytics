import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  deleteExpiredHeatmapCaptures,
  deleteSurplusHeatmapCaptures,
  findHeatmapCaptureAddressSources,
  findHeatmapCaptureLocation,
  findHeatmapCapturePaths,
  findHeatmapCaptures,
} from '@/repositories/postgres/heatmapCaptures.repository';

const prismaMock = vi.hoisted(() => ({
  heatmapCapture: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    deleteMany: vi.fn(),
  },
  heatmapCaptureLink: {
    findMany: vi.fn(),
  },
  $executeRaw: vi.fn(),
}));

vi.mock('@/lib/postgres', () => ({
  default: prismaMock,
}));

const DASHBOARD_ID = 'cldashboard0000000000000';
const CUTOFF = new Date('2026-09-29T12:00:00Z');

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.heatmapCapture.findMany.mockResolvedValue([]);
  prismaMock.heatmapCapture.findFirst.mockResolvedValue(null);
});

describe('findHeatmapCaptureAddressSources', () => {
  const whereFor = async (path: string, createdById?: string) => {
    await findHeatmapCaptureAddressSources(DASHBOARD_ID, path, CUTOFF, createdById);
    return prismaMock.heatmapCapture.findMany.mock.calls[0][0].where;
  };

  it('takes the pages starting with the text up to the first wildcard, the page itself included', async () => {
    await expect(whereFor('/dashboard/*/referrers')).resolves.toEqual({
      dashboardId: DASHBOARD_ID,
      createdById: undefined,
      path: { startsWith: '/dashboard/*' },
      createdAt: { gt: CUTOFF },
    });
  });

  it("takes only the page's own captures without a wildcard, by one member when given", async () => {
    await expect(whereFor('/pricing', 'user-1')).resolves.toEqual({
      dashboardId: DASHBOARD_ID,
      createdById: 'user-1',
      path: '/pricing',
      createdAt: { gt: CUTOFF },
    });
  });

  it('takes captures of any age when they never expire', async () => {
    await findHeatmapCaptureAddressSources(DASHBOARD_ID, '/pricing', undefined);

    expect(prismaMock.heatmapCapture.findMany.mock.calls[0][0].where.createdAt).toBeUndefined();
  });
});

describe('findHeatmapCaptures', () => {
  const row = (device: string, path: string, n: number) => ({
    id: `${device}-${path}-${n}`,
    dashboardId: DASHBOARD_ID,
    path,
    device,
    viewportWidth: 1280,
    documentHeight: 2000,
    sizeBytes: 1000,
    createdAt: new Date(Date.UTC(2026, 10, 1) - n * 60_000),
    createdById: null,
    capturedFromUrl: `https://example.com${path}`,
  });

  it('lists the 10 newest per page and device, from captures younger than the cutoff', async () => {
    const rows = [
      ...Array.from({ length: 12 }, (_, n) => row('desktop', '/pricing', n)),
      ...Array.from({ length: 3 }, (_, n) => row('mobile', '/pricing', n)),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    prismaMock.heatmapCapture.findMany.mockResolvedValue(rows);

    const captures = await findHeatmapCaptures(DASHBOARD_ID, { path: '/pricing' }, CUTOFF);

    expect(prismaMock.heatmapCapture.findMany.mock.calls[0][0].where).toEqual({
      dashboardId: DASHBOARD_ID,
      path: '/pricing',
      device: undefined,
      createdAt: { gt: CUTOFF },
    });
    const ids = captures.map((capture) => capture.id);
    expect(ids.filter((id) => id.startsWith('desktop'))).toEqual(
      Array.from({ length: 10 }, (_, n) => `desktop-/pricing-${n}`),
    );
    expect(ids.filter((id) => id.startsWith('mobile'))).toHaveLength(3);
  });

  it('counts each page apart when no page is given', async () => {
    prismaMock.heatmapCapture.findMany.mockResolvedValue([
      ...Array.from({ length: 11 }, (_, n) => row('desktop', '/a', n)),
      ...Array.from({ length: 11 }, (_, n) => row('desktop', '/b', n)),
    ]);

    const captures = await findHeatmapCaptures(DASHBOARD_ID, {}, undefined);

    expect(prismaMock.heatmapCapture.findMany.mock.calls[0][0].where.createdAt).toBeUndefined();
    expect(captures).toHaveLength(20);
  });
});

describe('findHeatmapCapturePaths', () => {
  const now = new Date('2026-11-28T12:00:00Z');

  it('counts each page once, from captures younger than the cutoff and live capture links', async () => {
    prismaMock.heatmapCapture.findMany.mockResolvedValue([{ path: '/' }, { path: '/pricing' }]);
    prismaMock.heatmapCaptureLink.findMany.mockResolvedValue([{ path: '/pricing' }, { path: '/blog/*' }]);

    await expect(findHeatmapCapturePaths(DASHBOARD_ID, CUTOFF, now)).resolves.toEqual([
      '/',
      '/pricing',
      '/blog/*',
    ]);
    expect(prismaMock.heatmapCapture.findMany.mock.calls[0][0].where).toEqual({
      dashboardId: DASHBOARD_ID,
      createdAt: { gt: CUTOFF },
    });
    expect(prismaMock.heatmapCaptureLink.findMany.mock.calls[0][0].where).toEqual({
      dashboardId: DASHBOARD_ID,
      usedAt: null,
      expiresAt: { gt: now },
    });
  });
});

describe('findHeatmapCaptureLocation', () => {
  it('only finds a capture younger than the cutoff, in the dashboard', async () => {
    await expect(findHeatmapCaptureLocation(DASHBOARD_ID, 'cap-1', CUTOFF)).resolves.toBeNull();

    expect(prismaMock.heatmapCapture.findFirst.mock.calls[0][0].where).toEqual({
      id: 'cap-1',
      dashboardId: DASHBOARD_ID,
      createdAt: { gt: CUTOFF },
    });
  });
});

describe('retention purge deletes', () => {
  it('deletes expired captures on every dashboard', async () => {
    prismaMock.heatmapCapture.deleteMany.mockResolvedValue({ count: 4 });

    await expect(deleteExpiredHeatmapCaptures(CUTOFF)).resolves.toBe(4);
    expect(prismaMock.heatmapCapture.deleteMany).toHaveBeenCalledWith({ where: { createdAt: { lte: CUTOFF } } });
  });

  it('deletes the captures past the 10 newest per page and device', async () => {
    prismaMock.$executeRaw.mockResolvedValue(2);

    await expect(deleteSurplusHeatmapCaptures()).resolves.toBe(2);
    const [strings, kept] = prismaMock.$executeRaw.mock.calls[0];
    expect(strings.join('?')).toMatch(
      /PARTITION BY "dashboardId", "path", "device"\s+ORDER BY "createdAt" DESC, "id" DESC/,
    );
    expect(kept).toBe(10);
  });
});
