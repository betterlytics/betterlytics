'use server';

import { z } from 'zod';
import { DashboardSettings, DashboardSettingsUpdateSchema } from '@/entities/dashboard/dashboardSettings.entities';
import { withDashboardAuthContext, withDashboardMutationAuthContext } from '@/auth/auth-actions';
import { AuthContext } from '@/entities/auth/authContext.entities';
import * as SettingsService from '@/services/dashboard/dashboardSettings.service';

/** A public page sends its settings to every visitor's browser, so nothing private may be among them. */
const HIDDEN_FROM_THE_PUBLIC = {
  weeklyReportRecipients: [],
  monthlyReportRecipients: [],
  revenueVisibleToMembers: false,
  revenueCurrency: null,
} satisfies Partial<DashboardSettings>;

export const getDashboardSettingsAction = withDashboardAuthContext(
  async (ctx: AuthContext): Promise<DashboardSettings> => {
    const settings = await SettingsService.getDashboardSettings(ctx.dashboardId);
    return ctx.isDemo ? { ...settings, ...HIDDEN_FROM_THE_PUBLIC } : settings;
  },
);

export const updateDashboardSettingsAction = withDashboardMutationAuthContext(
  async (ctx: AuthContext, updates: z.input<typeof DashboardSettingsUpdateSchema>): Promise<DashboardSettings> => {
    const data = DashboardSettingsUpdateSchema.parse(updates);
    return await SettingsService.updateDashboardSettings(ctx.dashboardId, data);
  },
  { permission: 'canManageSettings' },
);
