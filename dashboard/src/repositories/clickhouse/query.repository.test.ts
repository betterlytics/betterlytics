import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ClickHouseError } from '@clickhouse/client';

const query = vi.hoisted(() => vi.fn());
const refusedTotal = vi.hoisted(() => ({ inc: vi.fn() }));

vi.mock('@/lib/clickhouse', () => ({
  clickhouse: { query },
}));

vi.mock('@/lib/analytics-query/metrics', () => ({ analyticsQueriesRefusedTotal: refusedTotal }));

vi.mock('@/lib/env', () => ({
  env: {
    SAMPLING_TRAFFIC_THRESHOLD: 100_000,
    SAMPLING_FACTOR: 0.25,
    HIGH_TRAFFIC_CONCURRENCY_LIMIT: 20,
  },
}));

import { runAnalyticsQuery } from './query.repository';
import { QueryMemoryLimitError, QueryTimeoutError, TooManyQueriesError } from '@/lib/exceptions';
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

/** Every query runs until the test ends it, in the order the queries reached ClickHouse. */
function hangs() {
  const running: { end: () => void }[] = [];
  query.mockImplementation(() => ({
    toPromise: () => new Promise((resolve) => running.push({ end: () => resolve([]) })),
  }));
  return running;
}

const TIMEOUT = new ClickHouseError({
  message: 'Timeout exceeded: elapsed 10.0 seconds',
  code: '159',
  type: 'TIMEOUT_EXCEEDED',
});

describe('query repository', () => {
  beforeEach(() => {
    query.mockReset();
    returns([{ visitors: 3 }]);
  });

  it.each([
    ['an events query', EVENTS],
    ['a sessions query', SESSIONS],
  ])('stops %s after 10 seconds or at 1 GB in ClickHouse, spilling to disk from 500 MB', async (_label, plan) => {
    await runAnalyticsQuery(plan, 'site-1');

    expect(query).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        clickhouseSettings: {
          max_execution_time: 10,
          max_memory_usage: '1000000000',
          max_bytes_before_external_group_by: '500000000',
          max_bytes_before_external_sort: '500000000',
          max_bytes_ratio_before_external_sort: 0,
        },
      }),
    );
  });

  it('turns a ClickHouse timeout into a QueryTimeoutError', async () => {
    fails(TIMEOUT);

    await expect(runAnalyticsQuery(EVENTS, 'site-1')).rejects.toThrow(QueryTimeoutError);
    await expect(runAnalyticsQuery(EVENTS, 'site-1')).rejects.toThrow(
      'The query took longer than 10 seconds and was stopped.',
    );
  });

  it('turns a query over its own memory limit into a QueryMemoryLimitError', async () => {
    fails(
      new ClickHouseError({
        message:
          'Query memory limit exceeded: would use 953.95 MiB (attempt to allocate chunk of 4.00 MiB bytes), maximum: 953.67 MiB.: While executing AggregatingTransform. ',
        code: '241',
        type: 'MEMORY_LIMIT_EXCEEDED',
      }),
    );

    await expect(runAnalyticsQuery(EVENTS, 'site-1')).rejects.toThrow(QueryMemoryLimitError);
    await expect(runAnalyticsQuery(EVENTS, 'site-1')).rejects.toThrow(
      'The query needed more than 1 GB of memory and was stopped. Shorten the range, or use fewer dimensions or metrics.',
    );
  });

  it.each([
    [
      'the server running out of memory',
      '(total) memory limit exceeded: would use 7.40 GiB (attempt to allocate chunk of 4.00 MiB bytes), current RSS: 7.31 GiB, maximum: 7.20 GiB.',
    ],
    [
      'a user limit',
      'User memory limit exceeded: would use 9.31 GiB (attempt to allocate chunk of 4.00 MiB bytes), maximum: 9.31 GiB.',
    ],
  ])('passes a memory error from %s on unchanged', async (_label, message) => {
    const error = new ClickHouseError({ message, code: '241', type: 'MEMORY_LIMIT_EXCEEDED' });
    fails(error);

    await expect(runAnalyticsQuery(SESSIONS, 'site-1')).rejects.toBe(error);
  });

  it('passes other ClickHouse errors on unchanged', async () => {
    const error = new ClickHouseError({
      message: 'Too many simultaneous queries. Maximum: 100',
      code: '202',
      type: 'TOO_MANY_SIMULTANEOUS_QUERIES',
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

    const { results: rows } = await runAnalyticsQuery(planQuery(input), 'site-1');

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

    const { results } = await runAnalyticsQuery(plan, 'site-1');

    expect(results).toEqual([{ date: '2026-10-25T02:00:00+01:00', pageviews: 4 }]);
  });

  describe('meta', () => {
    const PAGES = {
      ...RANGE,
      metrics: ['visitors'],
      dimensions: ['page'],
      limit: 2,
    } satisfies AnalyticsQueryInput;
    const page = (path: string, visitors: number) => ({ dim_0: path, visitors });

    it('reads one row past the limit, and drops it with hasMore true', async () => {
      returns([page('/', 9), page('/pricing', 4), page('/blog', 4)]);

      const { results, meta } = await runAnalyticsQuery(planQuery({ ...PAGES, offset: 2 }), 'site-1');

      expect(query.mock.calls[0]![1].params).toMatchObject({ limit: 3, offset: 2 });
      expect(results).toEqual([
        { page: '/', visitors: 9 },
        { page: '/pricing', visitors: 4 },
      ]);
      expect(meta).toMatchObject({ limit: 2, offset: 2, hasMore: true });
    });

    it('sets hasMore false when no row is past the limit', async () => {
      returns([page('/', 9), page('/pricing', 4)]);

      const { results, meta } = await runAnalyticsQuery(planQuery(PAGES), 'site-1');

      expect(results).toHaveLength(2);
      expect(meta).toMatchObject({ limit: 2, offset: 0, hasMore: false });
    });

    it('gives the range as local times with the offset, the zone and the bucket size that ran', async () => {
      returns([]);
      const plan = planQuery({
        ...RANGE,
        metrics: ['visitors'],
        granularity: 'day',
        timeRange: 'custom',
        startDate: '2026-12-11',
        endDate: '2026-12-13',
        timezone: 'Europe/Berlin',
      });

      const { meta } = await runAnalyticsQuery(plan, 'site-1');

      expect(meta).toEqual({
        range: { start: '2026-12-11T00:00:00+01:00', end: '2026-12-13T23:59:59+01:00' },
        timezone: 'Europe/Berlin',
        granularity: 'day',
        limit: 1000,
        offset: 0,
        hasMore: false,
      });
    });

    it('names the requested bucket size, which no range changes, and none for totals', async () => {
      returns([]);

      const hourly = await runAnalyticsQuery(
        planQuery({ ...RANGE, timeRange: '1h', metrics: ['visitors'], granularity: 'hour' }),
        's',
      );
      const daily = await runAnalyticsQuery(
        planQuery({ ...RANGE, timeRange: 'today', metrics: ['visitors'], granularity: 'day' }),
        's',
      );
      const totals = await runAnalyticsQuery(planQuery({ ...RANGE, metrics: ['visitors'] }), 's');

      expect(hourly.meta.granularity).toBe('hour');
      expect(daily.meta.granularity).toBe('day');
      expect(totals.meta.granularity).toBeNull();
    });

    it('returns week, month and year rows as the dates that label them', async () => {
      returns([{ date: '2026-11-16', visitors: 2 }]);

      for (const granularity of ['week', 'month', 'year'] as const) {
        const { results } = await runAnalyticsQuery(
          planQuery({ ...RANGE, timeRange: '28d', metrics: ['visitors'], granularity }),
          's',
        );
        expect(results).toEqual([{ date: '2026-11-16', visitors: 2 }]);
      }
    });
  });
});

