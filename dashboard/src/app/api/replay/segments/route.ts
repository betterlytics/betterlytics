import { constants, createGzip } from 'node:zlib';
import { type NextRequest, NextResponse } from 'next/server';
import { resolveDashboardAuthResult } from '@/auth/api-auth';
import { MAX_REPLAY_STREAMS_PER_PROCESS } from '@/lib/clickhouse';
import { createConcurrencyCap } from '@/lib/concurrency-cap';
import {
  replayStreamDurationSeconds,
  replayStreamsOpen,
  replayStreamsRefusedTotal,
} from '@/lib/replay-stream.metrics';
import { STREAM_HIGH_WATER_MARK, throughNodeTransform } from '@/lib/web-stream-pipeline';
import {
  getDemoReplayFixturePath,
  openReplaySegmentStream,
  type ReplaySegmentStream,
} from '@/services/analytics/sessionReplays.service';

const MAX_STREAMS_PER_USER = 3;
// A per-user refusal is almost always a just-aborted stream whose slot frees within ms
const RETRY_AFTER_SECONDS = { key: 1, total: 5 } as const;
// A frozen tab keeps its socket open but reads nothing; without this its slot is never freed
const STREAM_IDLE_TIMEOUT_MS = 30_000;
const acquireStreamSlot = createConcurrencyCap(MAX_STREAMS_PER_USER, MAX_REPLAY_STREAMS_PER_PROCESS);

// No completion flag exists, only ended_at; a session idle for an hour has ended and its
// bytes never change again, so the browser may skip revalidation. Only for a day though: a
// longer copy would outlive retention, deletion and revoked access on the viewer's device.
// Younger sessions revalidate after a minute: this endpoint is playback, not a realtime feed.
const SETTLED_AFTER_MS = 60 * 60_000;
const SETTLED_CACHE = 'private, max-age=86400, immutable';
const LIVE_CACHE = 'private, max-age=60';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const dashboardId = params.get('dashboardId');
  const sessionId = params.get('sessionId');
  if (!dashboardId || !sessionId || !/^\d+$/.test(sessionId)) {
    return new NextResponse(null, { status: 400 });
  }

  const result = await resolveDashboardAuthResult(dashboardId);
  if (result.error) {
    return new NextResponse(null, { status: result.error === 'unauthenticated' ? 401 : 403 });
  }
  if (result.context.isDemo) {
    const fixturePath = getDemoReplayFixturePath(sessionId);
    return fixturePath
      ? new NextResponse(null, { status: 307, headers: { Location: fixturePath } })
      : new NextResponse(null, { status: 404 });
  }

  // Acquire before the ClickHouse/S3 work starts; release only via the pipeline callback.
  const slot = acquireStreamSlot(result.context.userId);
  if ('refused' in slot) {
    replayStreamsRefusedTotal.inc({ reason: slot.refused === 'key' ? 'user' : 'process' });
    return new NextResponse(null, {
      status: 429,
      headers: { 'Retry-After': String(RETRY_AFTER_SECONDS[slot.refused]) },
    });
  }
  replayStreamsOpen.inc();
  const endTimer = replayStreamDurationSeconds.startTimer();
  let released = false;
  const release = (outcome: 'ok' | 'aborted' | 'error' | 'not_found') => {
    if (released) return;
    released = true;
    slot.release();
    replayStreamsOpen.dec();
    endTimer({ outcome });
  };

  let opened: ReplaySegmentStream | null;
  try {
    opened = await openReplaySegmentStream(result.context, sessionId);
  } catch (error) {
    release('error');
    throw error;
  }
  if (!opened) {
    release('not_found');
    return new NextResponse(null, { status: 404 });
  }

  // Gzip is the payload, not a Content-Encoding: Next 15.5.29+ drops a route's own Content-Encoding,
  // and its built-in compression skips route handler responses, so the player inflates the body.
  // zlib with a sync flush per chunk, not CompressionStream: the latter buffers until end of input
  // Spread because ZlibOptions omits highWaterMark, though zlib streams pass it to Transform
  const buffering = { highWaterMark: STREAM_HIGH_WATER_MARK };
  const body = throughNodeTransform(
    opened.stream,
    createGzip({ flush: constants.Z_SYNC_FLUSH, ...buffering }),
    (error) => {
      if (!error) return release('ok');
      // The browser cancelled: the user switched session or closed the tab. Ask the request, because
      // the error is whatever ended the pipeline first, and that is not always the cancel.
      if (request.signal.aborted) return release('aborted');
      console.error('[replay] stream failed mid-download:', error);
      release('error');
    },
    STREAM_IDLE_TIMEOUT_MS,
  );
  const settled = Date.now() - opened.endedAt.getTime() > SETTLED_AFTER_MS;

  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/gzip',
      'Cache-Control': settled ? SETTLED_CACHE : LIVE_CACHE,
      'X-Accel-Buffering': 'no',
    },
  });
}
