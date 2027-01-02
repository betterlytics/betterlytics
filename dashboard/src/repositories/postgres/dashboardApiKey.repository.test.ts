import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createDashboardApiKey,
  findDashboardApiKeyByHash,
  findDashboardApiKeys,
  findDashboardApiKeysExpiringSoon,
  revokeDashboardApiKey,
  touchDashboardApiKeyLastUsed,
} from '@/repositories/postgres/dashboardApiKey.repository';

const prismaMock = vi.hoisted(() => ({
  dashboardApiKey: {
    create: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    updateMany: vi.fn(),
  },
}));

vi.mock('@/lib/postgres', () => ({ default: prismaMock }));

const ROW = {
  id: 'key-1',
  name: 'Reports',
  lastFour: 'a1b2',
  createdAt: new Date('2026-11-01'),
  lastUsedAt: null,
  expiresAt: null,
  creator: {
    name: 'Ada',
    email: 'ada@example.com',
    deletedAt: null,
    disabledAt: null,
    dashboardAccess: [{ dashboardId: 'dash-1' }],
  },
};

const CREATOR_SELECT = {
  select: {
    name: true,
    email: true,
    deletedAt: true,
    disabledAt: true,
    dashboardAccess: { where: { dashboardId: 'dash-1', deletedAt: null }, select: { dashboardId: true }, take: 1 },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('createDashboardApiKey', () => {
  it('stores the hash and last four characters, never the key', async () => {
    prismaMock.dashboardApiKey.create.mockResolvedValue(ROW);

    await createDashboardApiKey(
      { dashboardId: 'dash-1', name: ' Reports ', lastFour: 'a1b2', createdBy: 'user-1', expiresAt: null },
      'hash-1',
    );

    expect(prismaMock.dashboardApiKey.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          dashboardId: 'dash-1',
          name: 'Reports',
          lastFour: 'a1b2',
          createdBy: 'user-1',
          expiresAt: null,
          tokenHash: 'hash-1',
        },
        select: expect.objectContaining({ creator: CREATOR_SELECT }),
      }),
    );
  });

  it('returns the new key with its creator, who still has access', async () => {
    prismaMock.dashboardApiKey.create.mockResolvedValue(ROW);

    const key = await createDashboardApiKey(
      { dashboardId: 'dash-1', name: 'Reports', lastFour: 'a1b2', createdBy: 'user-1', expiresAt: null },
      'hash-1',
    );

    expect(key.creator).toEqual({ name: 'Ada', email: 'ada@example.com', deletedAt: null, hasAccess: true });
  });

  it('refuses a name over 100 characters', async () => {
    await expect(
      createDashboardApiKey(
        { dashboardId: 'dash-1', name: 'x'.repeat(101), lastFour: 'a1b2', createdBy: 'user-1', expiresAt: null },
        'hash-1',
      ),
    ).rejects.toThrow();
    expect(prismaMock.dashboardApiKey.create).not.toHaveBeenCalled();
  });
});

describe('findDashboardApiKeys', () => {
  it("lists the dashboard's unrevoked keys newest first without filtering on the creator", async () => {
    prismaMock.dashboardApiKey.findMany.mockResolvedValue([]);

    await findDashboardApiKeys('dash-1');

    expect(prismaMock.dashboardApiKey.findMany).toHaveBeenCalledWith({
      where: { dashboardId: 'dash-1', revokedAt: null },
      orderBy: { createdAt: 'desc' },
      select: expect.objectContaining({ creator: CREATOR_SELECT }),
    });
  });

  it("returns a deleted creator's deletion time and a missing creator as null", async () => {
    const deletedAt = new Date('2026-11-10');
    prismaMock.dashboardApiKey.findMany.mockResolvedValue([
      {
        ...ROW,
        creator: {
          ...ROW.creator,
          name: null,
          email: 'deleted_user-1@deleted.invalid',
          deletedAt,
          dashboardAccess: [],
        },
      },
      { ...ROW, id: 'key-2', creator: null },
    ]);

    const keys = await findDashboardApiKeys('dash-1');

    expect(keys[0]!.creator).toEqual({
      name: null,
      email: 'deleted_user-1@deleted.invalid',
      deletedAt,
      hasAccess: false,
    });
    expect(keys[1]!.creator).toBeNull();
    expect(keys[0]).not.toHaveProperty('tokenHash');
  });

  it.each([
    ['a member with an enabled account', {}, true],
    ['a creator who is no longer a member', { dashboardAccess: [] }, false],
    ['a disabled member', { disabledAt: new Date('2026-12-01') }, false],
  ])('says whether %s still has access, and sends no more than that', async (_, change, hasAccess) => {
    prismaMock.dashboardApiKey.findMany.mockResolvedValue([{ ...ROW, creator: { ...ROW.creator, ...change } }]);

    const [key] = await findDashboardApiKeys('dash-1');

    expect(key!.creator).toEqual({ name: 'Ada', email: 'ada@example.com', deletedAt: null, hasAccess });
  });
});

