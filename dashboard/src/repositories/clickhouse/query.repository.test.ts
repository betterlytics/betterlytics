import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ClickHouseError } from '@clickhouse/client';

const query = vi.hoisted(() => vi.fn());

vi.mock('@/lib/clickhouse', () => ({
  clickhouse: { query },
}));

import { runEventQuery, runSessionQuery } from './query.repository';
import { QueryTimeoutError } from '@/lib/exceptions';
import type { EventQueryInput, SessionQueryInput } from '@/entities/analytics/query.entities';

const RANGE = { timeRange: '7d', timezone: 'UTC', order: 'desc' } as const;
const EVENTS: EventQueryInput = { ...RANGE, metrics: ['visitors'] };
const SESSIONS: SessionQueryInput = { ...RANGE, metrics: ['sessions'] };

function fails(error: Error) {
  query.mockReturnValue({ toPromise: () => Promise.reject(error) });
}

describe('query repository', () => {
  beforeEach(() => {
    query.mockReset();
    query.mockReturnValue({ toPromise: () => Promise.resolve([{ visitors: 3 }]) });
  });

  it.each([
    ['an event query', () => runEventQuery(EVENTS, 'site-1')],
    ['a session query', () => runSessionQuery(SESSIONS, 'site-1')],
  ])('stops %s after 10 seconds in ClickHouse', async (_label, run) => {
    await run();

    expect(query).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ clickhouseSettings: { max_execution_time: 10 } }),
    );
  });

  it.each([
    ['an event query', () => runEventQuery(EVENTS, 'site-1')],
    ['a session query', () => runSessionQuery(SESSIONS, 'site-1')],
  ])('turns a ClickHouse timeout on %s into a QueryTimeoutError', async (_label, run) => {
    fails(
      new ClickHouseError({
        message: 'Timeout exceeded: elapsed 10.0 seconds',
        code: '159',
        type: 'TIMEOUT_EXCEEDED',
      }),
    );

    await expect(run()).rejects.toThrow(QueryTimeoutError);
    await expect(run()).rejects.toThrow('The query took longer than 10 seconds and was stopped.');
  });

  it('passes other ClickHouse errors on unchanged', async () => {
    const error = new ClickHouseError({
      message: 'Memory limit exceeded',
      code: '241',
      type: 'MEMORY_LIMIT_EXCEEDED',
    });
    fails(error);

    await expect(runEventQuery(EVENTS, 'site-1')).rejects.toBe(error);
  });
});
