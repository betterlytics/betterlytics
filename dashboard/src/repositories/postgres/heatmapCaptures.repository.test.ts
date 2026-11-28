import { describe, it, expect, vi, beforeEach } from 'vitest';
import { findHeatmapCaptureAddressSources } from '@/repositories/postgres/heatmapCaptures.repository';

const prismaMock = vi.hoisted(() => ({
  heatmapCapture: {
    findMany: vi.fn(),
  },
}));

vi.mock('@/lib/postgres', () => ({
  default: prismaMock,
}));

const DASHBOARD_ID = 'cldashboard0000000000000';

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.heatmapCapture.findMany.mockResolvedValue([]);
});

describe('findHeatmapCaptureAddressSources', () => {
  const whereFor = async (path: string, createdById?: string) => {
    await findHeatmapCaptureAddressSources(DASHBOARD_ID, path, createdById);
    return prismaMock.heatmapCapture.findMany.mock.calls[0][0].where;
  };

  it('takes the pages starting with the text up to the first wildcard, the page itself included', async () => {
    await expect(whereFor('/dashboard/*/referrers')).resolves.toEqual({
      dashboardId: DASHBOARD_ID,
      createdById: undefined,
      path: { startsWith: '/dashboard/*' },
    });
  });

  it("takes only the page's own captures without a wildcard, by one member when given", async () => {
    await expect(whereFor('/pricing', 'user-1')).resolves.toEqual({
      dashboardId: DASHBOARD_ID,
      createdById: 'user-1',
      path: '/pricing',
    });
  });
});
