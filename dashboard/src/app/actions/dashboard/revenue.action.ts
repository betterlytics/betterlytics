'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { withDashboardAuthContext, withDashboardMutationAuthContext } from '@/auth/auth-actions';
import type { AuthContext } from '@/entities/auth/authContext.entities';
import {
  ConnectInputSchema,
  CredentialsInputSchema,
  ProductIdsInputSchema,
  type ConnectInput,
  type ConnectResult,
  type RevenueSettingsView,
} from '@/entities/payments/paymentSettings.entities';
import { getDashboardCapabilities } from '@/lib/billing/capabilityAccess';
import { revenueValidator } from '@/lib/billing/validators';
import { isFeatureEnabled } from '@/lib/feature-flags';
import { hasPermission } from '@/lib/permissions';
import {
  choosePaymentProducts,
  connectPaymentProvider,
  disconnectPaymentProvider,
  getRevenueSettings,
  replacePaymentCredentials,
} from '@/services/payments/connections.service';

const ConnectionIdSchema = z.string().min(1).max(64);

/** A key goes in through here, so nothing below ever logs or returns what was sent. */
const manageRevenue = <Args extends unknown[], Ret>(action: (ctx: AuthContext, ...args: Args) => Promise<Ret>) =>
  withDashboardMutationAuthContext(
    async (ctx: AuthContext, ...args: Args): Promise<Ret> => {
      if (!isFeatureEnabled('enableRevenue')) throw new Error('Revenue is turned off');
      const result = await action(ctx, ...args);
      revalidatePath(`/dashboard/${ctx.dashboardId}`, 'layout');
      return result;
    },
    { permission: 'canManageSettings' },
  );

async function requireRevenuePlan(dashboardId: string): Promise<void> {
  const { revenue } = await getDashboardCapabilities(dashboardId);
  await (await revenueValidator(revenue)).access().validate();
}

/** Null for members who can't change it. */
export const getRevenueSettingsAction = withDashboardAuthContext(
  async (ctx: AuthContext): Promise<RevenueSettingsView | null> => {
    if (!isFeatureEnabled('enableRevenue') || ctx.isDemo) return null;
    return hasPermission(ctx.role, 'canManageSettings') ? getRevenueSettings(ctx) : null;
  },
);

export const connectPaymentProviderAction = manageRevenue(
  async (ctx: AuthContext, input: ConnectInput): Promise<ConnectResult> => {
    const { provider, credentials } = ConnectInputSchema.parse(input);
    await requireRevenuePlan(ctx.dashboardId);
    return connectPaymentProvider(ctx.dashboardId, provider, credentials);
  },
);

export const replacePaymentCredentialsAction = manageRevenue(
  async (ctx: AuthContext, connectionId: string, credentials: Record<string, string>): Promise<ConnectResult> => {
    await requireRevenuePlan(ctx.dashboardId);
    return replacePaymentCredentials(
      ctx.dashboardId,
      ConnectionIdSchema.parse(connectionId),
      CredentialsInputSchema.parse(credentials),
    );
  },
);

export const choosePaymentProductsAction = manageRevenue(
  async (ctx: AuthContext, connectionId: string, productIds: string[]): Promise<void> => {
    await choosePaymentProducts(
      ctx.dashboardId,
      ConnectionIdSchema.parse(connectionId),
      ProductIdsInputSchema.parse(productIds),
    );
  },
);

export const disconnectPaymentProviderAction = manageRevenue(
  async (ctx: AuthContext, connectionId: string): Promise<void> => {
    await disconnectPaymentProvider(ctx.dashboardId, ConnectionIdSchema.parse(connectionId));
  },
);
