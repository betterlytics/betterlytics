'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import type { eventWithTime } from '@rrweb/types';
import { History, TriangleAlert } from 'lucide-react';
import { trpc } from '@/trpc/client';
import { useBAQueryParams } from '@/trpc/hooks';
import { useDashboardId } from '@/hooks/use-dashboard-id';
import { useDashboardAuth } from '@/contexts/DashboardAuthProvider';
import type { HeatmapDevice } from '@/entities/analytics/clickHeatmap.entities';
import type { HeatmapCapture } from '@/entities/analytics/heatmapCaptures.entities';
import { CaptureButton, CaptureHistoryMenu, useCaptureDetails } from './CaptureActions';
import { CaptureDialog, useCaptureOrigin } from './CaptureDialog';
import { FrameContent, FrameLabel, FrameMenuButton, FrameSpinner, FrameView } from './HeatmapFrame';
import { HeatmapLoadError, NoCaptureMessage, SetUpHeatmapsMessage } from './HeatmapsEmptyState';
import { SnapshotHeatmapView } from './SnapshotHeatmapView';

type HeatmapPanelProps = {
  url: string;
  device: HeatmapDevice;
  /** Whether the site has any heatmap clicks at all, undefined while loading */
  siteHasClicks: boolean | undefined;
  selectedCaptureId: string | undefined;
  onSelectCapture: (captureId: string | undefined) => void;
};

/**
 * Picks the background for a page and device: the chosen or newest capture, else a prompt to
 * capture. A site without any heatmap clicks gets the setup prompt instead of the capture prompt.
 * Mounted once per page and device, so a new period keeps showing the current data until new data
 * replaces it.
 */
export function HeatmapPanel({
  url,
  device,
  siteHasClicks,
  selectedCaptureId,
  onSelectCapture,
}: HeatmapPanelProps) {
  const t = useTranslations('components.heatmaps');
  const dashboardId = useDashboardId();
  const { isDemo, hasPermission } = useDashboardAuth();
  const originQuery = useCaptureOrigin(url, hasPermission('canCaptureHeatmaps'));
  const capturesQuery = trpc.heatmapCaptures.list.useQuery(
    { dashboardId, path: url },
    // A capture finished in its own window shows up once the editor is back here
    { enabled: !isDemo, refetchOnWindowFocus: 'always' },
  );
  // Only ever grows, so a background that failed never comes back and the order always ends
  const [unusable, setUnusable] = useState<ReadonlySet<string>>(new Set());
  const [capturing, setCapturing] = useState(false);
  const markUnusable = (key: string) =>
    setUnusable((current) => (current.has(key) ? current : new Set(current).add(key)));

  const pageCaptures = capturesQuery.data ?? [];
  const captures = pageCaptures.filter((item) => item.device === device);
  const capture = captures.find((item) => item.id === selectedCaptureId) ?? captures[0];
  // Public views have no captures (the query stays disabled)
  const capturesLoading = capturesQuery.isPending && !isDemo;
  const useCapture = capture !== undefined && !unusable.has(`capture/${capture.id}`);

  const openCapture = () => setCapturing(true);
  const captureButton = <CaptureButton onClick={openCapture} />;
  // A capture that failed to load stays reachable, to pick another one or delete it
  const history = !useCapture && capture && (
    <CaptureHistoryMenu
      captures={captures}
      shownCaptureId={capture.id}
      onSelect={onSelectCapture}
      trigger={
        <FrameMenuButton
          icon={<History className='size-3.5' />}
          label={t('capture.history', { count: captures.length })}
        />
      }
    />
  );

  let view: ReactNode;
  let viewKey: string;
  if (capturesLoading) {
    viewKey = 'loading';
    view = (
      <FrameContent actions={captureButton}>
        <FrameSpinner />
      </FrameContent>
    );
  } else if (useCapture) {
    viewKey = `capture/${capture.id}`;
    view = (
      <CaptureHeatmap
        url={url}
        device={device}
        capture={capture}
        captures={captures}
        onSelectCapture={onSelectCapture}
        actions={captureButton}
        onUnusable={() => markUnusable(`capture/${capture.id}`)}
      />
    );
  } else if (siteHasClicks === false) {
    viewKey = 'setup';
    view = (
      <FrameContent info={history} actions={captureButton}>
        <SetUpHeatmapsMessage />
      </FrameContent>
    );
  } else if (siteHasClicks === undefined) {
    viewKey = 'loading';
    view = (
      <FrameContent info={history} actions={captureButton}>
        <FrameSpinner />
      </FrameContent>
    );
  } else {
    viewKey = 'none';
    view = (
      <FrameContent
        info={
          <>
            {history}
            <FrameLabel icon={<TriangleAlert />} label={t('source.none')} tone='warning' />
          </>
        }
        actions={captureButton}
      >
        <NoCaptureMessage onCapture={openCapture} />
      </FrameContent>
    );
  }

  return (
    <>
      <FrameView viewKey={viewKey}>{view}</FrameView>
      {capturing && (
        <CaptureDialog
          pagePath={url}
          device={device}
          originQuery={originQuery}
          onClose={() => setCapturing(false)}
          onCaptured={onSelectCapture}
        />
      )}
    </>
  );
}

