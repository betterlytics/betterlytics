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

function request(signal?: AbortSignal) {
  return new NextRequest('http://localhost/api/replay/segments?dashboardId=d1&sessionId=1', { signal });
}

function sourceOf(opts: { failAfter?: number } = {}) {
  let pulls = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (opts.failAfter !== undefined && pulls >= opts.failAfter) {
        controller.error(new Error('source failed'));
        return;
      }
      pulls++;
      controller.enqueue(new Uint8Array(1024));
    },
  });
}

let userId = 0;
beforeEach(() => {
  vi.clearAllMocks();
  resolveAuth.mockResolvedValue({
    context: { userId: `user-${++userId}`, siteId: 'site', isDemo: false },
  } as Awaited<ReturnType<typeof resolveDashboardAuthResult>>);
});

describe('GET /api/replay/segments', () => {
  it('records a viewer cancel mid-download as aborted', async () => {
    openStream.mockResolvedValue({ stream: sourceOf(), endedAt: new Date() });
    const viewer = new AbortController();

    const response = await GET(request(viewer.signal));
    const reader = response.body!.getReader();
    await reader.read();
    viewer.abort();
    await reader.cancel();

    await vi.waitFor(() => expect(endTimer).toHaveBeenCalledWith({ outcome: 'aborted' }));
  });

  it('records a source failure while the viewer is still reading as an error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    openStream.mockResolvedValue({ stream: sourceOf({ failAfter: 2 }), endedAt: new Date() });

    const response = await GET(request(new AbortController().signal));
    await expect(response.text()).rejects.toThrow();

    await vi.waitFor(() => expect(endTimer).toHaveBeenCalledWith({ outcome: 'error' }));
  });
});
