import { describe, it, expect, vi, afterEach } from 'vitest';
import moment from 'moment-timezone';
import type { QueryDateRange } from '@/entities/analytics/query.entities';
import { resolveQueryRange } from '@/lib/analytics-query/queryRange';
import { QUERY_PRESET_KEYS, type QueryPreset } from '@/lib/analytics-query/registry/timeRanges';

function localRange(query: QueryDateRange, now = '2026-12-19T11:38:20Z') {
  vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] });
  const { start, end } = resolveQueryRange(query);
  return [start, end].map((time) => moment.tz(time, query.timezone).format('YYYY-MM-DDTHH:mm:ssZ'));
}

describe('resolveQueryRange', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // Saturday 2026-12-19 at 12:38:20 in Copenhagen
  const WINDOWS: [QueryPreset, string, string][] = [
    ['30m', '2026-12-19T12:09:00+01:00', '2026-12-19T12:38:59+01:00'],
    ['1h', '2026-12-19T11:39:00+01:00', '2026-12-19T12:38:59+01:00'],
    ['24h', '2026-12-18T13:00:00+01:00', '2026-12-19T12:59:59+01:00'],
    ['today', '2026-12-19T00:00:00+01:00', '2026-12-19T23:59:59+01:00'],
    ['yesterday', '2026-12-18T00:00:00+01:00', '2026-12-18T23:59:59+01:00'],
    ['7d', '2026-12-12T00:00:00+01:00', '2026-12-18T23:59:59+01:00'],
    ['28d', '2026-11-21T00:00:00+01:00', '2026-12-18T23:59:59+01:00'],
    ['90d', '2026-09-20T00:00:00+02:00', '2026-12-18T23:59:59+01:00'],
    ['365d', '2025-12-19T00:00:00+01:00', '2026-12-18T23:59:59+01:00'],
    ['mtd', '2026-12-01T00:00:00+01:00', '2026-12-19T23:59:59+01:00'],
    ['last_month', '2026-11-01T00:00:00+01:00', '2026-11-30T23:59:59+01:00'],
    ['ytd', '2026-01-01T00:00:00+01:00', '2026-12-19T23:59:59+01:00'],
  ];

  it.each(WINDOWS)('reads %s from %s through %s', (timeRange, start, end) => {
    expect(localRange({ timeRange, timezone: 'Europe/Copenhagen' })).toEqual([start, end]);
  });

  it('has a window above for every preset', () => {
    expect(WINDOWS.map(([key]) => key)).toEqual(QUERY_PRESET_KEYS);
  });

  it('counts 365 days for 365d after a leap day too', () => {
    expect(localRange({ timeRange: '365d', timezone: 'UTC' }, '2028-12-19T12:00:00Z')).toEqual([
      '2027-12-20T00:00:00+00:00',
      '2028-12-18T23:59:59+00:00',
    ]);
  });

  it('starts days at midnight when today starts at 1:00, as when DST skips midnight in Cairo', () => {
    const read = (timeRange: QueryPreset) =>
      localRange({ timeRange, timezone: 'Africa/Cairo' }, '2026-04-24T10:00:00Z');

    expect(read('today')).toEqual(['2026-04-24T01:00:00+03:00', '2026-04-24T23:59:59+03:00']);
    expect(read('yesterday')).toEqual(['2026-04-23T00:00:00+02:00', '2026-04-23T23:59:59+02:00']);
    expect(read('7d')).toEqual(['2026-04-17T00:00:00+02:00', '2026-04-23T23:59:59+02:00']);
  });

  it('reads custom dates whole, both included, over more than 366 days too', () => {
    const custom = { timeRange: 'custom', timezone: 'America/New_York' } as const;

    expect(localRange({ ...custom, startDate: '2022-01-01', endDate: '2026-11-30' })).toEqual([
      '2022-01-01T00:00:00-05:00',
      '2026-11-30T23:59:59-05:00',
    ]);
    expect(localRange({ ...custom, startDate: '2026-03-08', endDate: '2026-03-08' })).toEqual([
      '2026-03-08T00:00:00-05:00',
      '2026-03-08T23:59:59-04:00',
    ]);
  });

  it('gives the SQL its range in UTC', () => {
    vi.useFakeTimers({ now: new Date('2026-12-19T11:38:20Z'), toFake: ['Date'] });

    expect(resolveQueryRange({ timeRange: 'today', timezone: 'Europe/Copenhagen' })).toMatchObject({
      startDateTime: '2026-12-18 23:00:00',
      endDateTime: '2026-12-19 22:59:59',
    });
  });
});
