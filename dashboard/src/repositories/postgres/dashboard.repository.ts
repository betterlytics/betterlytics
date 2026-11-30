import prisma from '@/lib/postgres';
import {
  Dashboard,
  DashboardFindByUserData,
  DashboardFindByUserSchema,
  DashboardSchema,
  DashboardUser,
  DashboardUserSchema,
  DashboardWithMemberCount,
  DashboardWithMemberCountSchema,
  DashboardWithSiteConfig,
  DashboardWithSiteConfigSchema,
  DashboardWriteData,
  DashboardWriteSchema,
  OnboardingDashboardCandidate,
  OnboardingDashboardCandidateSchema,
} from '@/entities/dashboard/dashboard.entities';
import { DEFAULT_DASHBOARD_SETTINGS } from '@/entities/dashboard/dashboardSettings.entities';
import { DEFAULT_SITE_CONFIG_VALUES } from '@/entities/dashboard/siteConfig.entities';
import { DashboardMember, DashboardMemberSchema } from '@/entities/dashboard/invitation.entities';
import {
  PublicDashboardSettings,
  PublicDashboardSettingsSchema,
  PublicDashboardSettingsUpdate,
} from '@/entities/dashboard/publicDashboard.entities';
import { DashboardMembership, DashboardMembershipSchema } from '@/entities/dashboard/mcpOAuth.entities';
import { DashboardRole, Prisma } from '@prisma/client';

export async function findDashboardById(dashboardId: string): Promise<Dashboard> {
  try {
    const prismaDashboard = await prisma.dashboard.findFirst({
      where: { id: dashboardId, deletedAt: null },
    });
    return DashboardSchema.parse(prismaDashboard);
  } catch {
    console.error('Error while finding dashboard relation');
    throw new Error('Failed to find user dashboard');
  }
}

export async function findUserDashboardOrNull(data: DashboardFindByUserData): Promise<DashboardUser | null> {
  const validatedData = DashboardFindByUserSchema.parse(data);

  const prismaUserDashboard = await prisma.userDashboard.findFirst({
    where: {
      dashboardId: validatedData.dashboardId,
      userId: validatedData.userId,
      deletedAt: null,
      dashboard: { deletedAt: null },
    },
  });

  if (!prismaUserDashboard) return null;

  return DashboardUserSchema.parse(prismaUserDashboard);
}

export async function findUserDashboardWithDashboardOrNull(data: DashboardFindByUserData) {
  const rel = await prisma.userDashboard.findFirst({
    where: { dashboardId: data.dashboardId, userId: data.userId, deletedAt: null, dashboard: { deletedAt: null } },
    include: { dashboard: true },
  });

  if (rel === null) return null;

  return {
    dashboardUser: DashboardUserSchema.parse(rel),
    dashboard: DashboardSchema.parse(rel.dashboard),
  };
}

export async function findFirstUserDashboard(userId: string): Promise<Dashboard | null> {
  try {
    const prismaUserDashboard = await prisma.userDashboard.findFirst({
      where: {
        userId,
        deletedAt: null,
        dashboard: { deletedAt: null },
      },
      include: {
        dashboard: true,
      },
    });

    if (prismaUserDashboard === null) {
      return null;
    }

    return DashboardSchema.parse(prismaUserDashboard.dashboard);
  } catch {
    console.error("Error while finding user's first dashboard");
    throw new Error('Faild to find dashboard');
  }
}

export async function findSoleUserDashboard(userId: string): Promise<Dashboard | null> {
  try {
    const prismaUserDashboards = await prisma.userDashboard.findMany({
      where: {
        userId,
        deletedAt: null,
        dashboard: { deletedAt: null },
      },
      include: {
        dashboard: true,
      },
      take: 2,
    });

    if (prismaUserDashboards.length !== 1) {
      return null;
    }

    return DashboardSchema.parse(prismaUserDashboards[0].dashboard);
  } catch (error) {
    console.error("Error while finding user's sole dashboard:", error);
    throw new Error('Failed to find dashboard');
  }
}

