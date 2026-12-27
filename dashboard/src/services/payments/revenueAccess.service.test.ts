import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardRole } from '@prisma/client';

vi.mock('@/lib/feature-flags', () => ({ isFeatureEnabled: vi.fn() }));
vi.mock('@/lib/billing/capabilityAccess', () => ({ canDashboardUseRevenue: vi.fn() }));
vi.mock('@/services/dashboard/dashboardSettings.service', () => ({ getDashboardSettings: vi.fn() }));
vi.mock('@/repositories/postgres/paymentConnection.repository', () => ({ findPaymentScopes: vi.fn() }));

import type { DashboardSettings } from '@/entities/dashboard/dashboardSettings.entities';
import type { PaymentScope } from '@/entities/payments/paymentConnection.entities';
import { canDashboardUseRevenue } from '@/lib/billing/capabilityAccess';
import { isFeatureEnabled } from '@/lib/feature-flags';
import { findPaymentScopes } from '@/repositories/postgres/paymentConnection.repository';
import { getDashboardSettings } from '@/services/dashboard/dashboardSettings.service';
import { getRevenueAccess } from './revenueAccess.service';

const connection = (id: string, mode: PaymentScope['mode']): PaymentScope => ({
  id,
  mode,
  productIds: [],
  status: 'ok',
  importedUntil: new Date('2026-12-26T12:00:00Z'),
  updatedAt: new Date('2026-12-26T12:00:00Z'),
});
const settings = (values: Partial<DashboardSettings>) =>
  vi.mocked(getDashboardSettings).mockResolvedValue({
    revenueVisibleToMembers: false,
    revenueCurrency: 'EUR',
    ...values,
  } as DashboardSettings);
const ask = (role: DashboardRole, isDemo = false) =>
  getRevenueAccess({ dashboardId: 'dash-1', siteId: 'site-1', role, isDemo });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(isFeatureEnabled).mockReturnValue(true);
  vi.mocked(canDashboardUseRevenue).mockResolvedValue(true);
  vi.mocked(findPaymentScopes).mockResolvedValue([connection('live-1', 'live')]);
  settings({});
});

describe('getRevenueAccess', () => {
  it.each([
    ['owner', true, true],
    ['admin', true, true],
    ['editor', false, true],
    ['viewer', false, true],
  ] as const)('%s: %s by default, %s once members can see revenue', async (role, byDefault, whenOpen) => {
    expect((await ask(role)).allowed).toBe(byDefault);
    settings({ revenueVisibleToMembers: true });
    expect((await ask(role)).allowed).toBe(whenOpen);
  });

  it('never opens for the demo, also when members can see revenue', async () => {
    settings({ revenueVisibleToMembers: true });
    expect(await ask('owner', true)).toEqual({ allowed: false, reason: 'no_permission' });
  });

  it('is closed when revenue is turned off, not connected or not in the plan', async () => {
    vi.mocked(canDashboardUseRevenue).mockResolvedValueOnce(false);
    expect(await ask('owner')).toEqual({ allowed: false, reason: 'plan' });

    vi.mocked(findPaymentScopes).mockResolvedValueOnce([]);
    expect(await ask('owner')).toEqual({ allowed: false, reason: 'not_connected' });

    vi.mocked(isFeatureEnabled).mockReturnValue(false);
    expect(await ask('owner')).toEqual({ allowed: false, reason: 'turned_off' });
  });

  it('leaves out test payments as soon as there is a live connection', async () => {
    const test = connection('test-1', 'test');
    vi.mocked(findPaymentScopes).mockResolvedValueOnce([test]);
    expect(await ask('owner')).toMatchObject({ scope: { connections: [{ id: 'test-1' }], isTest: true } });

    vi.mocked(findPaymentScopes).mockResolvedValueOnce([test, connection('live-1', 'live')]);
    expect(await ask('owner')).toMatchObject({ scope: { connections: [{ id: 'live-1' }], isTest: false } });
  });
});
