import { getTranslations } from 'next-intl/server';
import { env } from '@/lib/env';
import { getDashboardApiKeysAction } from '@/app/actions/dashboard/dashboardApiKey.action';
import SettingsPageHeader from '@/components/settings/SettingsPageHeader';
import SettingsSection from '@/components/settings/SettingsSection';
import { ApiKeyList } from './ApiKeyList';
import { CreateApiKeyButton } from './CreateApiKeyButton';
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
          <StatsApiEndpoint endpointUrl={endpointUrl} />
        </SettingsSection>
        <SettingsSection
          title={t('title')}
          description={t('description')}
          headerExtra={<CreateApiKeyButton dashboardId={dashboardId} endpointUrl={endpointUrl} />}
        >
          {view.canManage ? (
            <ApiKeyList dashboardId={dashboardId} keys={view.keys} />
          ) : (
            <p className='text-muted-foreground px-1 py-2 text-sm'>{t('noAccess')}</p>
          )}
        </SettingsSection>
      </div>
    </div>
  );
}
