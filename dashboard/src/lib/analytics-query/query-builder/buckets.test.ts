import { describe, it, expect, vi } from 'vitest';
import { formatBucketDate } from '@/lib/analytics-query/query-builder/buckets';

// buckets.ts reaches the ClickHouse client, and with it the env, through the dashboard's hour buckets in ba-query.ts
vi.mock('@/lib/env', () => ({ env: {} }));

const format = (values: string[], granularity: Parameters<typeof formatBucketDate>[1], timezone: string) =>
  values.map((value) => formatBucketDate(value, granularity, timezone));

describe('formatBucketDate', () => {
  it('keeps the hour the fall-back night repeats as two rows with their own offsets', () => {
    // Copenhagen turns 03:00 +02:00 back to 02:00 +01:00 on 2026-10-25
    const utcHours = ['2026-10-24 23:00:00', '2026-10-25 00:00:00', '2026-10-25 01:00:00', '2026-10-25 02:00:00'];

    expect(format(utcHours, 'hour', 'Europe/Copenhagen')).toEqual([
      '2026-10-25T01:00:00+02:00',
      '2026-10-25T02:00:00+02:00',
      '2026-10-25T02:00:00+01:00',
      '2026-10-25T03:00:00+01:00',
    ]);
  });

  it('goes from 01:00 to 03:00 on the spring-forward night, which has no 02:00', () => {
    // Copenhagen turns 02:00 +01:00 forward to 03:00 +02:00 on 2026-03-29
    const utcHours = ['2026-03-29 00:00:00', '2026-03-29 01:00:00', '2026-03-29 02:00:00'];

    expect(format(utcHours, 'hour', 'Europe/Copenhagen')).toEqual([
      '2026-03-29T01:00:00+01:00',
      '2026-03-29T03:00:00+02:00',
      '2026-03-29T04:00:00+02:00',
    ]);
  });

  it('leaves day rows as local dates, also on the day Santiago skips midnight', () => {
    const days = ['2026-09-05', '2026-09-06', '2026-09-07'];

    expect(format(days, 'day', 'America/Santiago')).toEqual(days);
  });

  it('writes minute rows with the offset, and UTC rows with +00:00', () => {
    expect(format(['2026-12-18 09:41:00'], 'minute', 'Europe/Copenhagen')).toEqual(['2026-12-18T10:41:00+01:00']);
    expect(format(['2026-12-18 09:00:00'], 'hour', 'UTC')).toEqual(['2026-12-18T09:00:00+00:00']);
  });

  it.each([
    ['week', ['2026-10-19', '2026-10-26']],
    ['month', ['2026-10-01', '2026-11-01']],
    ['year', ['2025-01-01', '2026-01-01']],
  ] as const)('leaves %s rows as the local dates that label them, across a DST change', (granularity, dates) => {
    expect(format([...dates], granularity, 'Europe/Copenhagen')).toEqual(dates);
  });
});
