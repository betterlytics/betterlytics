import { notFound } from 'next/navigation';
import HeatmapsPage from '@/app/(app)/(protected)/dashboard/[dashboardId]/(dashboard)/heatmaps/page';
import { isFeatureEnabled } from '@/lib/feature-flags';

export default function PublicHeatmapsPage() {
  if (!isFeatureEnabled('isCloud')) notFound();
  return <HeatmapsPage />;
}
