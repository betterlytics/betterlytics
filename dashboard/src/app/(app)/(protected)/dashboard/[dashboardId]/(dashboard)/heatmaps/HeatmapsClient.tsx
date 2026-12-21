'use client';

import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FileText } from 'lucide-react';
import { trpc } from '@/trpc/client';
import { useBAQueryParams } from '@/trpc/hooks';
import { useDashboardId } from '@/hooks/use-dashboard-id';
import { useDashboardAuth } from '@/contexts/DashboardAuthProvider';
import { Skeleton } from '@/components/ui/skeleton';
import {
  HEATMAP_PAGE_LIMIT,
  HeatmapDeviceSchema,
  type HeatmapDevice,
} from '@/entities/analytics/clickHeatmap.entities';
import { FrameMessage, FrameSpinner, FrameView, HeatmapFrame } from './HeatmapFrame';
import { HeatmapDeviceTabs } from './HeatmapDeviceTabs';
import { HeatmapPagePicker } from './HeatmapPagePicker';
import { HeatmapPanel } from './HeatmapPanel';
import { HeatmapLoadError, SetUpHeatmapsMessage } from './HeatmapsEmptyState';
import { defaultHeatmapDevice, selectHeatmapPage } from './heatmapSelection';

function useHeatmapSelection() {
  const searchParams = useSearchParams();
  const path = searchParams?.get('path') || undefined;
  const parsedDevice = HeatmapDeviceSchema.safeParse(searchParams?.get('device'));
  const device = parsedDevice.success ? parsedDevice.data : undefined;
  const capture = searchParams?.get('capture') || undefined;

  const setSelection = useCallback((next: { path?: string; device?: HeatmapDevice; capture?: string }) => {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const query = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  }, []);

  return { path, device, capture, setSelection };
}

export function HeatmapsClient() {
  const t = useTranslations('components.heatmaps');
  const dashboardId = useDashboardId();
  const { isDemo } = useDashboardAuth();
  const { input, options } = useBAQueryParams();
  const selection = useHeatmapSelection();

  const hasDataQuery = trpc.clickHeatmap.hasData.useQuery({ dashboardId });
  // Unknown when the check fails, which only costs the setup prompt
  const siteHasClicks = hasDataQuery.isError ? true : hasDataQuery.data;
  const pagesQuery = trpc.clickHeatmap.pages.useQuery(input, options);
  const pages = useMemo(() => pagesQuery.data ?? [], [pagesQuery.data]);
  const truncated = pages.length >= HEATMAP_PAGE_LIMIT;
  // The demo opens on the home page while it has a capture of it
  const chosenPath = selection.path ?? (isDemo && pages.some((page) => page.url === '/') ? '/' : undefined);
  const {
    path: selectedPath,
    devices: devicesWithData,
    options: pageOptions,
  } = useMemo(() => selectHeatmapPage(pages, chosenPath, truncated), [pages, chosenPath, truncated]);
  const device = selection.device ?? defaultHeatmapDevice(devicesWithData);

  // Defaults go into the address once known, so a new period never moves to another page or device
  const { setSelection } = selection;
  const pinned = selection.path !== undefined && selection.device !== undefined;
  useEffect(() => {
    if (!pinned && selectedPath && !pagesQuery.isPlaceholderData) setSelection({ path: selectedPath, device });
  }, [pinned, selectedPath, device, pagesQuery.isPlaceholderData, setSelection]);

  let content;
  let contentKey: string;
  if (pagesQuery.isPending || (!selectedPath && siteHasClicks === undefined)) {
    contentKey = 'loading';
    content = <FrameSpinner />;
  } else if (!selectedPath && pagesQuery.isError) {
    contentKey = 'error';
    content = <HeatmapLoadError onRetry={() => void pagesQuery.refetch()} retrying={pagesQuery.isFetching} />;
  } else if (!selectedPath) {
    contentKey = siteHasClicks === false ? 'setup' : 'noPages';
    content =
      siteHasClicks === false ? (
        <SetUpHeatmapsMessage />
      ) : (
        <FrameMessage
          icon={<FileText className='h-5 w-5' />}
          title={t('empty.noPages')}
          description={t('empty.widenRange')}
        />
      );
  } else {
    contentKey = `page/${selectedPath}|${device}`;
    content = (
      <HeatmapPanel
        url={selectedPath}
        device={device}
        siteHasClicks={siteHasClicks}
        selectedCaptureId={selection.capture}
        onSelectCapture={(capture) => setSelection({ capture })}
      />
    );
  }

  return (
    <HeatmapFrame
      page={
        pagesQuery.isPending ? (
          <Skeleton className='mx-1.5 h-4 w-40' />
        ) : (
          <HeatmapPagePicker
            pages={pageOptions}
            value={selectedPath}
            onValueChange={(path) => setSelection({ path, device: undefined, capture: undefined })}
          />
        )
      }
      devices={
        <HeatmapDeviceTabs
          value={device}
          devicesWithData={devicesWithData}
          onValueChange={(next) => setSelection({ device: next, capture: undefined })}
        />
      }
    >
      <FrameView viewKey={contentKey} holdable={contentKey === 'noPages'}>
        {content}
      </FrameView>
    </HeatmapFrame>
  );
}
