import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ClickHouseError } from '@clickhouse/client';

const query = vi.hoisted(() => vi.fn());

vi.mock('@/lib/clickhouse', () => ({
  clickhouse: { query },
}));

vi.mock('@/lib/env', () => ({
  env: {
    SAMPLING_TRAFFIC_THRESHOLD: 100_000,
    SAMPLING_FACTOR: 0.25,
    HIGH_TRAFFIC_CONCURRENCY_LIMIT: 20,
  },
}));

import { runAnalyticsQuery } from './query.repository';
import { QueryTimeoutError } from '@/lib/exceptions';
import { planQuery } from '@/lib/analytics-query/planner';
import type { AnalyticsQueryInput } from '@/entities/analytics/query.entities';

const RANGE = { timeRange: '7d', timezone: 'UTC', order: 'desc' } as const;
const EVENTS = planQuery({ ...RANGE, metrics: ['pageviews'] });
const SESSIONS = planQuery({ ...RANGE, metrics: ['sessions'] });

function returns(rows: Record<string, unknown>[]) {
  query.mockReturnValue({ toPromise: () => Promise.resolve(rows) });
}

function fails(error: Error) {
  query.mockReturnValue({ toPromise: () => Promise.reject(error) });
}

describe('query repository', () => {
  beforeEach(() => {
    query.mockReset();
    returns([{ visitors: 3 }]);
  });

  it.each([
    ['an events query', EVENTS],
    ['a sessions query', SESSIONS],
  ])('stops %s after 10 seconds in ClickHouse', async (_label, plan) => {
    await runAnalyticsQuery(plan, 'site-1');

    expect(query).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ clickhouseSettings: { max_execution_time: 10 } }),
    );
  });

  it('turns a ClickHouse timeout into a QueryTimeoutError', async () => {
    fails(
      new ClickHouseError({
        message: 'Timeout exceeded: elapsed 10.0 seconds',
        code: '159',
        type: 'TIMEOUT_EXCEEDED',
      }),
    );

    await expect(runAnalyticsQuery(EVENTS, 'site-1')).rejects.toThrow(QueryTimeoutError);
    await expect(runAnalyticsQuery(EVENTS, 'site-1')).rejects.toThrow(
      'The query took longer than 10 seconds and was stopped.',
    );
  });

  it('passes other ClickHouse errors on unchanged', async () => {
    const error = new ClickHouseError({
      message: 'Memory limit exceeded',
      code: '241',
      type: 'MEMORY_LIMIT_EXCEEDED',
    });
    fails(error);

    await expect(runAnalyticsQuery(SESSIONS, 'site-1')).rejects.toBe(error);
  });

  it('keys each row by date, the dimension names and the metrics, in that order', async () => {
    const input: AnalyticsQueryInput = {
      ...RANGE,
      metrics: ['bounce_rate', 'visitors'],
      dimensions: ['utm_source', 'device_type'],
      granularity: 'day',
    };
    returns([{ visitors: 5, dim_1: 'mobile', bounce_rate: 40, dim_0: 'newsletter', date: '2026-12-01' }]);

    const rows = await runAnalyticsQuery(planQuery(input), 'site-1');

    expect(rows).toEqual([
      {
        date: '2026-12-01',
        utm_source: 'newsletter',
        device_type: 'mobile',
        bounce_rate: 40,
        visitors: 5,
      },
    ]);
    expect(Object.keys(rows[0])).toEqual(['date', 'utm_source', 'device_type', 'bounce_rate', 'visitors']);
  });

  it('writes the date of an hourly row as local time with its offset', async () => {
    returns([{ date: '2026-10-25 01:00:00', pageviews: 4 }]);
    const plan = planQuery({
      ...RANGE,
      timeRange: '24h',
      timezone: 'Europe/Copenhagen',
      metrics: ['pageviews'],
      granularity: 'hour',
    });

    expect(await runAnalyticsQuery(plan, 'site-1')).toEqual([{ date: '2026-10-25T02:00:00+01:00', pageviews: 4 }]);
  });
});
