import 'server-only';

import { randomBytes } from 'crypto';
import { getTranslations } from 'next-intl/server';
import { UserException } from '@/lib/exceptions';
import {
  createDashboardApiKey as createDashboardApiKeyRecord,
  findDashboardApiKeyByHash,
  findDashboardApiKeys,
  revokeDashboardApiKey as revokeDashboardApiKeyRecord,
  touchDashboardApiKeyLastUsed,
} from '@/repositories/postgres/dashboardApiKey.repository';
import { expiresAtFromLifetime, hashToken } from '@/services/dashboard/mcpToken.service';
import {
  DASHBOARD_API_KEY_PREFIX,
  type DashboardApiKey,
  type DashboardApiKeyCredential,
} from '@/entities/dashboard/dashboardApiKey.entities';
import type { McpTokenLifetime } from '@/entities/dashboard/mcpToken.entities';

function generateDashboardApiKey(): string {
  return `${DASHBOARD_API_KEY_PREFIX}${randomBytes(16).toString('hex')}`;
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

type ValidateDashboardApiKeyResult =
  { valid: true; key: DashboardApiKeyCredential } | { valid: false; reason: string };

/** Dashboard AI access isn't read: it only governs MCP. */
export async function validateDashboardApiKey(plainKey: string): Promise<ValidateDashboardApiKeyResult> {
  const key = await findDashboardApiKeyByHash(hashToken(plainKey));

  if (!key) {
    return { valid: false, reason: 'Invalid API key' };
  }

  if (key.expiresAt && key.expiresAt < new Date()) {
    return { valid: false, reason: 'API key has expired' };
  }

  // not awaited, like an MCP token's: a failed write doesn't fail the request
  touchDashboardApiKeyLastUsed(key.id).catch((error) => {
    console.error('Failed to record API key use:', { keyId: key.id, error });
  });

  return { valid: true, key };
}
