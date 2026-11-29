import 'server-only';

import { randomBytes } from 'crypto';
import { getTranslations } from 'next-intl/server';
import { UserException } from '@/lib/exceptions';
import {
  createDashboardApiKey as createDashboardApiKeyRecord,
  findDashboardApiKeys,
  revokeDashboardApiKey as revokeDashboardApiKeyRecord,
} from '@/repositories/postgres/dashboardApiKey.repository';
import { expiresAtFromLifetime, hashToken } from '@/services/dashboard/mcpToken.service';
import type { DashboardApiKey } from '@/entities/dashboard/dashboardApiKey.entities';
import type { McpTokenLifetime } from '@/entities/dashboard/mcpToken.entities';

function generateDashboardApiKey(): string {
  return `bla_${randomBytes(16).toString('hex')}`;
}

export async function createDashboardApiKey(
  dashboardId: string,
  userId: string,
  name: string,
  lifetime: McpTokenLifetime,
): Promise<DashboardApiKey & { plainKey: string }> {
  const plainKey = generateDashboardApiKey();
  const row = await createDashboardApiKeyRecord(
    {
      dashboardId,
      name,
      lastFour: plainKey.slice(-4),
      createdBy: userId,
      expiresAt: expiresAtFromLifetime(lifetime),
    },
    hashToken(plainKey),
  );
  return { ...row, plainKey };
}

export async function listDashboardApiKeys(dashboardId: string): Promise<DashboardApiKey[]> {
  return findDashboardApiKeys(dashboardId);
}

export async function revokeDashboardApiKey(dashboardId: string, keyId: string): Promise<void> {
  if ((await revokeDashboardApiKeyRecord(keyId, dashboardId)) === 0) {
    const t = await getTranslations('validation.dashboardApiKeys');
    throw new UserException(t('notFound'));
  }
}