// The slots are per process, so every test ends the queries it started.
describe('query slots', () => {
  const settle = () => vi.advanceTimersByTimeAsync(0);
  const sites = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}-${i}`);

  beforeEach(() => {
    vi.useFakeTimers();
    query.mockReset();
    refusedTotal.inc.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs 3 queries of a dashboard at once, and starts the next when one ends', async () => {
    const running = hangs();
    const queries = Array.from({ length: 4 }, () => runAnalyticsQuery(EVENTS, 'one-dashboard'));

    await settle();
    expect(running).toHaveLength(3);
    running[0]!.end();
    await settle();
    expect(running).toHaveLength(4);
    running.slice(1).forEach((run) => run.end());
    await Promise.all(queries);
  });

  it('runs 6 queries at once over all dashboards, and starts the next when one ends', async () => {
    const running = hangs();
    const queries = sites('many', 7).map((site) => runAnalyticsQuery(EVENTS, site));

    await settle();
    expect(running).toHaveLength(6);
    running[0]!.end();
    await settle();
    expect(running).toHaveLength(7);
    running.slice(1).forEach((run) => run.end());
    await Promise.all(queries);
  });

  it.each([
    ['its dashboard', ['full', 'full', 'full'], 'full', 'dashboard'],
    ['the total', sites('busy', 6), 'waiting', 'total'],
  ])('refuses a query after 15 s while %s is full, and never runs it', async (_label, held, site, reason) => {
    const running = hangs();
    const queries = held.map((heldSite) => runAnalyticsQuery(EVENTS, heldSite));
    const refused = expect(runAnalyticsQuery(EVENTS, site)).rejects.toThrow(TooManyQueriesError);

    await vi.advanceTimersByTimeAsync(14_999);
    expect(refusedTotal.inc).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await refused;
    expect(refusedTotal.inc).toHaveBeenCalledWith({ reason });

    running.forEach((run) => run.end());
    await Promise.all(queries);
    await settle();
    expect(query).toHaveBeenCalledTimes(held.length);
  });

  it.each([
    ['an error', new Error('socket hang up')],
    ['the time limit', TIMEOUT],
  ])('frees the slot of a query that ended in %s', async (_label, error) => {
    fails(error);
    for (let i = 0; i < 3; i++) await expect(runAnalyticsQuery(EVENTS, 'failing')).rejects.toThrow();

    const running = hangs();
    const queries = Array.from({ length: 3 }, () => runAnalyticsQuery(EVENTS, 'failing'));
    await settle();
    expect(running).toHaveLength(3);
    running.forEach((run) => run.end());
    await Promise.all(queries);
  });
});