class SnapshotBusyError extends Error {}

function useSnapshotEvents(queryKey: unknown[], href: string, onUnusable: () => void) {
  const eventsQuery = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await fetch(href);
      if (response.status === 429) throw new SnapshotBusyError();
      if (!response.ok || !response.body) throw new Error(`Snapshot request failed with ${response.status}`);
      const gzipped = response.headers.get('Content-Type') === 'application/gzip';
      const body = gzipped ? response.body.pipeThrough(new DecompressionStream('gzip')) : response.body;
      return (await new Response(body).json()) as eventWithTime[];
    },
    staleTime: Infinity,
    // Too many loads at once (quick device switches) is retried; anything else falls back
    retry: (failureCount, error) => error instanceof SnapshotBusyError && failureCount < 3,
    retryDelay: 1000,
  });

  // An expired, deleted or unreadable snapshot falls back to the next background
  useEffect(() => {
    if (eventsQuery.isError) onUnusable();
  }, [eventsQuery.isError, onUnusable]);

  return eventsQuery.data;
}

type SnapshotBodyProps = {
  url: string;
  device: HeatmapDevice;
  width: number;
  events: eventWithTime[] | undefined;
  info: ReactNode;
  actions: ReactNode;
  onUnusable: () => void;
};

function SnapshotBody({ url, device, width, events, info, actions, onUnusable }: SnapshotBodyProps) {
  const { input, options } = useBAQueryParams();
  const anchorsQuery = trpc.clickHeatmap.anchors.useQuery({ ...input, url, device, width }, options);

  return (
    <FrameContent info={info} actions={actions}>
      {events && anchorsQuery.data ? (
        <SnapshotHeatmapView
          events={events}
          device={device}
          viewportWidth={width}
          anchors={anchorsQuery.data}
          onUnusable={onUnusable}
        />
      ) : !anchorsQuery.data && anchorsQuery.isError ? (
        <HeatmapLoadError onRetry={() => void anchorsQuery.refetch()} retrying={anchorsQuery.isFetching} />
      ) : (
        <FrameSpinner />
      )}
    </FrameContent>
  );
}

type CaptureHeatmapProps = {
  url: string;
  device: HeatmapDevice;
  capture: HeatmapCapture;
  captures: HeatmapCapture[];
  onSelectCapture: (captureId: string) => void;
  actions: ReactNode;
  onUnusable: () => void;
};

function CaptureHeatmap({
  url,
  device,
  capture,
  captures,
  onSelectCapture,
  actions,
  onUnusable,
}: CaptureHeatmapProps) {
  const t = useTranslations('components.heatmaps');
  const dashboardId = useDashboardId();
  const details = useCaptureDetails();
  const href = `/api/heatmap/captures/${encodeURIComponent(capture.id)}?${new URLSearchParams({ dashboardId })}`;
  const events = useSnapshotEvents(['heatmap-capture', dashboardId, capture.id], href, onUnusable);
  const { date } = details(capture);

  return (
    <SnapshotBody
      url={url}
      device={device}
      width={capture.viewportWidth}
      events={events}
      info={
        <CaptureHistoryMenu
          captures={captures}
          shownCaptureId={capture.id}
          onSelect={onSelectCapture}
          trigger={<FrameMenuButton label={t('source.capture', { date })} />}
        />
      }
      actions={actions}
      onUnusable={onUnusable}
    />
  );
}
