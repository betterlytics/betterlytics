import { redirect } from 'next/navigation';
import { DashboardProvider } from './DashboardProvider';
import { getCurrentDashboardAction } from '@/app/actions/index.actions';
import { isFeatureEnabled } from '@/lib/feature-flags';
import { Suspense } from 'react';
import { fetchSiteId } from '@/app/actions/index.actions';
import { getPublicEnvironmentVariables } from '@/services/system/environment.service';
import { PublicEnvironmentVariablesProvider } from '@/contexts/PublicEnvironmentVariablesContextProvider';
import { env } from '@/lib/env';
import { getCachedAuthorizedContext, requireAuth } from '@/auth/auth-actions';
import { resolveDashboardAuthResult } from '@/auth/api-auth';
import { DashboardAuthProvider } from '@/contexts/DashboardAuthProvider';
import { InvitationJoinedToast } from '@/app/(app)/(protected)/InvitationJoinedToast';
import BATopbar from '@/components/topbar/BATopbar';
import { DashboardNavigationProvider } from '@/contexts/DashboardNavigationContext';
import ScrollReset from '@/components/ScrollReset';
import { TrackingScript } from './TrackingScript';
import { IntegrationManager } from './IntegrationManager';
import { getDashboardSettingsAction } from '@/app/actions/dashboard/dashboardSettings.action';
import { getRevenueAccess } from '@/services/payments/revenueAccess.service';

type DashboardLayoutProps = {
  params: Promise<{ dashboardId: string }>;
  children: React.ReactNode;
};

export default async function DashboardLayout({ children, params }: DashboardLayoutProps) {
  const session = await requireAuth();

  const { dashboardId } = await params;

  const authCtx = await getCachedAuthorizedContext(session.user.id, dashboardId);

  if (!authCtx) {
    if (env.DEMO_DASHBOARD_ID && dashboardId === env.DEMO_DASHBOARD_ID) {
      redirect(`/share/${dashboardId}`);
    }
    redirect('/dashboards');
  }

  const publicEnvironmentVariables = getPublicEnvironmentVariables();
  const [initialSettings, revenueAccess] = await Promise.all([
    getDashboardSettingsAction(dashboardId),
    getRevenueAccess(authCtx),
  ]);

  const shouldEnableTracking = isFeatureEnabled('enableDashboardTracking');
  let trackingSiteId: string | null = null;

  if (shouldEnableTracking) {
    try {
      trackingSiteId = await fetchSiteId(dashboardId);
    } catch (error) {
      console.error('Failed to fetch site ID for tracking:', error);
    }
  }

  return (
    <PublicEnvironmentVariablesProvider publicEnvironmentVariables={publicEnvironmentVariables}>
      <DashboardAuthProvider isDemo={false} role={authCtx.role} showsRevenue={revenueAccess.allowed}>
        <DashboardProvider initialSettings={initialSettings}>
          <DashboardNavigationProvider basePath='/dashboard' dashboardId={dashboardId} isDemo={false}>
            <InvitationJoinedToast />
            <section>
              <BATopbar />
              <main className='bg-background w-full overflow-x-hidden'>
                <ScrollReset />
                {children}
              </main>
              {trackingSiteId && <TrackingScript siteId={trackingSiteId} />}
              <Suspense>
                <IntegrationManager />
              </Suspense>
            </section>
          </DashboardNavigationProvider>
        </DashboardProvider>
      </DashboardAuthProvider>
    </PublicEnvironmentVariablesProvider>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ dashboardId: string }> }) {
  const { dashboardId } = await params;

  // The layout owns the no-access redirect, so the title falls back instead of redirecting too.
  const access = await resolveDashboardAuthResult(dashboardId);
  if (access.error) {
    return { title: 'Betterlytics' };
  }

  const dashboard = await getCurrentDashboardAction(dashboardId);

  return {
    title: `Betterlytics | ${dashboard.domain}`,
  };
}
