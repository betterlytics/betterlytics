import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { type NextRequest, NextResponse } from 'next/server';
import { resolveDashboardAuthResult } from '@/auth/api-auth';
import { createConcurrencyCap } from '@/lib/concurrency-cap';
import { HeatmapCapturesForbiddenError, openCaptureSnapshot } from '@/services/analytics/heatmapCaptures.service';

const gzipAsync = promisify(gzip);

// A capture is held in memory while it loads and compresses, up to 40 MB, so each user and
// process gets only a few loads at once
const MAX_LOADS_PER_USER = 3;
const MAX_LOADS_PER_PROCESS = 12;
const acquireLoadSlot = createConcurrencyCap(MAX_LOADS_PER_USER, MAX_LOADS_PER_PROCESS);

// Loads one capture's rrweb events (JSON array) for the dashboard's members and, on Cloud, the demo's visitors
export async function GET(request: NextRequest, { params }: { params: Promise<{ captureId: string }> }) {
  const { captureId } = await params;
  const dashboardId = request.nextUrl.searchParams.get('dashboardId');
  if (!dashboardId || !captureId) {
    return new NextResponse(null, { status: 400 });
  }

  const result = await resolveDashboardAuthResult(dashboardId);
  if (result.error) {
    return new NextResponse(null, { status: result.error === 'unauthenticated' ? 401 : 403 });
  }

  const { context } = result;
  const slot = acquireLoadSlot(context.userId);
  if ('refused' in slot) {
    return new NextResponse(null, { status: 429, headers: { 'Retry-After': '1' } });
  }
  try {
    let snapshot;
    try {
      snapshot = await openCaptureSnapshot(context, captureId);
    } catch (error) {
      if (error instanceof HeatmapCapturesForbiddenError) return new NextResponse(null, { status: 403 });
      throw error;
    }
    if (!snapshot) {
      return new NextResponse(null, { status: 404 });
    }

    // Gzip is the payload, not a Content-Encoding: Next 15.5.29+ drops a route's own
    // Content-Encoding, so the panel inflates the body. Snapshots from ClickHouse arrive as text
    // and are compressed here. No caching: a deleted capture must stop loading at once.
    const body =
      typeof snapshot.body === 'string' ? new Uint8Array(await gzipAsync(snapshot.body)) : snapshot.body;
    const gzipped = typeof snapshot.body === 'string' || snapshot.contentEncoding === 'gzip';
    return new NextResponse(body, {
      headers: {
        'Content-Type': gzipped ? 'application/gzip' : 'application/json',
        'Cache-Control': 'private, no-store',
      },
    });
  } finally {
    slot.release();
  }
}