export async function findAllUserDashboards(userId: string): Promise<DashboardWithMemberCount[]> {
  try {
    const prismaUserDashboards = await prisma.userDashboard.findMany({
      where: {
        userId,
        deletedAt: null,
        dashboard: { deletedAt: null },
      },
      include: {
        dashboard: {
          include: {
            _count: {
              select: { userAccess: { where: { deletedAt: null } } },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return prismaUserDashboards.map((userDashboard) =>
      DashboardWithMemberCountSchema.parse({
        ...userDashboard.dashboard,
        memberCount: userDashboard.dashboard._count.userAccess,
      }),
    );
  } catch (error) {
    console.error("Error while finding user's dashboards:", error);
    throw new Error('Failed to find user dashboards');
  }
}

/** The user's live memberships on dashboards that aren't deleted, newest membership first. */
export async function findUserMemberships(userId: string): Promise<DashboardMembership[]> {
  const rows = await prisma.userDashboard.findMany({
    where: { userId, deletedAt: null, dashboard: { deletedAt: null } },
    select: {
      role: true,
      dashboard: {
        select: { id: true, siteId: true, domain: true, settings: { select: { aiAccessEnabled: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map((row) =>
    DashboardMembershipSchema.parse({
      dashboardId: row.dashboard.id,
      siteId: row.dashboard.siteId,
      domain: row.dashboard.domain,
      role: row.role,
      // settings are created on first read, and AI access starts on
      aiAccessEnabled: row.dashboard.settings?.aiAccessEnabled ?? true,
    }),
  );
}

export async function findOwnedDashboards(userId: string): Promise<Dashboard[]> {
  try {
    const prismaUserDashboards = await prisma.userDashboard.findMany({
      where: {
        userId,
        role: 'owner',
        deletedAt: null,
        dashboard: { deletedAt: null },
      },
      include: {
        dashboard: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return prismaUserDashboards.map((userDashboard) => DashboardSchema.parse(userDashboard.dashboard));
  } catch (error) {
    console.error("Error while finding user's owned dashboards:", error);
    throw new Error('Failed to find owned dashboards');
  }
}

export async function findMemberDashboardsCount(userId: string): Promise<number> {
  try {
    const prismaUserDashboards = await prisma.userDashboard.count({
      where: {
        userId,
        role: { notIn: ['owner'] },
        deletedAt: null,
        dashboard: { deletedAt: null },
      },
    });

    return prismaUserDashboards;
  } catch (error) {
    console.error("Error while finding user's member dashboards count:", error);
    throw new Error('Failed to find member dashboards count');
  }
}

export async function createDashboard(data: DashboardWriteData): Promise<Dashboard> {
  try {
    const validatedData = DashboardWriteSchema.parse(data);

    const prismaDashboard = await prisma.dashboard.create({
      data: {
        domain: validatedData.domain,
        siteId: validatedData.siteId,
        userAccess: {
          create: {
            userId: validatedData.userId,
            role: 'owner',
          },
        },
        settings: {
          create: {
            ...DEFAULT_DASHBOARD_SETTINGS,
          },
        },
        config: {
          create: {
            ...DEFAULT_SITE_CONFIG_VALUES,
          },
        },
      },
    });

    return DashboardSchema.parse(prismaDashboard);
  } catch (error) {
    console.error('Error creating dashboard:', error);
    throw new Error('Failed to create dashboard.');
  }
}

export async function getUserSiteIds(userId: string): Promise<string[]> {
  try {
    const dashboards = await prisma.userDashboard.findMany({
      where: { userId, deletedAt: null, dashboard: { deletedAt: null } },
      include: {
        dashboard: {
          select: { siteId: true },
        },
      },
    });

    return dashboards.map((userDashboard) => userDashboard.dashboard.siteId);
  } catch (error) {
    console.error('Failed to get user site IDs:', error);
    return [];
  }
}

export async function findDashboardOwner(dashboardId: string): Promise<{ userId: string } | null> {
  try {
    const owner = await prisma.userDashboard.findFirst({
      where: {
        dashboardId,
        role: 'owner',
        deletedAt: null,
        dashboard: { deletedAt: null },
      },
      select: { userId: true },
    });
    return owner;
  } catch (error) {
    console.error('Error finding dashboard owner:', error);
    return null;
  }
}

export async function getOwnedSiteIds(userId: string, includeDeleted = false): Promise<string[]> {
  const sites = await getOwnedSitesWithDomain(userId, includeDeleted);
  return sites.map((site) => site.siteId);
}

export async function getOwnedSitesWithDomain(
  userId: string,
  includeDeleted = false,
): Promise<Array<{ siteId: string; domain: string }>> {
  try {
    const dashboards = await prisma.userDashboard.findMany({
      where: {
        userId,
        role: 'owner',
        deletedAt: null,
        dashboard: includeDeleted ? {} : { deletedAt: null },
      },
      select: {
        dashboard: {
          select: { siteId: true, domain: true },
        },
      },
    });

    return dashboards.map((userDashboard) => ({
      siteId: userDashboard.dashboard.siteId,
      domain: userDashboard.dashboard.domain,
    }));
  } catch (error) {
    console.error('Failed to get owned sites with domain:', error);
    return [];
  }
}

/**
 * The one place a dashboard is deleted: soft-deletes the dashboards, releases their live status pages'
 * slugs and custom domains, and cancels pending invitations. The pages share the dashboards' deletedAt
 * so a restore can tell them from pages the owner deleted earlier. Returns the released slugs.
 */
export async function softDeleteDashboardsWith(
  tx: Prisma.TransactionClient,
  dashboardIds: string[],
): Promise<string[]> {
  const deletedAt = new Date();
  await tx.dashboard.updateMany({ where: { id: { in: dashboardIds }, deletedAt: null }, data: { deletedAt } });
  const released = await tx.statusPage.updateManyAndReturn({
    where: { dashboardId: { in: dashboardIds }, deletedAt: null },
    data: { deletedAt },
    select: { slug: true },
  });
  await tx.dashboardInvitation.updateMany({
    where: { dashboardId: { in: dashboardIds }, status: 'pending' },
    data: { status: 'cancelled' },
  });
  return released.map((page) => page.slug);
}

export async function deleteDashboard(dashboardId: string): Promise<string[]> {
  try {
    return await prisma.$transaction((tx) => softDeleteDashboardsWith(tx, [dashboardId]));
  } catch (error) {
    console.error(`Error deleting dashboard ${dashboardId}:`, error);
    throw new Error(`Failed to delete dashboard ${dashboardId}.`);
  }
}

export async function updateDashboardDomain(dashboardId: string, domain: string): Promise<Dashboard> {
  try {
    const result = await prisma.dashboard.update({
      where: { id: dashboardId },
      data: { domain },
    });

    // Update siteConfig updatedAt to trigger cache sync in backend
    await prisma.siteConfig
      .update({
        where: { dashboardId },
        data: { updatedAt: new Date() },
      })
      .catch((e) => console.error('Failed to touch SiteConfig for cache sync:', e));

    return DashboardSchema.parse(result);
  } catch (error) {
    console.error(`Error updating dashboard domain ${dashboardId}:`, error);
    throw new Error('Failed to update dashboard domain.');
  }
}

const PUBLIC_SETTINGS_SELECT = { isPublic: true, publicSlug: true, publicEnabledPages: true } as const;

function toPublicDashboardSettings(row: {
  isPublic: boolean;
  publicSlug: string | null;
  publicEnabledPages: string[];
}): PublicDashboardSettings {
  return PublicDashboardSettingsSchema.parse({
    isPublic: row.isPublic,
    slug: row.publicSlug,
    enabledPages: row.publicEnabledPages,
  });
}

export class PublicSlugTakenError extends Error {
  constructor() {
    super('Public slug is already taken');
    this.name = 'PublicSlugTakenError';
  }
}

export async function findPublicDashboardSettings(dashboardId: string): Promise<PublicDashboardSettings | null> {
  const row = await prisma.dashboard.findFirst({
    where: { id: dashboardId, deletedAt: null },
    select: PUBLIC_SETTINGS_SELECT,
  });
  return row ? toPublicDashboardSettings(row) : null;
}

/** Slugs from `candidates` held by live dashboards other than `excludeDashboardId`. */
export async function findTakenPublicSlugs(candidates: string[], excludeDashboardId?: string): Promise<string[]> {
  const rows = await prisma.dashboard.findMany({
    where: {
      publicSlug: { in: candidates },
      deletedAt: null,
      ...(excludeDashboardId ? { id: { not: excludeDashboardId } } : {}),
    },
    select: { publicSlug: true },
  });
  return rows.flatMap((row) => (row.publicSlug ? [row.publicSlug] : []));
}

/** Throws PublicSlugTakenError when another live dashboard holds the slug (partial unique index). */
export async function updatePublicDashboardSettings(
  dashboardId: string,
  updates: PublicDashboardSettingsUpdate,
): Promise<PublicDashboardSettings> {
  try {
    const row = await prisma.dashboard.update({
      where: { id: dashboardId, deletedAt: null },
      data: {
        isPublic: updates.isPublic,
        publicSlug: updates.slug,
        publicEnabledPages: updates.enabledPages,
      },
      select: PUBLIC_SETTINGS_SELECT,
    });
    return toPublicDashboardSettings(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new PublicSlugTakenError();
    }
    console.error(`Error updating public settings for dashboard ${dashboardId}:`, error);
    throw new Error('Failed to update public dashboard settings');
  }
}

export async function findOnboardingDashboardCandidates(
  createdAfter: Date,
  limit: number,
): Promise<OnboardingDashboardCandidate[]> {
  try {
    const dashboards = await prisma.dashboard.findMany({
      where: {
        deletedAt: null,
        createdAt: { gt: createdAfter },
        userAccess: {
          some: {
            role: 'owner',
            deletedAt: null,
            user: { deletedAt: null, disabledAt: null },
          },
        },
      },
      select: {
        id: true,
        siteId: true,
        domain: true,
        createdAt: true,
        userAccess: {
          where: { role: 'owner', deletedAt: null, user: { deletedAt: null, disabledAt: null } },
          orderBy: { createdAt: 'asc' },
          take: 1,
          select: {
            user: { select: { id: true, email: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });

    return dashboards.flatMap((d) => {
      const owner = d.userAccess[0]?.user;
      if (!owner) return [];
      return [
        OnboardingDashboardCandidateSchema.parse({
          dashboardId: d.id,
          siteId: d.siteId,
          domain: d.domain,
          createdAt: d.createdAt,
          ownerUserId: owner.id,
          ownerEmail: owner.email,
          ownerName: owner.name,
        }),
      ];
    });
  } catch (error) {
    console.error('Error finding onboarding dashboard candidates:', error);
    throw new Error('Failed to find onboarding dashboard candidates');
  }
}

export async function findAllDashboardIds(): Promise<string[]> {
  try {
    const dashboards = await prisma.dashboard.findMany({ where: { deletedAt: null }, select: { id: true } });
    return dashboards.map((d) => d.id);
  } catch (error) {
    console.error('Error fetching all dashboard ids:', error);
    throw new Error('Failed to fetch dashboard ids');
  }
}

export async function findAllDashboardsWithSiteConfig(): Promise<DashboardWithSiteConfig[]> {
  try {
    const dashboards = await prisma.dashboard.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        siteId: true,
        domain: true,
        config: true,
      },
    });
    return dashboards.map((d) =>
      DashboardWithSiteConfigSchema.parse({
        dashboardId: d.id,
        siteId: d.siteId,
        domain: d.domain,
        config: d.config,
      }),
    );
  } catch (error) {
    console.error('Error fetching dashboards with config:', error);
    throw new Error('Failed to fetch dashboards with config');
  }
}

export async function findDashboardMembers(dashboardId: string): Promise<DashboardMember[]> {
  try {
    const members = await prisma.userDashboard.findMany({
      where: { dashboardId, deletedAt: null },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });

    return members.map((m) => DashboardMemberSchema.parse(m));
  } catch (error) {
    console.error('Error finding dashboard members:', error);
    throw new Error('Failed to find dashboard members');
  }
}

export async function addDashboardMember(
  dashboardId: string,
  userId: string,
  role: DashboardRole,
): Promise<DashboardMember> {
  try {
    const member = await prisma.userDashboard.create({
      data: {
        dashboardId,
        userId,
        role,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
      },
    });

    return DashboardMemberSchema.parse(member);
  } catch (error) {
    console.error('Error adding dashboard member:', error);
    throw new Error('Failed to add dashboard member');
  }
}

export async function updateMemberRole(
  dashboardId: string,
  userId: string,
  role: DashboardRole,
  options: { revokeHeatmapCaptureLinks: boolean },
): Promise<DashboardMember> {
  try {
    const member = await prisma.$transaction(async (tx) => {
      const liveMember = await tx.userDashboard.findFirstOrThrow({
        where: { userId, dashboardId, deletedAt: null },
        select: { id: true },
      });
      const updated = await tx.userDashboard.update({
        where: { id: liveMember.id },
        data: { role },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
        },
      });
      if (options.revokeHeatmapCaptureLinks) {
        await tx.heatmapCaptureLink.deleteMany({ where: { dashboardId, createdById: userId } });
      }
      return updated;
    });

    return DashboardMemberSchema.parse(member);
  } catch (error) {
    console.error('Error updating member role:', error);
    throw new Error('Failed to update member role');
  }
}

export async function removeMember(dashboardId: string, userId: string, removedById: string): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.userDashboard.updateMany({
        where: { userId, dashboardId, deletedAt: null },
        data: { deletedAt: new Date(), deletedById: removedById },
      });
      if (count === 0) throw new Error('No live membership to remove');
      await tx.heatmapCaptureLink.deleteMany({ where: { dashboardId, createdById: userId } });
    });
  } catch (error) {
    console.error('Error removing member:', error);
    throw new Error('Failed to remove member');
  }
}
