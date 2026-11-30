import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  createDashboardApiKey: vi.fn(),
  findDashboardApiKeys: vi.fn(),
  revokeDashboardApiKey: vi.fn(),
  findDashboardApiKeyByHash: vi.fn(),
  touchDashboardApiKeyLastUsed: vi.fn(async () => {}),
}));

vi.mock('next-intl/server', () => ({ getTranslations: vi.fn(async () => (key: string) => key) }));
vi.mock('@/repositories/postgres/dashboardApiKey.repository', () => mocks);
vi.mock('@/repositories/postgres/mcpToken.repository', () => ({}));
vi.mock('@/repositories/postgres/dashboard.repository', () => ({}));
vi.mock('@/repositories/postgres/mcpGrant.repository', () => ({}));
vi.mock('@/repositories/postgres/user.repository', () => ({}));

import {
  createDashboardApiKey,
  listDashboardApiKeys,
  revokeDashboardApiKey,
  validateDashboardApiKey,
} from '@/services/dashboard/dashboardApiKey.service';
import { hashToken } from '@/services/dashboard/mcpToken.service';

const CREATED = {
  id: 'key-1',
  name: 'Reports',
  lastFour: 'a1b2',
  createdAt: new Date('2026-11-01'),
  lastUsedAt: null,
  expiresAt: null,
  creator: { name: 'Ada', email: 'ada@example.com', deletedAt: null },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createDashboardApiKey.mockResolvedValue(CREATED);
});

describe('createDashboardApiKey', () => {
  it('returns a bla_ key once and stores only its hash and last four characters', async () => {
    const created = await createDashboardApiKey('dash-1', 'user-1', 'Reports', '90d');

    expect(created.plainKey).toMatch(/^bla_[0-9a-f]{32}$/);
    const [data, tokenHash] = mocks.createDashboardApiKey.mock.calls[0]!;
    expect(tokenHash).toBe(hashToken(created.plainKey));
    expect(data).toEqual({
      dashboardId: 'dash-1',
      name: 'Reports',
      lastFour: created.plainKey.slice(-4),
      createdBy: 'user-1',
      expiresAt: expect.any(Date),
    });
    expect(JSON.stringify(data)).not.toContain(created.plainKey);
  });

  it.each([
    ['30d', 30],
    ['90d', 90],
    ['180d', 180],
  ] as const)('expires a %s key in %i days', async (lifetime, days) => {
    await createDashboardApiKey('dash-1', 'user-1', 'Reports', lifetime);

    const expiresAt: Date = mocks.createDashboardApiKey.mock.calls[0]![0].expiresAt;
    const expected = new Date();
    expected.setDate(expected.getDate() + days);
    expect(Math.abs(expiresAt.getTime() - expected.getTime())).toBeLessThan(60_000);
  });

  it('stores no expiry for a key that never expires', async () => {
    await createDashboardApiKey('dash-1', 'user-1', 'Reports', 'never');

    expect(mocks.createDashboardApiKey.mock.calls[0]![0].expiresAt).toBeNull();
  });
});

describe('listDashboardApiKeys', () => {
  it("lists the dashboard's keys", async () => {
    mocks.findDashboardApiKeys.mockResolvedValue([CREATED]);

    expect(await listDashboardApiKeys('dash-1')).toEqual([CREATED]);
    expect(mocks.findDashboardApiKeys).toHaveBeenCalledWith('dash-1');
  });
});

describe('revokeDashboardApiKey', () => {
  it('revokes the key within the dashboard', async () => {
    mocks.revokeDashboardApiKey.mockResolvedValue(1);

    await revokeDashboardApiKey('dash-1', 'key-1');

    expect(mocks.revokeDashboardApiKey).toHaveBeenCalledWith('key-1', 'dash-1');
  });

  it("refuses a key from another dashboard or one that's already revoked", async () => {
    mocks.revokeDashboardApiKey.mockResolvedValue(0);

    await expect(revokeDashboardApiKey('dash-1', 'key-other')).rejects.toThrow('notFound');
  });
});

describe('validateDashboardApiKey', () => {
  const KEY = { id: 'key-1', dashboardId: 'dash-1', siteId: 'site-1', expiresAt: null };

  it('finds the key by its hash and records its use', async () => {
    mocks.findDashboardApiKeyByHash.mockResolvedValue(KEY);

    expect(await validateDashboardApiKey('bla_secret')).toEqual({ valid: true, key: KEY });
    expect(mocks.findDashboardApiKeyByHash).toHaveBeenCalledWith(hashToken('bla_secret'));
    expect(mocks.touchDashboardApiKeyLastUsed).toHaveBeenCalledWith('key-1');
  });

  it('refuses a key the lookup does not find', async () => {
    mocks.findDashboardApiKeyByHash.mockResolvedValue(null);

    expect(await validateDashboardApiKey('bla_secret')).toEqual({ valid: false, reason: 'Invalid API key' });
    expect(mocks.touchDashboardApiKeyLastUsed).not.toHaveBeenCalled();
  });

  it('refuses an expired key without recording its use', async () => {
    mocks.findDashboardApiKeyByHash.mockResolvedValue({ ...KEY, expiresAt: new Date(Date.now() - 1000) });

    expect(await validateDashboardApiKey('bla_secret')).toEqual({ valid: false, reason: 'API key has expired' });
    expect(mocks.touchDashboardApiKeyLastUsed).not.toHaveBeenCalled();
  });
});
