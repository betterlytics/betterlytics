import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { DashboardRole } from '@prisma/client';

vi.mock('@/auth/api-auth', () => ({
  getCachedSession: vi.fn(),
  getCachedAuthorizedContext: vi.fn(),
  resolveDashboardAuthResult: vi.fn(),
  executeWithDemoCache: vi.fn(async (context, fn, args) => fn(context, ...args)),
  getFnSignature: vi.fn(() => 'dashboardApiKey.action'),
}));

vi.mock('@/services/dashboard/dashboardApiKey.service', () => ({
  createDashboardApiKey: vi.fn(),
  listDashboardApiKeys: vi.fn(),
  revokeDashboardApiKey: vi.fn(),
}));

vi.mock('@/lib/billing/capabilityAccess', async () => {
  const { UserException } = await import('@/lib/exceptions');
  return {
    getDashboardCapabilities: vi.fn(),
    requireCapability: (allowed: boolean, message: string) => {
      if (!allowed) throw new UserException(message);
    },
  };
});

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async () => (key: string, values?: { plan: string }) => `${key} ${values?.plan}`),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  unstable_rethrow: vi.fn(),
}));

import { revalidatePath } from 'next/cache';
import { getDashboardCapabilities } from '@/lib/billing/capabilityAccess';
import { getPlan } from '@/lib/billing/catalog';
import { getCachedSession, getCachedAuthorizedContext, resolveDashboardAuthResult } from '@/auth/api-auth';
import {
  createDashboardApiKey,
  listDashboardApiKeys,
  revokeDashboardApiKey,
} from '@/services/dashboard/dashboardApiKey.service';
import {
  createDashboardApiKeyAction,
  getDashboardApiKeysAction,
  revokeDashboardApiKeyAction,
} from '@/app/actions/dashboard/dashboardApiKey.action';

const capabilities = vi.mocked(getDashboardCapabilities);
const session = vi.mocked(getCachedSession);
const authorizedContext = vi.mocked(getCachedAuthorizedContext);
const dashboardAuthResult = vi.mocked(resolveDashboardAuthResult);
const createKey = vi.mocked(createDashboardApiKey);
const listKeys = vi.mocked(listDashboardApiKeys);
const revokeKey = vi.mocked(revokeDashboardApiKey);

function asMember(role: DashboardRole) {
  const context = { dashboardId: 'dash-1', siteId: 'site-1', userId: 'user-1', role, isDemo: false };
  session.mockResolvedValue({
    user: { id: 'user-1' },
    session: { token: 'session-token', expiresAt: new Date('2030-01-01') },
  } as Awaited<ReturnType<typeof getCachedSession>>);
  authorizedContext.mockResolvedValue(context);
  dashboardAuthResult.mockResolvedValue({ context } as Awaited<ReturnType<typeof resolveDashboardAuthResult>>);
}

beforeEach(() => {
  vi.clearAllMocks();
  capabilities.mockResolvedValue(getPlan('plus').capabilities);
  listKeys.mockResolvedValue([]);
  revokeKey.mockResolvedValue(undefined);
});

describe('dashboard API key actions', () => {
  it.each<DashboardRole>(['viewer', 'editor'])("doesn't list keys to role %s", async (role) => {
    asMember(role);

    expect(await getDashboardApiKeysAction('dash-1')).toEqual({ canManage: false });
    expect(listKeys).not.toHaveBeenCalled();
  });

  it.each<DashboardRole>(['owner', 'admin'])("lists the dashboard's keys to role %s", async (role) => {
    asMember(role);

    expect(await getDashboardApiKeysAction('dash-1')).toEqual({ canManage: true, keys: [] });
    expect(listKeys).toHaveBeenCalledWith('dash-1');
  });

  it.each<DashboardRole>(['viewer', 'editor'])('rejects creating a key by role %s', async (role) => {
    asMember(role);

    await expect(createDashboardApiKeyAction('dash-1', 'Reports', '90d')).rejects.toThrow(
      'You do not have permission to perform this action',
    );
    expect(createKey).not.toHaveBeenCalled();
  });

  it.each<DashboardRole>(['owner', 'admin'])('lets role %s create a key for the dashboard', async (role) => {
    asMember(role);

    await createDashboardApiKeyAction('dash-1', '  Reports ', '30d');

    expect(createKey).toHaveBeenCalledWith('dash-1', 'user-1', 'Reports', '30d');
    expect(revalidatePath).toHaveBeenCalledWith('/dashboard/dash-1/settings/api');
  });

  it('refuses a key on the Free plan, but still lists and revokes keys', async () => {
    asMember('owner');
    capabilities.mockResolvedValue(getPlan('free').capabilities);

    await expect(createDashboardApiKeyAction('dash-1', 'Reports', '90d')).rejects.toThrow(
      'capabilities.statsApi Plus',
    );
    expect(createKey).not.toHaveBeenCalled();

    expect(await getDashboardApiKeysAction('dash-1')).toEqual({ canManage: true, keys: [] });
    await revokeDashboardApiKeyAction('dash-1', 'key-1');
    expect(revokeKey).toHaveBeenCalledWith('dash-1', 'key-1');
  });

  it('refuses an empty name and an unknown expiry', async () => {
    asMember('owner');

    await expect(createDashboardApiKeyAction('dash-1', '  ', '90d')).rejects.toThrow();
    await expect(createDashboardApiKeyAction('dash-1', 'Reports', '7d' as never)).rejects.toThrow();
    expect(createKey).not.toHaveBeenCalled();
  });

  it.each<DashboardRole>(['viewer', 'editor'])('rejects revoking a key by role %s', async (role) => {
    asMember(role);

    await expect(revokeDashboardApiKeyAction('dash-1', 'key-1')).rejects.toThrow(
      'You do not have permission to perform this action',
    );
    expect(revokeKey).not.toHaveBeenCalled();
  });

  it.each<DashboardRole>(['owner', 'admin'])('lets role %s revoke a key of the dashboard', async (role) => {
    asMember(role);

    await revokeDashboardApiKeyAction('dash-1', 'key-1');

    expect(revokeKey).toHaveBeenCalledWith('dash-1', 'key-1');
    expect(revalidatePath).toHaveBeenCalledWith('/dashboard/dash-1/settings/api');
  });
});
