import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardRole } from '@prisma/client';

vi.mock('@/auth/api-auth', () => ({
  getCachedSession: vi.fn(),
  getCachedAuthorizedContext: vi.fn(),
  resolveDashboardAuthResult: vi.fn(),
  executeWithDemoCache: vi.fn(async (context, fn, args) => fn(context, ...args)),
  getFnSignature: vi.fn(() => 'revenue.action'),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn(), unstable_rethrow: vi.fn() }));
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }));
vi.mock('@/lib/feature-flags', () => ({ isFeatureEnabled: vi.fn() }));
vi.mock('@/lib/billing/capabilityAccess', async () => {
  const { UserException } = await import('@/lib/exceptions');
  return {
    getDashboardCapabilities: vi.fn(),
    requireCapability: (allowed: boolean, message: string) => {
      if (!allowed) throw new UserException(message);
    },
  };
});
vi.mock('@/services/payments/connections.service', () => ({
  getRevenueSettings: vi.fn(async () => ({ connections: [] })),
  connectPaymentProvider: vi.fn(async () => ({ ok: true })),
  replacePaymentCredentials: vi.fn(async () => ({ ok: true })),
  choosePaymentProducts: vi.fn(),
  disconnectPaymentProvider: vi.fn(),
}));

import {
  choosePaymentProductsAction,
  connectPaymentProviderAction,
  disconnectPaymentProviderAction,
  getRevenueSettingsAction,
  replacePaymentCredentialsAction,
} from '@/app/actions/dashboard/revenue.action';
import { getCachedAuthorizedContext, getCachedSession, resolveDashboardAuthResult } from '@/auth/api-auth';
import { getDashboardCapabilities } from '@/lib/billing/capabilityAccess';
import { isFeatureEnabled } from '@/lib/feature-flags';
import * as service from '@/services/payments/connections.service';

const KEY = { apiKey: 'rk_live_1' };
const CHANGES = [
  ['connect', () => connectPaymentProviderAction('dash-1', { provider: 'stripe', credentials: KEY })],
  ['replace a key', () => replacePaymentCredentialsAction('dash-1', 'connection-1', KEY)],
  ['choose products', () => choosePaymentProductsAction('dash-1', 'connection-1', [])],
  ['disconnect', () => disconnectPaymentProviderAction('dash-1', 'connection-1')],
] as const;
const changes = [
  service.connectPaymentProvider,
  service.replacePaymentCredentials,
  service.choosePaymentProducts,
  service.disconnectPaymentProvider,
];

function as(role: DashboardRole, isDemo = false) {
  const context = { dashboardId: 'dash-1', siteId: 'site-1', userId: 'user-1', role, isDemo };
  vi.mocked(getCachedSession).mockResolvedValue({ user: { id: 'user-1' } } as never);
  vi.mocked(getCachedAuthorizedContext).mockResolvedValue(context);
  vi.mocked(resolveDashboardAuthResult).mockResolvedValue({ context } as never);
}
const inPlan = (revenueEnabled: boolean) =>
  vi.mocked(getDashboardCapabilities).mockResolvedValue({ revenue: { revenueEnabled } } as never);

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.mocked(isFeatureEnabled).mockReturnValue(true);
  inPlan(true);
});

describe('revenue settings', () => {
  it.each<DashboardRole>(['owner', 'admin'])('lets role %s see and change them', async (role) => {
    as(role);
    expect(await getRevenueSettingsAction('dash-1')).toEqual({ connections: [] });
    for (const [, change] of CHANGES) await change();
    for (const change of changes) expect(change).toHaveBeenCalledOnce();
  });

  it.each<DashboardRole>(['editor', 'viewer'])('keeps them from role %s', async (role) => {
    as(role);
    expect(await getRevenueSettingsAction('dash-1')).toBeNull();
    for (const [name, change] of CHANGES) await expect(change(), name).rejects.toThrow('permission');
    for (const change of [...changes, service.getRevenueSettings]) expect(change).not.toHaveBeenCalled();
  });

  it('keeps them from the demo, and from everyone while revenue is turned off', async () => {
    as('owner', true);
    expect(await getRevenueSettingsAction('dash-1')).toBeNull();

    as('owner');
    vi.mocked(isFeatureEnabled).mockReturnValue(false);
    expect(await getRevenueSettingsAction('dash-1')).toBeNull();
    for (const [name, change] of CHANGES) await expect(change(), name).rejects.toThrow();
    for (const change of changes) expect(change).not.toHaveBeenCalled();
  });

  it('needs the plan for a key, but not for disconnecting', async () => {
    as('owner');
    inPlan(false);
    await expect(CHANGES[0][1]()).rejects.toThrow('capabilities');
    await expect(CHANGES[1][1]()).rejects.toThrow('capabilities');
    await disconnectPaymentProviderAction('dash-1', 'connection-1');
    expect(service.disconnectPaymentProvider).toHaveBeenCalledWith('dash-1', 'connection-1');
    expect(service.connectPaymentProvider).not.toHaveBeenCalled();
  });
});
