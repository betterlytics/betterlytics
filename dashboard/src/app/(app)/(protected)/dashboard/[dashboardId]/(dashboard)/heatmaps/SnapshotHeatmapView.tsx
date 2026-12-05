'use client';

import { useEffect, useRef, useState } from 'react';
import rrwebPlayer from 'rrweb-player';
import 'rrweb-player/dist/style.css';
import type { eventWithTime } from '@rrweb/types';
import {
  HEATMAP_DEVICE_WINDOW_RANGES,
  HEATMAP_MAX_PAGE_HEIGHT,
  type HeatmapClickAnchor,
  type HeatmapClickPoint,
  type HeatmapDevice,
} from '@/entities/analytics/clickHeatmap.entities';
import { useIsMobile } from '@/hooks/use-mobile';
import { useResizeObserver } from '@/hooks/use-resize-observer';
import { useDebounce } from '@/hooks/useDebounce';
import { drawHeat, maxCountOf } from './heatCanvas';
import { useFrameLoading } from './HeatmapFrame';
import { findInDocument, placeClicks } from './placeClicks';
import { fillCanvasHeight, snapshotEvents, windowHeight } from './snapshotEvents';

const FONTS_WAIT_MS = 1500;

// The paused player would freeze CSS animations at their first frame, which hides anything that
// fades in. A zero duration jumps entrances to their end state and stops loops, so clicks are
// placed on the settled layout. A transition would keep a part at its old size for a while when
// the window changes.
const SETTLE_ANIMATIONS =
  '*, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important; transition: none !important; }';

// Images still load after the layout width is fitted; a scrollbar appearing then would narrow it
const RESERVE_SCROLLBAR = 'html { scrollbar-gutter: stable !important; }';

type SnapshotHeatmapViewProps = {
  events: eventWithTime[];
  device: HeatmapDevice;
  viewportWidth: number;
  anchors: HeatmapClickAnchor[];
  onUnusable: () => void;
};

/**
 * Draws a page layout from an rrweb full snapshot (scripts blocked by the player's sandbox) and
 * the heat inside its document, so the heat scrolls with the page and with fixed, sticky and
 * scrolling parts of it. Clicks land on their element; clicks whose element can't be found on this
 * layout are left out. New clicks only redraw the heat, so the layout and its scroll stay put.
 */
export function SnapshotHeatmapView({
  events,
  device,
  viewportWidth,
  anchors,
  onUnusable,
}: SnapshotHeatmapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const size = useDebounce(useResizeObserver(containerRef), 200);
  const isMobile = useIsMobile();
  const [layout, setLayout] = useState<{ iframe: HTMLIFrameElement; capturedHeight: number } | null>(null);
  const callbacks = useRef({ onUnusable });
  callbacks.current = { onUnusable };
  useFrameLoading(layout === null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || size.width === 0 || size.height === 0) return;
    const slice = snapshotEvents(events);
    if (!slice) {
      callbacks.current.onUnusable();
      return;
    }

    frame.innerHTML = '';
    let player: rrwebPlayer | undefined;
    const destroy = () => {
      try {
        player?.pause();
      } catch {}
      (player as unknown as { $destroy?: () => void } | undefined)?.$destroy?.();
      frame.innerHTML = '';
    };

    // A capture holds whatever DOM the captured page had, so one rrweb can't rebuild makes this
    // background unusable instead of taking down the page
    let replayer: ReturnType<rrwebPlayer['getReplayer']>;
    try {
      player = new rrwebPlayer({
        target: frame,
        props: {
          events: isMobile ? fillCanvasHeight(slice, viewportWidth, size) : slice,
          autoPlay: false,
          showController: false,
          width: size.width,
          height: size.height,
          maxScale: 1,
          mouseTail: false,
          skipInactive: false,
          pauseAnimation: false,
          insertStyleRules: [SETTLE_ANIMATIONS, RESERVE_SCROLLBAR],
        },
      });
      // Pausing just past the last event applies all of them; events at the pause time itself wait
      player.goto(slice[slice.length - 1].timestamp - slice[0].timestamp + 1, false);
      replayer = player.getReplayer();
      replayer.enableInteract();
    } catch (error) {
      console.error('[heatmaps] snapshot could not be rebuilt:', error);
      destroy();
      callbacks.current.onUnusable();
      return;
    }
    const activePlayer = player;

    let cancelled = false;
    void (async () => {
      await settled(replayer.iframe.contentDocument);
      if (cancelled) return;
      await fitLayoutWidth(replayer.iframe, viewportWidth, HEATMAP_DEVICE_WINDOW_RANGES[device], () =>
        activePlayer.triggerResize(),
      );
      const doc = replayer.iframe.contentDocument;
      if (cancelled || !doc?.documentElement) return;
      // The player restores the scroll the capture was taken at; the heatmap opens at the top of the page
      doc.defaultView?.scrollTo(0, 0);
      setLayout({ iframe: replayer.iframe, capturedHeight: windowHeight(slice) });
    })().catch((error) => {
      if (cancelled) return;
      console.error('[heatmaps] snapshot layout failed:', error);
      callbacks.current.onUnusable();
    });

    return () => {
      cancelled = true;
      setLayout(null);
      destroy();
    };
  }, [events, device, viewportWidth, size, isMobile]);

  useEffect(() => {
    const doc = layout?.iframe.contentDocument;
    const view = doc?.defaultView;
    if (!layout || !doc?.documentElement || !view) return;
    const { iframe, capturedHeight } = layout;
    const { scrollX, scrollY } = view;
    // A phone's taller window pushes down what is below a screen-high part, so elements are found
    // in the captured window and only located in the shown one. Nothing is painted in between.
    iframe.style.height = `${capturedHeight}px`;
    const placed = placeClicks(anchors, findInDocument(doc), doc.documentElement.scrollHeight, () => {
      iframe.style.height = '';
      view.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
    });
    const drawn = drawHeatLayers(doc, placed);
    return () => drawn.forEach((layer) => layer.remove());
  }, [layout, anchors]);

  return (
    <div className='h-full p-4 sm:p-6'>
      <div
        ref={containerRef}
        className='[&_.replayer-wrapper>iframe]:ring-border h-full w-full [&_.replayer-mouse]:!hidden [&_.replayer-wrapper>iframe]:shadow-xl [&_.replayer-wrapper>iframe]:ring-1 [&_.rr-player]:!bg-transparent [&_.rr-player]:!shadow-none [&_.rr-player\_\_frame]:!overflow-visible'
      >
        <div ref={frameRef} className='h-full w-full' />
      </div>
    </div>
  );
}

