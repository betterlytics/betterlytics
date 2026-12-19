import { describe, it, expect, vi, afterEach } from 'vitest';
import { resolveQueryRange, resolveTimeRange } from '@/lib/analytics-query/resolveTimeRange';

describe('resolveQueryRange', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads a custom range over 366 days whole, which resolveTimeRange cuts for the other MCP tools', () => {
    const dates = {
      timeRange: 'custom',
      startDate: '2022-01-01',
      endDate: '2026-11-30',
      timezone: 'UTC',
    } as const;

    expect(resolveQueryRange(dates)).toMatchObject({
      startDateTime: '2022-01-01 00:00:00',
      endDateTime: '2026-11-30 23:59:59',
    });
    expect(resolveTimeRange(dates).endDateTime).toBe('2023-01-01 23:59:59');
  });

  it('ends 24h with the current hour and starts ytd on Jan 1', () => {
    vi.useFakeTimers({ now: new Date('2026-12-19T11:38:20Z'), toFake: ['Date'] });
    const timezone = 'Europe/Copenhagen';

    expect(resolveQueryRange({ timeRange: '24h', timezone })).toMatchObject({
      startDateTime: '2026-12-18 12:00:00',
      endDateTime: '2026-12-19 11:59:59',
    });
    expect(resolveQueryRange({ timeRange: 'ytd', timezone })).toMatchObject({
      startDateTime: '2025-12-31 23:00:00',
      endDateTime: '2026-12-19 22:59:59',
    });
  });
});

describe('resolveTimeRange', () => {
  it('resolves a preset time range to start/end DateTimeStrings', () => {
    const result = resolveTimeRange({ timeRange: '7d', timezone: 'UTC' });
    expect(result).toHaveProperty('startDateTime');
    expect(result).toHaveProperty('endDateTime');
    expect(typeof result.startDateTime).toBe('string');
    expect(typeof result.endDateTime).toBe('string');
    expect(result.startDateTime).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    expect(result.endDateTime).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  it('resolves a custom date range', () => {
    const result = resolveTimeRange({
      timeRange: 'custom',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      timezone: 'UTC',
    });
    expect(result.startDateTime).toContain('2026-01-01');
    expect(result.endDateTime).toContain('2026-01-31');
  });

  it.each([
    ['America/Los_Angeles', '2026-09-20 07:00:00', '2026-09-23 06:59:59'],
    ['Asia/Tokyo', '2026-09-19 15:00:00', '2026-09-22 14:59:59'],
    ['UTC', '2026-09-20 00:00:00', '2026-09-22 23:59:59'],
  ])('resolves custom dates as whole days in %s', (timezone, startDateTime, endDateTime) => {
    const result = resolveTimeRange({
      timeRange: 'custom',
      startDate: '2026-09-20',
      endDate: '2026-09-22',
      timezone,
    });
    expect(result.startDateTime).toBe(startDateTime);
    expect(result.endDateTime).toBe(endDateTime);
  });
});
