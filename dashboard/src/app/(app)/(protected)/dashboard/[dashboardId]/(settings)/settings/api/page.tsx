import { getTranslations } from 'next-intl/server';
import { env } from '@/lib/env';
import { getDashboardApiKeysAction } from '@/app/actions/dashboard/dashboardApiKey.action';
import SettingsPageHeader from '@/components/settings/SettingsPageHeader';
import SettingsSection from '@/components/settings/SettingsSection';
import { STATS_API_REQUESTS_PER_HOUR, STATS_API_REQUESTS_PER_MINUTE } from '@/lib/stats-api/rate-limit';
import { ApiKeysSection } from './ApiKeysSection';
import { StatsApiEndpoint } from './StatsApiEndpoint';

interface ApiPageProps {
  params: Promise<{
    dashboardId: string;
  }>;
}

export default async function ApiSettingsPage({ params }: ApiPageProps) {
  const { dashboardId } = await params;
  const view = await getDashboardApiKeysAction(dashboardId);
  const t = await getTranslations('dashboard.settings.apiKeys');
  const tSidebar = await getTranslations('dashboard.settings.sidebar');
  const endpointUrl = `${env.PUBLIC_BASE_URL}/api/v1/query`;

  return (
    <div>
      <SettingsPageHeader title={tSidebar('api')} />
      <div className='space-y-12'>
        <SettingsSection title={t('endpoint.title')} description={t('endpoint.description')}>
          <div>
            <StatsApiEndpoint endpointUrl={endpointUrl} />
            <p className='text-muted-foreground mt-1.5 text-xs'>
              {t('endpoint.limits', {
                perMinute: STATS_API_REQUESTS_PER_MINUTE,
                perHour: STATS_API_REQUESTS_PER_HOUR,
              })}
            </p>
          </div>
        </SettingsSection>
        <ApiKeysSection dashboardId={dashboardId} endpointUrl={endpointUrl} view={view} />
      </div>
    </div>
  );
}
