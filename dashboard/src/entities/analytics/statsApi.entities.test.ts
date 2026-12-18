import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/env', () => ({
  env: {
    SAMPLING_TRAFFIC_THRESHOLD: 100_000,
    SAMPLING_FACTOR: 0.25,
    HIGH_TRAFFIC_CONCURRENCY_LIMIT: 20,
  },
}));

import { StatsApiQuerySchema } from '@/entities/analytics/statsApi.entities';
import { McpQueryInputSchema, McpQuerySessionsInputSchema } from '@/mcp/entities/mcp.entities';
import { buildQuery } from '@/lib/analytics-query/query-builder/builder';
import { buildSessionsQuery } from '@/lib/analytics-query/query-builder/sessionBuilder';

const RANGE = { timeRange: '7d', timezone: 'UTC' };
const EVENTS = { kind: 'events', ...RANGE, metrics: ['visitors'] };
const SESSIONS = { kind: 'sessions', ...RANGE, metrics: ['sessions'] };

function issues(body: unknown) {
  const result = StatsApiQuerySchema.safeParse(body);
  expect(result.success).toBe(false);
  return result.success ? [] : result.error.issues.map((issue) => ({ path: issue.path, message: issue.message }));
}

describe('StatsApiQuerySchema', () => {
  it('accepts an events query with every field and applies MCP defaults', () => {
    const result = StatsApiQuerySchema.parse({
      ...EVENTS,
      metrics: ['visitors', 'pageviews'],
      dimensions: ['device_type'],
      filters: [{ column: 'gp.plan', operator: '=', values: ['pro'] }],
      orderBy: 'pageviews',
    });

    expect(result).toMatchObject({ kind: 'events', order: 'desc', orderBy: 'pageviews' });
  });

  it('accepts a sessions query with entry and exit page filters', () => {
    const result = StatsApiQuerySchema.parse({
      ...SESSIONS,
      metrics: ['bounce_rate'],
      dimensions: ['entry_page'],
      filters: [{ column: 'exit_page', operator: '!=', values: ['/checkout'] }],
      granularity: 'day',
      orderBy: 'date',
      order: 'asc',
      limit: 10_000,
    });

    expect(result.kind).toBe('sessions');
  });

  it.each([
    ['missing', { ...RANGE, metrics: ['visitors'] }],
    ['unknown', { ...EVENTS, kind: 'pageviews' }],
    ['named type instead', { ...RANGE, type: 'events', metrics: ['visitors'] }],
  ])('asks for a kind when it is %s', (_label, body) => {
    expect(issues(body)).toEqual([
      { path: ['kind'], message: 'kind is required and must be one of: events, sessions' },
    ]);
  });

  it('names unknown fields, including ones inside a filter', () => {
    expect(
      issues({
        ...EVENTS,
        dashboardId: 'dash-1',
        filters: [{ column: 'url', operator: '=', values: ['/'], x: 1 }],
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: [], message: expect.stringContaining('"dashboardId"') }),
        expect.objectContaining({ path: ['filters', 0], message: expect.stringContaining('"x"') }),
      ]),
    );
  });

  it.each([
    [EVENTS, 'metrics', 'bounce_rate', 'bounce_rate is a sessions metric; use "kind": "sessions"'],
    [EVENTS, 'dimensions', 'entry_page', 'entry_page is a sessions dimension; use "kind": "sessions"'],
    [SESSIONS, 'metrics', 'custom_events', 'custom_events is an events metric; use "kind": "events"'],
    [SESSIONS, 'dimensions', 'url', 'url is an events dimension; use "kind": "events"'],
  ])('names the kind of a %s field sent under the other kind', (base, field, value, message) => {
    expect(issues({ ...base, [field]: [value] })).toEqual([{ path: [field, 0], message }]);
  });

  it('names the kind of a session page filter under events', () => {
    expect(issues({ ...EVENTS, filters: [{ column: 'entry_page', operator: '=', values: ['/'] }] })).toEqual([
      {
        path: ['filters', 0, 'column'],
        message: 'entry_page is a sessions filter column; use "kind": "sessions"',
      },
    ]);
  });

  it('lists the valid keys for a metric of neither kind', () => {
    expect(issues({ ...EVENTS, metrics: ['nope'] })).toEqual([
      { path: ['metrics', 0], message: expect.stringMatching(/^Unknown metric "nope"\. Use one of: visitors, /) },
    ]);
    expect(issues({ ...SESSIONS, filters: [{ column: 'nope', operator: '=', values: ['x'] }] })).toEqual([
      { path: ['filters', 0, 'column'], message: 'Unknown filter column "nope"' },
    ]);
  });

  it.each([
    ['an unknown sort key', { ...EVENTS, orderBy: 'nope' }],
    ['an unknown sessions sort key', { ...SESSIONS, orderBy: 'nope' }],
    ['an unrequested events sort key', { ...EVENTS, orderBy: 'pageviews' }],
    ['an unrequested sessions sort key', { ...SESSIONS, orderBy: 'bounce_rate' }],
    [
      'an unrequested sessions sort key in a time series',
      { ...SESSIONS, granularity: 'day', orderBy: 'bounce_rate' },
    ],
    ['date on an aggregate', { ...EVENTS, orderBy: 'date' }],
  ])('rejects %s on orderBy', (_label, body) => {
    expect(issues(body)).toEqual([expect.objectContaining({ path: ['orderBy'] })]);
  });

  it('rejects an unrequested sort key in an event time series, which MCP ignores', () => {
    expect(issues({ ...EVENTS, granularity: 'day', orderBy: 'pageviews' })).toEqual([
      { path: ['orderBy'], message: 'orderBy must be "date" or one of the requested metrics or dimensions' },
    ]);
    expect(StatsApiQuerySchema.safeParse({ ...EVENTS, granularity: 'day', orderBy: 'visitors' }).success).toBe(
      true,
    );
  });

  it('requires a known timezone', () => {
    expect(issues({ kind: 'events', timeRange: '7d', metrics: ['visitors'] })).toEqual([
      {
        path: ['timezone'],
        message: 'timezone is required. Use an IANA time zone identifier such as "Europe/Berlin" or "UTC".',
      },
    ]);
    expect(issues({ ...EVENTS, timezone: 'Not/AZone' })).toEqual([
      { path: ['timezone'], message: expect.stringContaining('Unknown timezone') },
    ]);
  });

  it.each([
    ['a custom range without dates', { timeRange: 'custom' }],
    ['an impossible date', { timeRange: 'custom', startDate: '2026-02-31', endDate: '2026-03-01' }],
    ['reversed dates', { timeRange: 'custom', startDate: '2026-03-01', endDate: '2026-02-01' }],
  ])('rejects %s', (_label, range) => {
    expect(issues({ ...EVENTS, ...range })).toEqual([expect.objectContaining({ path: ['startDate'] })]);
  });

  it.each([
    [
      'an unknown sort key',
      { ...EVENTS, orderBy: 'nope' },
      ['orderBy'],
      expect.stringMatching(/^orderBy must be one of: date, visitors, /),
    ],
    [
      'an unrequested sort key',
      { ...SESSIONS, orderBy: 'bounce_rate' },
      ['orderBy'],
      'orderBy must be "date" or one of the requested metrics or dimensions',
    ],
    [
      'date on an aggregate',
      { ...EVENTS, orderBy: 'date' },
      ['orderBy'],
      'orderBy "date" needs a granularity; aggregate results have no date',
    ],
    [
      'a custom range without dates',
      { ...EVENTS, timeRange: 'custom' },
      ['startDate'],
      'startDate and endDate are required when timeRange is "custom", and must be real calendar dates',
    ],
    [
      'reversed dates',
      { ...EVENTS, timeRange: 'custom', startDate: '2026-03-01', endDate: '2026-02-01' },
      ['startDate'],
      'startDate must be before or equal to endDate',
    ],
    [
      'an unknown timezone',
      { ...EVENTS, timezone: 'Not/AZone' },
      ['timezone'],
      'Unknown timezone "Not/AZone". Use an IANA time zone identifier such as "Europe/Berlin".',
    ],
    [
      'an unknown events filter column',
      { ...EVENTS, filters: [{ column: 'nope', operator: '=', values: ['x'] }] },
      ['filters', 0, 'column'],
      'Unknown filter column "nope"',
    ],
    [
      'an unknown dimension',
      { ...SESSIONS, dimensions: ['nope'] },
      ['dimensions', 0],
      expect.stringMatching(/^Unknown dimension "nope"\. Use one of: /),
    ],
  ])('states the rule that %s breaks', (_label, body, path, message) => {
    expect(issues(body)).toEqual([{ path, message }]);
  });

  it.each([
    [
      'more than 20 filters',
      Array.from({ length: 21 }, () => ({ column: 'url', operator: '=', values: ['/'] })),
      ['filters'],
      'A query can have at most 20 filters',
    ],
    [
      'more than 100 values in a filter',
      [{ column: 'url', operator: '=', values: Array.from({ length: 5_000 }, (_, i) => `/${i}`) }],
      ['filters', 0, 'values'],
      'A filter can have at most 100 values',
    ],
    [
      'a value longer than 500 characters',
      [{ column: 'url', operator: '=', values: ['x'.repeat(501)] }],
      ['filters', 0, 'values', 0],
      'A filter value can be at most 500 characters',
    ],
  ])('caps filters: rejects %s at its path, as MCP does', (_label, filters, path, message) => {
    expect(issues({ ...EVENTS, filters })).toEqual([{ path, message }]);
    expect(issues({ ...SESSIONS, filters })).toEqual([{ path, message }]);

    const mcp = McpQueryInputSchema.safeParse({ ...RANGE, metrics: ['visitors'], filters });
    const mcpSessions = McpQuerySessionsInputSchema.safeParse({ ...RANGE, metrics: ['sessions'], filters });
    expect(mcp.error?.issues).toEqual([expect.objectContaining({ path, message })]);
    expect(mcpSessions.error?.issues).toEqual([expect.objectContaining({ path, message })]);
  });

  it.each([
    ['no metrics', { metrics: [] }],
    ['a limit over 10000', { limit: 10_001 }],
    ['an unknown granularity', { granularity: 'week' }],
    ['an empty filter value list', { filters: [{ column: 'url', operator: '=', values: [] }] }],
  ])('keeps MCP limits: rejects %s', (_label, extra) => {
    expect(StatsApiQuerySchema.safeParse({ ...EVENTS, ...extra }).success).toBe(false);
  });
});

