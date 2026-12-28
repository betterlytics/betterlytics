import { gzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/repositories/clickhouse/index.repository', () => ({ getSessionReplays: vi.fn() }));
vi.mock('@/repositories/clickhouse/sessionReplays.repository', () => ({
  getReplaySessionMeta: vi.fn(async () => ({ storage: 's3', endedAt: new Date('2026-12-09T14:45:01Z') })),
  getSessionReplayById: vi.fn(async () => null),
}));
vi.mock('@/repositories/replaySegments.repository', () => ({ readerFor: vi.fn() }));
vi.mock('@/lib/env', () => ({ replayStorage: 's3' }));

import { readerFor } from '@/repositories/replaySegments.repository';
import { getSessionReplayById } from '@/repositories/clickhouse/sessionReplays.repository';
import { getSessionReplayForSite, openReplaySegmentStream } from '@/services/analytics/sessionReplays.service';
import { DEMO_SESSION_REPLAYS } from '@/constants/demoSessionReplays';
import type { AuthContext } from '@/entities/auth/authContext.entities';

type StoredSegment = { body: string | ReadableStream; contentEncoding?: string } | null;

const authContext: AuthContext = {
  dashboardId: 'dashboard-1',
  userId: 'user-1',
  siteId: 'site-1',
  role: 'viewer',
  isDemo: false,
};

function serveSegments(segments: StoredSegment[]) {
  vi.mocked(readerFor).mockReturnValue({
    list: async () => segments.map((_, index) => ({ filename: `${index}.json`, sizeBytes: 0 })),
    getSegment: async (_siteId: string, _sessionId: string, filename: string) =>
      segments[Number.parseInt(filename, 10)],
  });
}

function gzipped(data: string | Buffer): StoredSegment {
  return { body: new Blob([new Uint8Array(gzipSync(data))]).stream(), contentEncoding: 'gzip' };
}

async function openStream() {
  const opened = await openReplaySegmentStream(authContext, '1');
  return opened!.stream;
}

describe('openReplaySegmentStream', () => {
  it('serves stored segments as NDJSON lines in order, skipping missing and empty ones', async () => {
    serveSegments([
      gzipped('[1]'),
      { body: new Blob(['[2]']).stream() },
      null,
      { body: '[3]' },
      { body: '' },
      gzipped('[4]'),
    ]);

    expect(await new Response(await openStream()).text()).toBe('[1]\n[2]\n[3]\n[4]\n');
  });

  it('errors a replay whose segment inflates past the cap instead of buffering it', async () => {
    serveSegments([gzipped('[1]'), gzipped(Buffer.alloc(80 * 1024 * 1024, 0x20)), gzipped('[3]')]);
    const reader = (await openStream()).getReader();
    let served = 0;

    const drain = async () => {
      for (;;) {
        const read = await reader.read();
        if (read.done) return;
        served += read.value.byteLength;
      }
    };

    await expect(drain()).rejects.toThrow('size cap');
    expect(served).toBeGreaterThan(64 * 1024 * 1024 - 64 * 1024);
    expect(served).toBeLessThanOrEqual(64 * 1024 * 1024 + 4);
  });
});

describe('getSessionReplayForSite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('looks the session up within the dashboard site', async () => {
    await getSessionReplayForSite(authContext, '16968594901253342157');

    expect(getSessionReplayById).toHaveBeenCalledWith('site-1', '16968594901253342157');
  });

  it.each(['', 'abc', '12a', '-1', '1.5', ' 1', '18446744073709551616', '1'.repeat(21)])(
    'treats the malformed id %j as not found without querying',
    async (sessionId) => {
      await expect(getSessionReplayForSite(authContext, sessionId)).resolves.toBeNull();
      expect(getSessionReplayById).not.toHaveBeenCalled();
    },
  );

  it('serves the demo dashboard from its fixtures', async () => {
    const demo = { ...authContext, isDemo: true };
    const fixtureId = DEMO_SESSION_REPLAYS[0].session_id;

    await expect(getSessionReplayForSite(demo, fixtureId)).resolves.toMatchObject({
      session_id: fixtureId,
      site_id: 'site-1',
    });
    await expect(getSessionReplayForSite(demo, '1')).resolves.toBeNull();
    expect(getSessionReplayById).not.toHaveBeenCalled();
  });
});
