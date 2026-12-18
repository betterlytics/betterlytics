import { describe, it, expect, vi, beforeEach } from 'vitest';

const queryAnalytics = vi.hoisted(() => vi.fn());
vi.mock('@/services/analytics/query.service', () => ({ queryAnalytics }));

import { executeQuery } from '@/mcp/tools/query';

const RANGE = { timeRange: '7d', timezone: 'UTC' };

beforeEach(() => {
  queryAnalytics.mockReset();
});

describe('executeQuery', () => {
  it('runs the query in current names and keys each row by the names the caller sent', async () => {
    queryAnalytics.mockResolvedValueOnce([
      { channel: 'search', device_type: 'mobile', visitors: 3, avg_session_duration: 40 },
    ]);

    const rows = await executeQuery(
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
    expect(rows).toEqual([
      { referrer_source: 'search', device_type: 'mobile', visitors: 3, avg_visit_duration: 40 },
    ]);
  });

  it('leaves current names and the date as they are', async () => {
    const row = { date: '2026-12-01 00:00:00', page: '/pricing', pageviews: 2 };
    queryAnalytics.mockResolvedValueOnce([row]);

    const rows = await executeQuery(
      { ...RANGE, metrics: ['pageviews'], dimensions: ['page'], granularity: 'day' },
      'site-1',
    );

    expect(rows).toEqual([row]);
  });

  it('keys a row by the property prefix the caller sent', async () => {
    queryAnalytics.mockResolvedValueOnce([{ 'event_property.plan': 'pro', custom_events: 5 }]);

    const rows = await executeQuery({ ...RANGE, metrics: ['custom_events'], dimensions: ['cep.plan'] }, 'site-1');

    expect(rows).toEqual([{ 'cep.plan': 'pro', custom_events: 5 }]);
  });
});
