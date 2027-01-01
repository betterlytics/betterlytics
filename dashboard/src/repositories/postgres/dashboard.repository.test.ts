import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  deleteDashboard,
  findAllUserDashboards,
  findDashboardMembers,
  findUserDashboardOrNull,
  removeMember,
  updateMemberRole,
} from '@/repositories/postgres/dashboard.repository';

const prismaMock = vi.hoisted(() => ({
  userDashboard: {
    findFirst: vi.fn(),
    findFirstOrThrow: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  dashboard: { updateMany: vi.fn() },
  statusPage: { updateManyAndReturn: vi.fn() },
  dashboardInvitation: { updateMany: vi.fn() },
  heatmapCaptureLink: { deleteMany: vi.fn() },
  dashboardApiKey: { updateMany: vi.fn(), deleteMany: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock('@/lib/postgres', () => ({ default: prismaMock }));

const memberUser = { id: 'user-2', name: 'Member', email: 'member@example.com', image: null };
const memberRow = {
  id: 'ud-2',
  userId: 'user-2',
  dashboardId: 'dash-1',
  role: 'editor',
  isDefault: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  deletedById: null,
  user: memberUser,
};

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(async (fn: (tx: typeof prismaMock) => unknown) => fn(prismaMock));
});

describe('removeMember', () => {
  it('ends the live membership with the remover set instead of deleting it', async () => {
    prismaMock.userDashboard.updateMany.mockResolvedValue({ count: 1 });

    await removeMember('dash-1', 'user-2', 'user-1');

    expect(prismaMock.userDashboard.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-2', dashboardId: 'dash-1', deletedAt: null },
      data: { deletedAt: expect.any(Date), deletedById: 'user-1' },
    });
  });

  it("revokes the member's heatmap capture links on the dashboard", async () => {
    prismaMock.userDashboard.updateMany.mockResolvedValue({ count: 1 });

    await removeMember('dash-1', 'user-2', 'user-1');

    expect(prismaMock.heatmapCaptureLink.deleteMany).toHaveBeenCalledWith({
      where: { dashboardId: 'dash-1', createdById: 'user-2' },
    });
  });

  it("leaves the dashboard's API keys the member created alone", async () => {
    prismaMock.userDashboard.updateMany.mockResolvedValue({ count: 1 });

    await removeMember('dash-1', 'user-2', 'user-1');

    expect(prismaMock.dashboardApiKey.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.dashboardApiKey.deleteMany).not.toHaveBeenCalled();
  });

  it('fails when there is no live membership to end', async () => {
    prismaMock.userDashboard.updateMany.mockResolvedValue({ count: 0 });

    await expect(removeMember('dash-1', 'user-2', 'user-1')).rejects.toThrow('Failed to remove member');
    expect(prismaMock.heatmapCaptureLink.deleteMany).not.toHaveBeenCalled();
  });
});

describe('updateMemberRole', () => {
  it('updates the role on the live membership only', async () => {
    prismaMock.userDashboard.findFirstOrThrow.mockResolvedValue({ id: 'ud-2' });
    prismaMock.userDashboard.update.mockResolvedValue({ ...memberRow, role: 'viewer' });

    const member = await updateMemberRole('dash-1', 'user-2', 'viewer', { revokeHeatmapCaptureLinks: false });

    expect(prismaMock.userDashboard.findFirstOrThrow).toHaveBeenCalledWith({
      where: { userId: 'user-2', dashboardId: 'dash-1', deletedAt: null },
      select: { id: true },
    });
    expect(prismaMock.userDashboard.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'ud-2' }, data: { role: 'viewer' } }),
    );
    expect(member.role).toBe('viewer');
  });

  it("revokes the member's heatmap capture links when asked to", async () => {
    prismaMock.userDashboard.findFirstOrThrow.mockResolvedValue({ id: 'ud-2' });
    prismaMock.userDashboard.update.mockResolvedValue({ ...memberRow, role: 'viewer' });

    await updateMemberRole('dash-1', 'user-2', 'viewer', { revokeHeatmapCaptureLinks: true });

    expect(prismaMock.heatmapCaptureLink.deleteMany).toHaveBeenCalledWith({
      where: { dashboardId: 'dash-1', createdById: 'user-2' },
    });
  });

  it('keeps the capture links otherwise', async () => {
    prismaMock.userDashboard.findFirstOrThrow.mockResolvedValue({ id: 'ud-2' });
    prismaMock.userDashboard.update.mockResolvedValue({ ...memberRow, role: 'admin' });

    await updateMemberRole('dash-1', 'user-2', 'admin', { revokeHeatmapCaptureLinks: false });

    expect(prismaMock.heatmapCaptureLink.deleteMany).not.toHaveBeenCalled();
  });
});

describe('membership reads skip ended memberships', () => {
  it('only grants access through a live membership', async () => {
    prismaMock.userDashboard.findFirst.mockResolvedValue(null);

    expect(await findUserDashboardOrNull({ userId: 'user-2', dashboardId: 'dash-1' })).toBeNull();
    expect(prismaMock.userDashboard.findFirst).toHaveBeenCalledWith({
      where: { dashboardId: 'dash-1', userId: 'user-2', deletedAt: null, dashboard: { deletedAt: null } },
    });
  });

  it('lists only live members', async () => {
    prismaMock.userDashboard.findMany.mockResolvedValue([memberRow]);

    await findDashboardMembers('dash-1');

    expect(prismaMock.userDashboard.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { dashboardId: 'dash-1', deletedAt: null } }),
    );
  });

  it('lists live dashboards with a member count of live members', async () => {
    prismaMock.userDashboard.findMany.mockResolvedValue([]);

    await findAllUserDashboards('user-1');

    expect(prismaMock.userDashboard.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', deletedAt: null, dashboard: { deletedAt: null } },
        include: {
          dashboard: { include: { _count: { select: { userAccess: { where: { deletedAt: null } } } } } },
        },
      }),
    );
  });
});

describe('deleteDashboard', () => {
  it('soft-deletes the dashboard and releases its live status pages with the same timestamp', async () => {
    prismaMock.statusPage.updateManyAndReturn.mockResolvedValue([{ slug: 'acme' }]);

    expect(await deleteDashboard('d1')).toEqual(['acme']);

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    const { deletedAt } = prismaMock.dashboard.updateMany.mock.calls[0][0].data;
    expect(prismaMock.dashboard.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['d1'] }, deletedAt: null },
      data: { deletedAt },
    });
    expect(deletedAt).toBeInstanceOf(Date);
    expect(prismaMock.statusPage.updateManyAndReturn).toHaveBeenCalledWith({
      where: { dashboardId: { in: ['d1'] }, deletedAt: null },
      data: { deletedAt },
      select: { slug: true },
    });
  });

  it('cancels the pending invitations of the deleted dashboard', async () => {
    prismaMock.statusPage.updateManyAndReturn.mockResolvedValue([]);

    await deleteDashboard('d1');

    expect(prismaMock.dashboardInvitation.updateMany).toHaveBeenCalledWith({
      where: { dashboardId: { in: ['d1'] }, status: 'pending' },
      data: { status: 'cancelled' },
    });
  });

  it('wraps failures', async () => {
    prismaMock.dashboard.updateMany.mockRejectedValue(new Error('boom'));

    await expect(deleteDashboard('d1')).rejects.toThrow('Failed to delete dashboard d1.');
  });
});
