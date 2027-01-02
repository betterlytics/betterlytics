import 'server-only';

import { getSessionReplays } from '@/repositories/clickhouse/index.repository';
import { getReplaySessionMeta, getSessionReplayById } from '@/repositories/clickhouse/sessionReplays.repository';
import { readerFor, type ReplaySegmentReader } from '@/repositories/replaySegments.repository';
import { replayStorage } from '@/lib/env';
import { DEMO_SESSION_REPLAYS } from '@/constants/demoSessionReplays';
import type { AuthContext } from '@/entities/auth/authContext.entities';
import type { SessionReplay } from '@/entities/analytics/sessionReplays.entities';
import { BASiteQuery } from '@/entities/analytics/analyticsQuery.entities';
import { demoNow, demoReplayWindow } from '@/utils/demoData';

const STREAM_PREFETCH_AHEAD = 4;
// S3 ingest checks only a segment's first bytes, so a stored segment can be a gzip bomb. The tracker
// cuts segments near 256 KiB of JSON; these leave ample headroom and bound what one replay can inflate.
const MAX_SEGMENT_INFLATED_BYTES = 64 * 1024 * 1024;
const MAX_SESSION_INFLATED_BYTES = 1024 * 1024 * 1024;
const NEWLINE = new Uint8Array([0x0a]);
const MAX_UINT64 = BigInt('18446744073709551615');

export async function getSessionReplaysForSite(
  authContext: AuthContext,
  siteQuery: BASiteQuery,
  limit: number,
  offset: number,
): Promise<SessionReplay[]> {
  if (authContext.isDemo) {
    return getDemoSessionReplays(authContext.siteId)
      .filter((replay) => replay.started_at >= siteQuery.startDate && replay.started_at <= siteQuery.endDate)
      .slice(offset, offset + limit);
  }
  return getSessionReplays(siteQuery, limit, offset);
}

export async function getSessionReplayForSite(
  authContext: AuthContext,
  sessionId: string,
): Promise<SessionReplay | null> {
  // A malformed id can't exist, so it's not found rather than a query error
  if (!isUInt64(sessionId)) return null;
  if (authContext.isDemo) {
    return getDemoSessionReplays(authContext.siteId).find((replay) => replay.session_id === sessionId) ?? null;
  }
  return getSessionReplayById(authContext.siteId, sessionId);
}

function isUInt64(value: string): boolean {
  return /^\d{1,20}$/.test(value) && BigInt(value) <= MAX_UINT64;
}

function getDemoSessionReplays(siteId: string): SessionReplay[] {
  const now = demoNow();
  return DEMO_SESSION_REPLAYS.map(({ endedMinutesAgo, ...replay }) => {
    const recorded = demoReplayWindow({ endedMinutesAgo, duration: replay.duration }, now);
    const startedAt = new Date(recorded.startedAt);
    return {
      ...replay,
      site_id: siteId,
      started_at: startedAt,
      ended_at: new Date(recorded.endedAt),
      date: startedAt.toISOString().slice(0, 10),
      s3_prefix: '',
    };
  });
}

export function getDemoReplayFixturePath(sessionId: string): string | null {
  const known = DEMO_SESSION_REPLAYS.some((replay) => replay.session_id === sessionId);
  return known ? `/demo-replays/${sessionId}.ndjson` : null;
}

export type ReplaySegmentStream = { stream: ReadableStream<Uint8Array>; endedAt: Date };

export async function openReplaySegmentStream(
  authContext: AuthContext,
  sessionId: string,
): Promise<ReplaySegmentStream | null> {
  const { siteId } = authContext;
  const meta = await getReplaySessionMeta(siteId, sessionId);
  // A missing or unrecognized marker falls back to the deployment's active mode; in a
  // ClickHouse-only deploy the S3 reader is unreachable that way (its client throws).
  const storage = meta?.storage === 's3' || meta?.storage === 'clickhouse' ? meta.storage : replayStorage;
  const reader = readerFor(storage);
  const segments = await reader.list(siteId, sessionId);
  if (segments.length === 0) return null;
  // A segment row without a session row is a race at ingest; treat it as still recording.
  const endedAt = meta?.endedAt ?? new Date();
  const stream = reader.stream
    ? await reader.stream(siteId, sessionId)
    : toReadableStream(
        streamSegments(
          reader,
          siteId,
          sessionId,
          segments.map((segment) => segment.filename),
        ),
      );
  return { stream, endedAt };
}

function toReadableStream(chunks: AsyncGenerator<Uint8Array>): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await chunks.next();
      if (done) {
        controller.close();
        return;
      }
      controller.enqueue(value);
    },
    cancel() {
      void chunks.return(undefined);
    },
  });
}

type StoredSegment = { blob: Blob; gzip: boolean };

// NDJSON, one line per segment. Prefetch buffers only the stored bytes; the inflated JSON passes
// through chunk by chunk, so no segment is ever held whole.
async function* streamSegments(
  reader: ReplaySegmentReader,
  siteId: string,
  sessionId: string,
  filenames: string[],
): AsyncGenerator<Uint8Array> {
  const inflight: Promise<StoredSegment | null>[] = [];
  let next = 0;
  const startNext = () => {
    if (next < filenames.length) {
      const pending = reader.getSegment(siteId, sessionId, filenames[next++]).then(readStoredSegment);
      pending.catch(() => {});
      inflight.push(pending);
    }
  };
  for (let i = 0; i < STREAM_PREFETCH_AHEAD; i++) startNext();
  let sessionBytes = 0;
  while (inflight.length > 0) {
    const segment = await inflight.shift()!;
    startNext();
    if (!segment) continue;
    let segmentBytes = 0;
    const chunks = inflate(segment).getReader();
    try {
      for (let read = await chunks.read(); !read.done; read = await chunks.read()) {
        segmentBytes += read.value.byteLength;
        sessionBytes += read.value.byteLength;
        if (segmentBytes > MAX_SEGMENT_INFLATED_BYTES || sessionBytes > MAX_SESSION_INFLATED_BYTES) {
          throw new Error('Replay inflates past its size cap');
        }
        yield read.value;
      }
    } finally {
      chunks.cancel().catch(() => {});
    }
    if (segmentBytes > 0) yield NEWLINE;
  }
}

async function readStoredSegment(
  segment: Awaited<ReturnType<ReplaySegmentReader['getSegment']>>,
): Promise<StoredSegment | null> {
  if (!segment) return null;
  if (typeof segment.body === 'string') return { blob: new Blob([segment.body]), gzip: false };
  return { blob: await new Response(segment.body).blob(), gzip: segment.contentEncoding === 'gzip' };
}

function inflate({ blob, gzip }: StoredSegment): ReadableStream<Uint8Array> {
  return gzip ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob.stream();
}