describe('the same query over REST and MCP', () => {
  const CUSTOM = {
    timeRange: 'custom',
    startDate: '2026-11-01',
    endDate: '2026-11-07',
    timezone: 'Europe/Berlin',
  };

  it('builds the same events SQL and params', () => {
    const args = {
      ...CUSTOM,
      metrics: ['visitors', 'pageviews'],
      dimensions: ['device_type'],
      filters: [{ column: 'country_code', operator: '=', values: ['DK'] }],
      orderBy: 'visitors',
      order: 'asc',
      limit: 5,
    };
    const rest = StatsApiQuerySchema.parse({ kind: 'events', ...args });
    if (rest.kind !== 'events') throw new Error('expected an events query');

    expect(buildQuery(rest, 'site-1')).toEqual(buildQuery(McpQueryInputSchema.parse(args), 'site-1'));
  });

  it('builds the same sessions SQL and params', () => {
    const args = {
      ...CUSTOM,
      metrics: ['sessions', 'bounce_rate'],
      dimensions: ['entry_page'],
      filters: [{ column: 'exit_page', operator: '!=', values: ['/'] }],
      granularity: 'day',
    };
    const rest = StatsApiQuerySchema.parse({ kind: 'sessions', ...args });
    if (rest.kind !== 'sessions') throw new Error('expected a sessions query');

    expect(buildSessionsQuery(rest, 'site-1')).toEqual(
      buildSessionsQuery(McpQuerySessionsInputSchema.parse(args), 'site-1'),
    );
  });

  it.each([
    ['an aggregate', {}, 100],
    ['a time series', { granularity: 'day' }, 1000],
    ['a time series with a limit', { granularity: 'day', limit: 30 }, 30],
  ])('gives %s the same row limit', (_label, extra, limit) => {
    const events = { ...CUSTOM, metrics: ['visitors'], ...extra };
    const sessions = { ...CUSTOM, metrics: ['sessions'], ...extra };
    const restEvents = StatsApiQuerySchema.parse({ kind: 'events', ...events });
    const restSessions = StatsApiQuerySchema.parse({ kind: 'sessions', ...sessions });
    if (restEvents.kind !== 'events' || restSessions.kind !== 'sessions') throw new Error('unexpected kind');

    expect(buildQuery(restEvents, 'site-1').taggedParams.limit).toBe(limit);
    expect(buildQuery(McpQueryInputSchema.parse(events), 'site-1').taggedParams.limit).toBe(limit);
    expect(buildSessionsQuery(restSessions, 'site-1').taggedParams.limit).toBe(limit);
    expect(buildSessionsQuery(McpQuerySessionsInputSchema.parse(sessions), 'site-1').taggedParams.limit).toBe(
      limit,
    );
  });
});
