import { beforeEach, describe, expect, it, vi } from 'vitest';

const resolveDashboardAuthResult = vi.hoisted(() => vi.fn());
const getMonitorDeletionImpact = vi.hoisted(() => vi.fn());

vi.mock('@/auth/api-auth', () => ({
  getCachedSession: vi.fn(),
  resolveDashboardAuthResult,
  executeWithDemoCache: vi.fn(),
}));
vi.mock('@/services/analytics/monitoring.service', () => ({ getMonitorDeletionImpact }));
vi.mock('@/services/analytics/dashboardAlerts.service', () => ({}));

import { monitorsRouter } from '@/trpc/routers/monitors';

const INPUT = { dashboardId: 'dashboard-1', monitorId: 'monitor-1' };
const PAGES = [{ id: 'page-1', name: 'Acme Status', willBeEmpty: true }];

function callAs(role: string, isDemo = false) {
  resolveDashboardAuthResult.mockResolvedValue({
    context: { dashboardId: 'dashboard-1', siteId: 'site-1', userId: 'user-1', role, isDemo },
  });
  return monitorsRouter.createCaller({ session: null }).deletionImpact(INPUT);
}

beforeEach(() => {
  vi.clearAllMocks();
  getMonitorDeletionImpact.mockResolvedValue(PAGES);
});

describe('monitors.deletionImpact', () => {
  it.each(['owner', 'admin', 'editor'])('returns the affected status pages to an %s', async (role) => {
    expect(await callAs(role)).toEqual(PAGES);
    expect(getMonitorDeletionImpact).toHaveBeenCalledWith('dashboard-1', 'monitor-1');
  });

  it.each([
    ['viewers', false],
    ['demo visitors', true],
  ])('refuses %s', async (_label, isDemo) => {
    await expect(callAs('viewer', isDemo)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(getMonitorDeletionImpact).not.toHaveBeenCalled();
  });
});
