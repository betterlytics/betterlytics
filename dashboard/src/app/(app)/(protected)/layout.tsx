import { redirect } from 'next/navigation';
import { requireAuth } from '@/auth/auth-actions';
import TimezoneCookieInitializer from './TimezoneCookieInitializer';
import UserThemeInitializer from './UserThemeInitializer';
import { isUserInvitedDashboardMemberAction } from '@/app/actions/index.actions';
import { env } from '@/lib/env';
import { DevWidget } from '@/components/dev/DevWidget';
import { getUserSubscription } from '@/repositories/postgres/subscription.repository';
import { freePlan } from '@/lib/billing/catalog';
import { getCachedUserSettings } from '@/services/account/userSettings.service';
import { UserSettingsProvider } from '@/contexts/UserSettingsProvider';
import { PublicEnvironmentVariablesProvider } from '@/contexts/PublicEnvironmentVariablesContextProvider';
import { BillingFlowProvider } from '@/contexts/BillingFlowProvider';
import { getPublicEnvironmentVariables } from '@/services/system/environment.service';
import { WhatsNew } from '@/components/changelog/WhatsNew';
import { WhatsNewProvider } from '@/contexts/WhatsNewProvider';

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAuth();

  if (!session.user.onboardingCompletedAt) {
    const userInvited = await isUserInvitedDashboardMemberAction();
    if (!userInvited.success || !userInvited.data) {
      redirect('/onboarding');
    }
  }

  const initialSettings = await getCachedUserSettings(session.user.id);

  const publicEnvironmentVariables = getPublicEnvironmentVariables();

  return (
    <PublicEnvironmentVariablesProvider publicEnvironmentVariables={publicEnvironmentVariables}>
      <UserSettingsProvider initialSettings={initialSettings}>
        <BillingFlowProvider>
          <TimezoneCookieInitializer />
          <UserThemeInitializer theme={initialSettings.theme} />
          <WhatsNewProvider whatsNew={<WhatsNew />}>{children}</WhatsNewProvider>
          {env.IS_DEVELOPMENT && <DevWidgetLoader userId={session.user.id} />}
        </BillingFlowProvider>
      </UserSettingsProvider>
    </PublicEnvironmentVariablesProvider>
  );
}

async function DevWidgetLoader({ userId }: { userId: string }) {
  const subscription = await getUserSubscription(userId);
  return <DevWidget initialPlanId={subscription?.planId ?? freePlan().id} />;
}