describe('revokeDashboardApiKey', () => {
  it('only revokes a live key of that dashboard', async () => {
    prismaMock.dashboardApiKey.updateMany.mockResolvedValue({ count: 0 });

    expect(await revokeDashboardApiKey('key-1', 'dash-2')).toBe(0);
    expect(prismaMock.dashboardApiKey.updateMany).toHaveBeenCalledWith({
      where: { id: 'key-1', dashboardId: 'dash-2', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});

describe('findDashboardApiKeyByHash', () => {
  it('refuses revoked keys and keys of deleted dashboards, but never filters on the creator', async () => {
    prismaMock.dashboardApiKey.findFirst.mockResolvedValue(null);

    expect(await findDashboardApiKeyByHash('hash-1')).toBeNull();
    const { where, select } = prismaMock.dashboardApiKey.findFirst.mock.calls[0]![0];
    expect(where).toEqual({ tokenHash: 'hash-1', revokedAt: null, dashboard: { deletedAt: null } });
    expect(select).not.toHaveProperty('creator');
  });

  it("returns the key with its dashboard's site, expired or not", async () => {
    const expiresAt = new Date('2026-01-01');
    prismaMock.dashboardApiKey.findFirst.mockResolvedValue({
      id: 'key-1',
      dashboardId: 'dash-1',
      expiresAt,
      dashboard: { siteId: 'site-1' },
    });

    expect(await findDashboardApiKeyByHash('hash-1')).toEqual({
      id: 'key-1',
      dashboardId: 'dash-1',
      siteId: 'site-1',
      expiresAt,
    });
  });
});

describe('touchDashboardApiKeyLastUsed', () => {
  it('records the use in one write, only when the key was never used or not in the last minute', async () => {
    prismaMock.dashboardApiKey.updateMany.mockResolvedValue({ count: 0 });

    await touchDashboardApiKeyLastUsed('key-1');

    expect(prismaMock.dashboardApiKey.updateMany).toHaveBeenCalledTimes(1);
    const { where, data } = prismaMock.dashboardApiKey.updateMany.mock.calls[0]![0];
    expect(where).toEqual({
      id: 'key-1',
      OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: expect.any(Date) } }],
    });
    expect(data.lastUsedAt.getTime() - where.OR[1].lastUsedAt.lt.getTime()).toBe(60_000);
  });
});

describe('findDashboardApiKeysExpiringSoon', () => {
  const from = new Date('2027-06-08T10:00:00Z');
  const until = new Date('2027-06-15T10:00:00Z');

  it('reads used, unrevoked keys in the window and the active owners and admins of their dashboard', async () => {
    prismaMock.dashboardApiKey.findMany.mockResolvedValue([
      {
        id: 'key-1',
        name: 'Reports',
        lastFour: 'a1b2',
        expiresAt: until,
        dashboardId: 'dash-1',
        dashboard: {
          domain: 'example.com',
          userAccess: [{ user: { id: 'user-1', email: 'ada@example.com', name: null } }],
        },
      },
    ]);

    await expect(findDashboardApiKeysExpiringSoon(from, until)).resolves.toEqual([
      {
        id: 'key-1',
        name: 'Reports',
        lastFour: 'a1b2',
        expiresAt: until,
        dashboardId: 'dash-1',
        domain: 'example.com',
        recipients: [{ userId: 'user-1', email: 'ada@example.com', name: null }],
      },
    ]);

    const query = prismaMock.dashboardApiKey.findMany.mock.calls[0][0];
    expect(query.where).toEqual({
      revokedAt: null,
      lastUsedAt: { not: null },
      expiresAt: { gt: from, lte: until },
      dashboard: { deletedAt: null },
    });
    expect(query.select.dashboard.select.userAccess.where).toEqual({
      role: { in: ['owner', 'admin'] },
      deletedAt: null,
      user: { deletedAt: null, disabledAt: null },
    });
  });
});
