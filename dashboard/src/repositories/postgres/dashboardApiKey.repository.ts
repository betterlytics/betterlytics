import type { Prisma } from '@prisma/client';
import prisma from '@/lib/postgres';
import {
  CreateDashboardApiKeyData,
  CreateDashboardApiKeySchema,
  DashboardApiKey,
  DashboardApiKeyCredential,
  DashboardApiKeyCredentialSchema,
  DashboardApiKeySchema,
} from '@/entities/dashboard/dashboardApiKey.entities';

function keySelect(dashboardId: string) {
  return {
    id: true,
    name: true,
    lastFour: true,
    createdAt: true,
    lastUsedAt: true,
    expiresAt: true,
    creator: {
      select: {
        name: true,
        email: true,
        deletedAt: true,
        disabledAt: true,
        dashboardAccess: { where: { dashboardId, deletedAt: null }, select: { dashboardId: true }, take: 1 },
      },
    },
  } satisfies Prisma.DashboardApiKeySelect;
}

type KeyRow = Prisma.DashboardApiKeyGetPayload<{ select: ReturnType<typeof keySelect> }>;

// The creator's access follows the rule for connected agents (findDashboardMcpConnections): an account that isn't
// deleted or disabled, with a live membership of this dashboard
function toDashboardApiKey({ creator, ...key }: KeyRow): DashboardApiKey {
  return DashboardApiKeySchema.parse({
    ...key,
    creator: creator && {
      name: creator.name,
      email: creator.email,
      deletedAt: creator.deletedAt,
      hasAccess: creator.deletedAt === null && creator.disabledAt === null && creator.dashboardAccess.length > 0,
    },
  });
}

export async function createDashboardApiKey(
  data: CreateDashboardApiKeyData,
  tokenHash: string,
): Promise<DashboardApiKey> {
  const validatedData = CreateDashboardApiKeySchema.parse(data);

  const row = await prisma.dashboardApiKey.create({
    data: { ...validatedData, tokenHash },
    select: keySelect(validatedData.dashboardId),
  });

  return toDashboardApiKey(row);
}

/** The dashboard's unrevoked keys, newest first, whatever their creator's membership or account state. */
export async function findDashboardApiKeys(dashboardId: string): Promise<DashboardApiKey[]> {
  const rows = await prisma.dashboardApiKey.findMany({
    where: { dashboardId, revokedAt: null },
    orderBy: { createdAt: 'desc' },
    select: keySelect(dashboardId),
  });

  return rows.map(toDashboardApiKey);
}

/** Returns how many keys were revoked: 0 when the dashboard has no such live key. */
export async function revokeDashboardApiKey(id: string, dashboardId: string): Promise<number> {
  const { count } = await prisma.dashboardApiKey.updateMany({
    where: { id, dashboardId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return count;
}

/**
 * The unrevoked key with this hash on a dashboard that isn't deleted, expired or not. Its creator isn't checked: a key
 * belongs to the dashboard and outlives its creator leaving it, being disabled or being deleted.
 */
export async function findDashboardApiKeyByHash(tokenHash: string): Promise<DashboardApiKeyCredential | null> {
  const row = await prisma.dashboardApiKey.findFirst({
    where: { tokenHash, revokedAt: null, dashboard: { deletedAt: null } },
    select: { id: true, dashboardId: true, expiresAt: true, dashboard: { select: { siteId: true } } },
  });

  if (!row) return null;

  const { dashboard, ...key } = row;
  return DashboardApiKeyCredentialSchema.parse({ ...key, siteId: dashboard.siteId });
}

const LAST_USED_WRITE_INTERVAL_MS = 60_000;

/** Records a use at most once a minute per key, so a busy key doesn't write on every request. */
export async function touchDashboardApiKeyLastUsed(id: string): Promise<void> {
  const now = new Date();
  await prisma.dashboardApiKey.updateMany({
    where: {
      id,
      OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: new Date(now.getTime() - LAST_USED_WRITE_INTERVAL_MS) } }],
    },
    data: { lastUsedAt: now },
  });
}
