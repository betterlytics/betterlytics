'server-only';

import type { RevenueScope } from '@/entities/analytics/revenue.entities';
import type { AuthContext } from '@/entities/auth/authContext.entities';
import { canDashboardUseRevenue } from '@/lib/billing/capabilityAccess';
import { isFeatureEnabled } from '@/lib/feature-flags';
import { hasPermission } from '@/lib/permissions';
import { findPaymentScopes } from '@/repositories/postgres/paymentConnection.repository';
import { getDashboardSettings } from '@/services/dashboard/dashboardSettings.service';

/** Until the first import has seen what customers pay in. */
const DEFAULT_CURRENCY = 'USD';

export type RevenueAccess =
  | { allowed: true; scope: RevenueScope }
  | { allowed: false; reason: 'turned_off' | 'no_permission' | 'plan' | 'not_connected' };

/**
 * The one check for who sees revenue. Pages, exports and MCP can only read payments with the scope it returns, so
 * none of them can forget it. Public links and the demo never get one.
 */
export async function getRevenueAccess({
  dashboardId,
  siteId,
  role,
  isDemo,
}: Pick<AuthContext, 'dashboardId' | 'siteId' | 'role' | 'isDemo'>): Promise<RevenueAccess> {
  if (!isFeatureEnabled('enableRevenue')) return { allowed: false, reason: 'turned_off' };
  if (isDemo) return { allowed: false, reason: 'no_permission' };

  const settings = await getDashboardSettings(dashboardId);
  if (!hasPermission(role, 'canViewRevenue') && !settings.revenueVisibleToMembers) {
    return { allowed: false, reason: 'no_permission' };
  }

  const connections = await findPaymentScopes(dashboardId);
  if (connections.length === 0) return { allowed: false, reason: 'not_connected' };
  if (!(await canDashboardUseRevenue(dashboardId))) return { allowed: false, reason: 'plan' };

  const live = connections.filter(({ mode }) => mode === 'live');
  return {
    allowed: true,
    scope: {
      siteId,
      connections: live.length > 0 ? live : connections,
      currency: settings.revenueCurrency ?? DEFAULT_CURRENCY,
      isTest: live.length === 0,
    },
  };
}
