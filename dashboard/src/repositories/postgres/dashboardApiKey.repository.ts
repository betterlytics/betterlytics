import prisma from '@/lib/postgres';
import {
  CreateDashboardApiKeyData,
  CreateDashboardApiKeySchema,
  DashboardApiKey,
  DashboardApiKeySchema,
} from '@/entities/dashboard/dashboardApiKey.entities';

const KEY_SELECT = {
  id: true,
  name: true,
  lastFour: true,
  createdAt: true,
  lastUsedAt: true,
  expiresAt: true,
  creator: { select: { name: true, email: true, deletedAt: true } },
} as const;

export async function createDashboardApiKey(
  data: CreateDashboardApiKeyData,
  tokenHash: string,
): Promise<DashboardApiKey> {
  const validatedData = CreateDashboardApiKeySchema.parse(data);

  const row = await prisma.dashboardApiKey.create({
    data: { ...validatedData, tokenHash },
    select: KEY_SELECT,
  });

  return DashboardApiKeySchema.parse(row);
}

/** The dashboard's unrevoked keys, newest first, whatever their creator's membership or account state. */
export async function findDashboardApiKeys(dashboardId: string): Promise<DashboardApiKey[]> {
  const rows = await prisma.dashboardApiKey.findMany({
    where: { dashboardId, revokedAt: null },
    orderBy: { createdAt: 'desc' },
    select: KEY_SELECT,
  });

  return rows.map((row) => DashboardApiKeySchema.parse(row));
}

/** Returns how many keys were revoked: 0 when the dashboard has no such live key. */
export async function revokeDashboardApiKey(id: string, dashboardId: string): Promise<number> {
  const { count } = await prisma.dashboardApiKey.updateMany({
    where: { id, dashboardId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return count;
}
