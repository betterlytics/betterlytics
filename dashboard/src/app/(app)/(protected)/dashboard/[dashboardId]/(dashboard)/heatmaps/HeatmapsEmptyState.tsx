'use client';

import { useTranslations } from 'next-intl';
import { Camera, ExternalLink as ExternalLinkIcon, MousePointerClick, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import ExternalLink from '@/components/ExternalLink';
import { useDashboardAuth } from '@/contexts/DashboardAuthProvider';
import { useBillingFlow } from '@/contexts/BillingFlowProvider';
import { useUpgrade } from '@/contexts/CapabilitiesProvider';
import { isUnlimitedCount } from '@/lib/billing/capabilities';
import type { HeatmapPageLimit } from './CaptureActions';
import { FrameMessage, FrameSpinner } from './HeatmapFrame';

/** For sites that have never sent a heatmap click */
export function SetUpHeatmapsMessage() {
  const t = useTranslations('components.heatmaps.empty');

  return (
    <FrameMessage
      icon={<MousePointerClick className='h-5 w-5' />}
      title={t('title')}
      description={t.rich('description', {
        code: (chunks) => <code className='bg-muted rounded px-1 py-0.5 font-mono text-xs'>{chunks}</code>,
      })}
    >
      <Button asChild size='sm'>
        <ExternalLink
          href='https://betterlytics.io/docs/integration/heatmaps'
          target='_blank'
          rel='noopener noreferrer'
        >
          <ExternalLinkIcon className='h-4 w-4' />
          {t('setUp')}
        </ExternalLink>
      </Button>
    </FrameMessage>
  );
}

/** For heatmap data that still failed to load after the query's own retries */
export function HeatmapLoadError({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  const t = useTranslations('components.heatmaps.loadError');

  return (
    <FrameMessage icon={<TriangleAlert className='h-5 w-5' />} title={t('title')}>
      <Button size='sm' variant='outline' className='cursor-pointer' disabled={retrying} onClick={onRetry}>
        {t('retry')}
      </Button>
    </FrameMessage>
  );
}

/** For a page and device without a background to draw the clicks on */
export function NoCaptureMessage({ onCapture, limit }: { onCapture: () => void; limit: HeatmapPageLimit }) {
  const t = useTranslations('components.heatmaps');
  const { hasPermission } = useDashboardAuth();
  const { openPlanPicker } = useBillingFlow();
  const { plan } = useUpgrade((caps) => caps.heatmaps.maxPages > limit.maxPages);
  const canCapture = hasPermission('canCaptureHeatmaps');

  if (canCapture && limit.pending) return <FrameSpinner />;

  if (canCapture && limit.atLimit) {
    const planPages = plan?.capabilities.heatmaps.maxPages;
    const description =
      plan && planPages !== undefined
        ? isUnlimitedCount(planPages)
          ? t('limit.descriptionUnlimited', { count: limit.maxPages, plan: plan.name })
          : t('limit.description', { count: limit.maxPages, plan: plan.name, planCount: planPages })
        : undefined;

    return (
      <FrameMessage
        icon={<Camera className='h-5 w-5' />}
        title={t('limit.title', { count: limit.maxPages })}
        description={description}
      >
        <div className='flex w-48 flex-col items-center gap-1.5'>
          <Progress
            value={Math.min(100, (limit.used / limit.maxPages) * 100)}
            color='currentColor'
            className='bg-muted text-foreground/60 h-1.5'
          />
          <span className='text-muted-foreground text-xs tabular-nums'>
            {t('limit.meter', { used: limit.used, count: limit.maxPages })}
          </span>
        </div>
        {plan && (
          <Button size='sm' className='cursor-pointer' onClick={() => openPlanPicker()}>
            {t('limit.upgrade', { plan: plan.name })}
          </Button>
        )}
      </FrameMessage>
    );
  }

  return (
    <FrameMessage
      icon={<Camera className='h-5 w-5' />}
      title={canCapture ? t('empty.noCaptureEditor') : t('empty.noCaptureViewer')}
    >
      {canCapture && (
        <Button size='sm' className='cursor-pointer' onClick={onCapture}>
          {t('capture.captureButton')}
        </Button>
      )}
    </FrameMessage>
  );
}
