import { describe, it, expect, vi, beforeEach } from 'vitest';

const query = vi.hoisted(() => vi.fn());

vi.mock('@/lib/clickhouse', () => ({
  clickhouse: { query },
}));

import { getHeatmapClickAnchors, getHeatmapPages } from './clickHeatmap.repository';
import type { BASiteQuery } from '@/entities/analytics/analyticsQuery.entities';
import { HEATMAP_OFFSET_STEPS } from '@/entities/analytics/clickHeatmap.entities';

const siteQuery = {
  siteId: 'test-site',
  startDate: new Date('2026-01-01T14:17:05Z'),
  endDate: new Date('2026-01-31T23:59:59Z'),
  startDateTime: '2026-01-01 14:17:05',
  endDateTime: '2026-01-31 23:59:59',
} as BASiteQuery;

function respondWith(rows: unknown[]) {
  query.mockReset();
  query.mockReturnValue({ toPromise: () => Promise.resolve(rows) });
}

describe('getHeatmapPages', () => {
  beforeEach(() => {
    respondWith([
      { url: '/pricing', devices: ['desktop', 'mobile'] },
      { url: '/blog', devices: [] },
    ]);
  });

  it('lists pages visited in the period with the devices they have clicks from', async () => {
    await expect(getHeatmapPages(siteQuery, 5000)).resolves.toEqual([
      { url: '/pricing', devices: ['desktop', 'mobile'] },
      { url: '/blog', devices: [] },
    ]);

    const [sql, { params }] = query.mock.calls[0];
    expect(sql).toContain('analytics.events');
    expect(sql).toContain('analytics.heatmap_clicks');
    expect(params).toMatchObject({
      site_id: 'test-site',
      start_date: '2026-01-01 14:17:05',
      end_date: '2026-01-31 23:59:59',
      devices: ['desktop', 'tablet', 'mobile'],
      limit: 5000,
    });
  });

  it('takes clicks from the start of the hour the period starts in, as they are stored to the hour', async () => {
    await getHeatmapPages(siteQuery, 5000);

    const [sql, { params }] = query.mock.calls[0];
    expect(sql).toContain('timestamp BETWEEN {clicks_from:DateTime} AND {end_date:DateTime}');
    expect(params.clicks_from).toBe('2026-01-01 14:00:00');
  });
});

describe('getHeatmapClickAnchors', () => {
  beforeEach(() => respondWith([]));

  it('takes clicks from the start of the hour the period starts in', async () => {
    await getHeatmapClickAnchors(siteQuery, '/pricing', 'desktop', 1440, 20000);

    const [, { params }] = query.mock.calls[0];
    expect(params).toMatchObject({ start_date: '2026-01-01 14:00:00', end_date: '2026-01-31 23:59:59' });
  });

  it('keeps a start that is already on the hour', async () => {
    const onTheHour = { ...siteQuery, startDate: new Date('2026-01-01T14:00:00Z') };
    await getHeatmapClickAnchors(onTheHour, '/pricing', 'desktop', 1440, 20000);

    const [, { params }] = query.mock.calls[0];
    expect(params.start_date).toBe('2026-01-01 14:00:00');
  });

  it('puts clicks at the middle of the 16 px row they are stored at the top of', async () => {
    await getHeatmapClickAnchors(siteQuery, '/pricing', 'desktop', 1440, 20000);

    const [sql, { params }] = query.mock.calls[0];
    expect(sql).toContain('round(avg(page_y)) + {half_row:UInt32} AS y');
    expect(sql).toContain('avg((page_y + {half_row:UInt32}) /');
    expect(params.half_row).toBe(8);
  });

  it('groups offsets in the steps the heatmap draws their cells at', async () => {
    await getHeatmapClickAnchors(siteQuery, '/pricing', 'desktop', 1440, 20000);

    const [sql, { params }] = query.mock.calls[0];
    expect(sql).toContain('round(offset_x * {offset_steps:UInt32}) / {offset_steps:UInt32}');
    expect(sql).toContain('round(offset_y * {offset_steps:UInt32}) / {offset_steps:UInt32}');
    expect(params.offset_steps).toBe(HEATMAP_OFFSET_STEPS);
  });

  it('measures relY against the middle of the 100 px step the page height is rounded up to', async () => {
    await getHeatmapClickAnchors(siteQuery, '/pricing', 'desktop', 1440, 20000);

    const [sql, { params }] = query.mock.calls[0];
    expect(sql).toContain('greatest(document_height - {half_height_step:UInt32}, 1)');
    expect(params.half_height_step).toBe(50);
  });
});
