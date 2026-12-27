'server-only';

import { getUserBillingData } from '@/actions/billing.action';
import type { PlanCapabilities } from './capabilities';
import { UserException } from '@/lib/exceptions';
import { isFeatureEnabled } from '@/lib/feature-flags';
import { entitledPlan, selfHostedPlan } from '@/lib/billing/catalog';
import { findDashboardOwner } from '@/repositories/postgres/dashboard.repository';
import { getUserSubscription } from '@/repositories/postgres/subscription.repository';

export async function getUserCapabilities(): Promise<PlanCapabilities> {
  if (!isFeatureEnabled('enableBilling')) {
    return selfHostedPlan().capabilities;
  }

  const billing = await getUserBillingData();

  if (!billing.success) {
    throw new Error('Unable to verify subscription status');
  }

  return entitledPlan(billing.data.subscription).capabilities;
}

export async function getDashboardCapabilities(dashboardId: string): Promise<PlanCapabilities> {
  if (!isFeatureEnabled('enableBilling')) {
    return selfHostedPlan().capabilities;
  }

  const owner = await findDashboardOwner(dashboardId);
  if (!owner) {
    throw new Error('Dashboard owner not found');
  }

  const subscription = await getUserSubscription(owner.userId);
  if (!subscription) {
    throw new Error('Unable to verify subscription status');
  }

  return entitledPlan(subscription).capabilities;
}

export function requireCapability(allowed: boolean, message: string): void {
  if (!allowed) {
    throw new UserException(message);
  }
}

export async function canDashboardReceiveReports(dashboardId: string): Promise<boolean> {
  try {
    const capabilities = await getDashboardCapabilities(dashboardId);
    return capabilities.emailReports.emailReportsEnabled;
  } catch {
    return false;
  }
}

export async function canDashboardUseRevenue(dashboardId: string): Promise<boolean> {
  try {
    const capabilities = await getDashboardCapabilities(dashboardId);
    return capabilities.revenue.revenueEnabled;
  } catch {
    return false;
  }
}

export async function canUseStatusPageCustomDomain(dashboardId: string): Promise<boolean> {
  try {
    const capabilities = await getDashboardCapabilities(dashboardId);
    return capabilities.statusPages.customDomain;
  } catch {
    return false;
  }
}
