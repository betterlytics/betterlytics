'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { withDashboardAuthContext, withDashboardMutationAuthContext } from '@/auth/auth-actions';
import { AuthContext } from '@/entities/auth/authContext.entities';
import type { DashboardApiKey } from '@/entities/dashboard/dashboardApiKey.entities';
import {
  McpTokenLifetime,
  McpTokenLifetimeSchema,
  McpTokenNameSchema,
} from '@/entities/dashboard/mcpToken.entities';
import { getDashboardCapabilities } from '@/lib/billing/capabilityAccess';
import { statsApiValidator } from '@/lib/billing/validators';
import { hasPermission } from '@/lib/permissions';
import {
  createDashboardApiKey,
  listDashboardApiKeys,
  revokeDashboardApiKey,
} from '@/services/dashboard/dashboardApiKey.service';

const KeyIdSchema = z.string().min(1).max(64);

export type DashboardApiKeysView = { canManage: false } | { canManage: true; keys: DashboardApiKey[] };

/** Only owners and admins see the dashboard's keys. */
export const getDashboardApiKeysAction = withDashboardAuthContext(
  async (ctx: AuthContext): Promise<DashboardApiKeysView> => {
    if (!hasPermission(ctx.role, 'canManageSettings')) return { canManage: false };
    return { canManage: true, keys: await listDashboardApiKeys(ctx.dashboardId) };
  },
);

export const createDashboardApiKeyAction = withDashboardMutationAuthContext(
  async (ctx: AuthContext, name: string, lifetime: McpTokenLifetime) => {
    const validName = McpTokenNameSchema.parse(name);
    const validLifetime = McpTokenLifetimeSchema.parse(lifetime);
    const caps = await getDashboardCapabilities(ctx.dashboardId);
    await (await statsApiValidator(caps.statsApi)).access().validate();
    const created = await createDashboardApiKey(ctx.dashboardId, ctx.userId, validName, validLifetime);
    revalidatePath(`/dashboard/${ctx.dashboardId}/settings/api`);
    return created;
  },
  { permission: 'canManageSettings' },
);

export const revokeDashboardApiKeyAction = withDashboardMutationAuthContext(
  async (ctx: AuthContext, keyId: string) => {
    await revokeDashboardApiKey(ctx.dashboardId, KeyIdSchema.parse(keyId));
    revalidatePath(`/dashboard/${ctx.dashboardId}/settings/api`);
  },
  { permission: 'canManageSettings' },
);
