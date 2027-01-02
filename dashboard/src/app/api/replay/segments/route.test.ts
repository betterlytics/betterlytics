import { describe, it, expect, vi, beforeEach } from 'vitest';

const { endTimer } = vi.hoisted(() => ({ endTimer: vi.fn() }));

vi.mock('@/auth/api-auth', () => ({ resolveDashboardAuthResult: vi.fn() }));
vi.mock('@/lib/clickhouse', () => ({ MAX_REPLAY_STREAMS_PER_PROCESS: 100 }));
vi.mock('@/lib/replay-stream.metrics', () => ({
  replayStreamsOpen: { inc: vi.fn(), dec: vi.fn() },
  replayStreamsRefusedTotal: { inc: vi.fn() },
  replayStreamDurationSeconds: { startTimer: () => endTimer },
}));
vi.mock('@/services/analytics/sessionReplays.service', () => ({
  getDemoReplayFixturePath: vi.fn(),
  openReplaySegmentStream: vi.fn(),
}));

import { NextRequest } from 'next/server';
import { resolveDashboardAuthResult } from '@/auth/api-auth';
import { openReplaySegmentStream } from '@/services/analytics/sessionReplays.service';
import { GET } from './route';

const resolveAuth = vi.mocked(resolveDashboardAuthResult);
const openStream = vi.mocked(openReplaySegmentStream);

function request(signal: AbortSignal) {
  return new NextRequest('http://localhost/api/replay/segments?dashboardId=d1&sessionId=1', { signal });
}

function openSource() {
  let source!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      source = controller;
    },
  });
  openStream.mockResolvedValue({ stream, endedAt: new Date() });
  return source;
}

let userId = 0;
beforeEach(() => {
  vi.clearAllMocks();
  resolveAuth.mockResolvedValue({
    context: { userId: `user-${++userId}`, siteId: 'site', isDemo: false },
  } as Awaited<ReturnType<typeof resolveDashboardAuthResult>>);
});

describe('GET /api/replay/segments', () => {
  it('records a source failure after the viewer left as aborted', async () => {
    const source = openSource();
    const viewer = new AbortController();

    const response = await GET(request(viewer.signal));
    viewer.abort();
    source.error(new Error('socket hang up'));
    await expect(response.text()).rejects.toThrow();

    await vi.waitFor(() => expect(endTimer).toHaveBeenCalledWith({ outcome: 'aborted' }));
  });

  it('records a source failure while the viewer is still reading as an error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const source = openSource();

    const response = await GET(request(new AbortController().signal));
    source.enqueue(new Uint8Array(1024));
    source.error(new Error('socket hang up'));
    await expect(response.text()).rejects.toThrow();

    await vi.waitFor(() => expect(endTimer).toHaveBeenCalledWith({ outcome: 'error' }));
  });
});
