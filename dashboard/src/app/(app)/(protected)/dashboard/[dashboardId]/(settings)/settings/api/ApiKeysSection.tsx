'use client';

import { useTranslations } from 'next-intl';
import SettingsSection from '@/components/settings/SettingsSection';
import { useCapabilities, useUpgrade } from '@/contexts/CapabilitiesProvider';
import { ApiKeyList } from './ApiKeyList';
import { CreateApiKeyButton } from './CreateApiKeyButton';
import type { DashboardApiKeysView } from '@/app/actions/dashboard/dashboardApiKey.action';

interface ApiKeysSectionProps {
  dashboardId: string;
  endpointUrl: string;
  view: DashboardApiKeysView;
}

/** Keys stay listed and can be revoked on a plan without the stats API, but none can be created. */
export function ApiKeysSection({ dashboardId, endpointUrl, view }: ApiKeysSectionProps) {
  const t = useTranslations('dashboard.settings.apiKeys');
  const { isLoading } = useCapabilities();
  const { locked, plan } = useUpgrade((c) => c.statsApi.statsApiEnabled);
  const upgradePlan = isLoading ? null : plan;

  return (
    <SettingsSection
      title={t('title')}
      description={t('description')}
      upgradePlan={upgradePlan}
      headerExtra={<CreateApiKeyButton dashboardId={dashboardId} endpointUrl={endpointUrl} locked={locked} />}
    >
      {view.canManage ? (
        <>
          {upgradePlan && view.keys.length > 0 && (
            <p className='text-muted-foreground px-1 text-sm'>{t('paused', { plan: upgradePlan.name })}</p>
          )}
          <ApiKeyList dashboardId={dashboardId} keys={view.keys} />
        </>
      ) : (
        <p className='text-muted-foreground px-1 py-2 text-sm'>{t('noAccess')}</p>
      )}
    </SettingsSection>
  );
}
