import { describe, it, expect, vi, beforeEach } from 'vitest';

const queryAnalytics = vi.hoisted(() => vi.fn());
vi.mock('@/services/analytics/query.service', () => ({ queryAnalytics }));

import { executeQuery } from '@/mcp/tools/query';

const RANGE = { timeRange: '7d', timezone: 'UTC' };
const META = {
  range: { start: '2026-12-11T00:00:00+00:00', end: '2026-12-17T23:59:59+00:00' },
  timezone: 'UTC',
  granularity: null,
  limit: 100,
  offset: 0,
  hasMore: false,
};

function answers(results: Record<string, string | number>[]) {
  queryAnalytics.mockResolvedValueOnce({ results, meta: META });
}

beforeEach(() => {
  queryAnalytics.mockReset();
});

describe('executeQuery', () => {
  it('runs the query in current names and keys each row by the names the caller sent', async () => {
    answers([{ channel: 'search', device_type: 'mobile', visitors: 3, avg_session_duration: 40 }]);

    const { results, meta } = await executeQuery(
      { ...RANGE, metrics: ['visitors', 'avg_visit_duration'], dimensions: ['referrer_source', 'device_type'] },
      'site-1',
    );

    expect(queryAnalytics).toHaveBeenCalledWith(
      expect.objectContaining({
        metrics: ['visitors', 'avg_session_duration'],
        dimensions: ['channel', 'device_type'],
      }),
      'site-1',
    );
    expect(results).toEqual([
      { referrer_source: 'search', device_type: 'mobile', visitors: 3, avg_visit_duration: 40 },
    ]);
    expect(meta).toEqual(META);
  });

  it('leaves current names and the date as they are', async () => {
    const row = { date: '2026-12-01', page: '/pricing', pageviews: 2 };
    answers([row]);

    const { results } = await executeQuery(
      { ...RANGE, metrics: ['pageviews'], dimensions: ['page'], granularity: 'day' },
      'site-1',
    );

    expect(results).toEqual([row]);
  });

  it('keys a row by the property prefix the caller sent', async () => {
    answers([{ 'event_property.plan': 'pro', custom_events: 5 }]);

    const { results } = await executeQuery(
      { ...RANGE, metrics: ['custom_events'], dimensions: ['cep.plan'] },
      'site-1',
    );

    expect(results).toEqual([{ 'cep.plan': 'pro', custom_events: 5 }]);
  });

  it('passes offset on', async () => {
    answers([]);

    await executeQuery({ ...RANGE, metrics: ['visitors'], limit: 10, offset: 20 }, 'site-1');

    expect(queryAnalytics).toHaveBeenCalledWith(expect.objectContaining({ limit: 10, offset: 20 }), 'site-1');
  });
});
