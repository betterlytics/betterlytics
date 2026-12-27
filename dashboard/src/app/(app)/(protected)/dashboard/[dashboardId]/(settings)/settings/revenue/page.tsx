import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getRevenueSettingsAction } from '@/app/actions/dashboard/revenue.action';
import SettingsPageHeader from '@/components/settings/SettingsPageHeader';
import { isFeatureEnabled } from '@/lib/feature-flags';
import RevenueSettings from './RevenueSettings';

type RevenueSettingsPageProps = {
  params: Promise<{ dashboardId: string }>;
};

export default async function RevenueSettingsPage({ params }: RevenueSettingsPageProps) {
  if (!isFeatureEnabled('enableRevenue')) notFound();

  const { dashboardId } = await params;
  const [view, t] = await Promise.all([
    getRevenueSettingsAction(dashboardId),
    getTranslations('revenue.settings'),
  ]);

  return (
    <div>
      <SettingsPageHeader title={t('title')} />
      <p className='text-muted-foreground -mt-4 mb-6 text-sm'>{t('intro')}</p>
      {view ? <RevenueSettings view={view} /> : <p className='text-sm'>{t('membersOnly')}</p>}
    </div>
  );
}