// Layout depends on web fonts; give them a moment, then let the page lay out
async function settled(doc: Document | null) {
  if (!doc) return;
  await Promise.race([doc.fonts?.ready, new Promise((resolve) => setTimeout(resolve, FONTS_WAIT_MS))]);
  await nextLayout();
}

function nextLayout() {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

// The frame is sized to the recorded window with its scrollbar, which the capturing browser may
// have drawn narrower or not at all. Adding the viewer's own scrollbar on top lays the page out
// at the width the clicks were recorded at. Scrollbars differ between the two browsers, so the
// width is kept inside the device's range, where CSS breakpoints pick the device's layout.
async function fitLayoutWidth(
  iframe: HTMLIFrameElement,
  layoutWidth: number,
  windowRange: { min: number; max: number },
  rescale: () => void,
) {
  const view = iframe.contentWindow;
  const root = iframe.contentDocument?.documentElement;
  if (!view || !root) return;
  const width = Math.min(
    windowRange.max,
    Math.max(windowRange.min, layoutWidth + view.innerWidth - root.clientWidth),
  );
  if (width === view.innerWidth) return;
  iframe.setAttribute('width', String(width));
  rescale();
  await nextLayout();
}

// Heat on a fixed, sticky or scrolling part is drawn inside that part, so it stays on its
// element and is cut off with it. The page's layer covers the whole page, so links in the layout
// can't be followed while it still scrolls.
function drawHeatLayers(doc: Document, layers: Map<HTMLElement | null, HeatmapClickPoint[]>): HTMLElement[] {
  const maxCount = maxCountOf([...layers.values()].flat());
  const drawn: HTMLElement[] = [];
  for (const [host, points] of layers) {
    if (!host) continue;
    drawn.push(
      host.appendChild(
        heatLayer(doc, points, host.scrollWidth, host.scrollHeight, maxCount, 'pointer-events:none'),
      ),
    );
  }
  const root = doc.documentElement;
  drawn.push(
    root.appendChild(
      heatLayer(doc, layers.get(null) ?? [], root.scrollWidth, root.scrollHeight, maxCount, 'cursor:default'),
    ),
  );
  return drawn;
}

// Covers its host's scroll area, reaching past the top and left edges when an element sits
// there. A canvas shows nothing in the layout's script-free sandbox, so the heat is drawn here
// and shown there as a background. The layout's own styles reach a layer inside it, so every
// property is reset and set as important.
function heatLayer(
  doc: Document,
  points: HeatmapClickPoint[],
  scrollWidth: number,
  scrollHeight: number,
  maxCount: number,
  style: string,
) {
  const left = points.reduce((min, point) => Math.min(min, point.x), 0);
  const top = points.reduce((min, point) => Math.min(min, point.y), 0);
  const width = scrollWidth - left;
  const height = Math.min(Math.max(scrollHeight - top, 1), HEATMAP_MAX_PAGE_HEIGHT);
  const canvas = document.createElement('canvas');
  const shifted = points.map((point) => ({ ...point, x: point.x - left, y: point.y - top }));
  drawHeat(canvas, shifted, width, height, maxCount);

  const layer = doc.createElement('div');
  layer.style.cssText = [
    'all:revert',
    'position:absolute',
    `left:${left}px`,
    `top:${top}px`,
    `width:${width}px`,
    `height:${height}px`,
    'z-index:2147483647',
    `background:url("${canvas.toDataURL('image/png')}") 0 0 / 100% 100% no-repeat`,
    style,
  ]
    .map((declaration) => `${declaration} !important`)
    .join(';');
  return layer;
}
