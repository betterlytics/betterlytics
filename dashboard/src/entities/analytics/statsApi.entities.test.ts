import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/env', () => ({
  env: {
    SAMPLING_TRAFFIC_THRESHOLD: 100_000,
    SAMPLING_FACTOR: 0.25,
    HIGH_TRAFFIC_CONCURRENCY_LIMIT: 20,
  },
}));

import { StatsApiQuerySchema } from '@/entities/analytics/statsApi.entities';
import { McpQueryInputSchema } from '@/mcp/entities/mcp.entities';
import { buildAnalyticsQuery } from '@/lib/analytics-query/query-builder/builder';
import { planQuery } from '@/lib/analytics-query/planner';
import { QUERY_GRANULARITIES, type QueryGranularity } from '@/entities/analytics/query.entities';
import { QUERY_PRESET_KEYS } from '@/lib/analytics-query/registry/timeRanges';

const RANGE = { time_range: '7d', timezone: 'UTC' };
const QUERY = { ...RANGE, metrics: ['visitors'] };

const MCP_NAMES: Record<string, string> = {
  time_range: 'timeRange',
  start_date: 'startDate',
  end_date: 'endDate',
  order_by: 'orderBy',
};
/** A REST body as the arguments of MCP query. */
const toMcp = (body: object) =>
  Object.fromEntries(Object.entries(body).map(([name, value]) => [MCP_NAMES[name] ?? name, value]));

function issuesOf(schema: typeof StatsApiQuerySchema | typeof McpQueryInputSchema, input: unknown) {
  const result = schema.safeParse(input);
  expect(result.success).toBe(false);
  return result.success ? [] : result.error.issues.map((issue) => ({ path: issue.path, message: issue.message }));
}
const issues = (body: unknown) => issuesOf(StatsApiQuerySchema, body);
const mcpIssues = (body: object) => issuesOf(McpQueryInputSchema, toMcp(body));

describe('StatsApiQuerySchema', () => {
  it('reads a query with every field, and leaves the defaults to the planner', () => {
    const fields = {
      timezone: 'UTC',
      metrics: ['visitors', 'pageviews', 'bounce_rate'],
      dimensions: ['device_type'],
      filters: [
        { dimension: 'global_property.plan', operator: 'is', values: ['pro'] },
        { dimension: 'exit_page', operator: 'is_not', values: ['/checkout'] },
      ],
      limit: 10_000,
      offset: 20_000,
    };

    expect(
      StatsApiQuerySchema.parse({
        ...fields,
        time_range: 'custom',
        start_date: '2026-01-01',
        end_date: '2026-01-31',
        order_by: 'pageviews',
      }),
    ).toEqual({
      ...fields,
      timeRange: 'custom',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      orderBy: 'pageviews',
    });
  });

  it("refuses MCP's camelCase names", () => {
    const result = StatsApiQuerySchema.safeParse({ ...toMcp({ ...QUERY, order_by: 'visitors' }) });

    expect(result.error?.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'unrecognized_keys', keys: ['timeRange', 'orderBy'] }),
        expect.objectContaining({ path: ['time_range'] }),
      ]),
    );
  });

  it('accepts property dimensions', () => {
    const result = StatsApiQuerySchema.parse({
      ...RANGE,
      metrics: ['custom_events'],
      dimensions: ['event_property.currency'],
      filters: [{ dimension: 'event_name', operator: 'is', values: ['purchase'] }],
    });

    expect(result.dimensions).toEqual(['event_property.currency']);
  });

  it('names unknown fields, kind and a filter column included', () => {
    expect(
      issues({
        ...QUERY,
        kind: 'events',
        filters: [{ column: 'url', dimension: 'page', operator: 'is', values: ['/'] }],
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: [], message: expect.stringContaining('"kind"') }),
        expect.objectContaining({ path: ['filters', 0], message: expect.stringContaining('"column"') }),
      ]),
    );
  });

  it.each([
    ['metrics', 'avg_visit_duration', 'Unknown metric "avg_visit_duration". Use "avg_session_duration".'],
    ['dimensions', 'url', 'Unknown dimension "url". Use "page".'],
    ['dimensions', 'cep.plan', 'Unknown dimension "cep.plan". Use "event_property.plan".'],
    [
      'dimensions',
      'referrer_search_term',
      'referrer_search_term was removed: search engines no longer send the search term. Use referrer_domain.',
    ],
  ])('points %s named as MCP named them before at the current name: %s', (field, value, message) => {
    expect(issues({ ...QUERY, [field]: [value] })).toEqual([{ path: [field, 0], message }]);
  });

  it('lists the valid names for an unknown metric or dimension', () => {
    expect(issues({ ...QUERY, metrics: ['nope'] })).toEqual([
      { path: ['metrics', 0], message: expect.stringMatching(/^Unknown metric "nope"\. Use one of: visitors, /) },
    ]);
    expect(issues({ ...QUERY, filters: [{ dimension: 'nope', operator: 'is', values: ['x'] }] })).toEqual([
      {
        path: ['filters', 0, 'dimension'],
        message: expect.stringMatching(
          /^Unknown dimension "nope"\. Use one of: page, .* or global_property\.<key>$/,
        ),
      },
    ]);
  });

  it.each([
    ['metrics', 'toString', /^Unknown metric "toString"\. Use one of: visitors, /],
    ['dimensions', 'constructor', /^Unknown dimension "constructor"\. Use one of: page, /],
    ['dimensions', '__proto__', /^Unknown dimension "__proto__"\. Use one of: page, /],
  ])('lists the valid names for a name of Object.prototype in %s: %s', (field, value, message) => {
    expect(issues({ ...QUERY, [field]: [value] })).toEqual([
      { path: [field, 0], message: expect.stringMatching(message) },
    ]);
  });

  it.each([
    ['= from the dashboard filters', '='],
    ['an unknown operator', 'contains'],
  ])('rejects %s as an operator', (_label, operator) => {
    expect(issues({ ...QUERY, filters: [{ dimension: 'page', operator, values: ['/'] }] })).toEqual([
      expect.objectContaining({ path: ['filters', 0, 'operator'] }),
    ]);
  });

  it.each([
    [
      'pageviews by entry_page',
      { metrics: ['sessions', 'pageviews'], dimensions: ['entry_page'] },
      ['metrics', 1],
      "pageviews can't be broken down by entry_page: pageviews counts events, and entry_page belongs to the whole session. Use pages_per_session for the pages viewed per session by entry_page.",
    ],
    [
      'custom_events by utm_source',
      { metrics: ['custom_events'], dimensions: ['utm_source'] },
      ['metrics', 0],
      "custom_events can't be broken down by utm_source: custom_events counts events, and utm_source belongs to the whole session.",
    ],
    [
      'bounce_rate by page',
      { metrics: ['bounce_rate'], dimensions: ['page'] },
      ['metrics', 0],
      "bounce_rate can't be broken down by page: bounce_rate describes whole sessions, and page belongs to each event. Use entry_page to break sessions down by the page they started on.",
    ],
    [
      'an event and a session dimension',
      { metrics: ['visitors'], dimensions: ['utm_source', 'page'] },
      ['dimensions', 1],
      "page and utm_source can't be combined: page belongs to each event, and utm_source belongs to the whole session.",
    ],
    [
      'avg_time_on_page without page',
      { metrics: ['avg_time_on_page'] },
      ['metrics', 0],
      'avg_time_on_page is measured per page: add page to dimensions or filters.',
    ],
  ])('refuses %s at the field, naming both', (_label, fields, path, message) => {
    expect(issues({ ...RANGE, ...fields })).toEqual([{ path, message }]);
  });

  it.each([
    ['an unknown sort key', { order_by: 'nope' }],
    ['an unrequested sort key', { order_by: 'pageviews' }],
    ['an unrequested sort key in a time series', { granularity: 'day', order_by: 'pageviews' }],
    ['a requested sort key in a time series', { granularity: 'day', order_by: 'visitors' }],
    ['date on an aggregate', { order_by: 'date' }],
  ])('rejects %s on order_by', (_label, extra) => {
    expect(issues({ ...QUERY, ...extra })).toEqual([expect.objectContaining({ path: ['order_by'] })]);
  });

  it('sorts an aggregate by a requested field either way, and a time series only by date, oldest first', () => {
    expect(
      StatsApiQuerySchema.safeParse({ ...QUERY, dimensions: ['os'], order_by: 'os', order: 'asc' }).success,
    ).toBe(true);
    expect(
      StatsApiQuerySchema.safeParse({ ...QUERY, granularity: 'day', order_by: 'date', order: 'asc' }).success,
    ).toBe(true);
    expect(issues({ ...QUERY, granularity: 'day', order: 'desc' })).toEqual([
      {
        path: ['order'],
        message: 'A time series is sorted by date, oldest first. Leave out order, or send "asc".',
      },
    ]);
  });

  it('requires a known timezone', () => {
    expect(issues({ time_range: '7d', metrics: ['visitors'] })).toEqual([
      {
        path: ['timezone'],
        message: 'timezone is required. Use an IANA time zone identifier such as "Europe/Berlin" or "UTC".',
      },
    ]);
    expect(issues({ ...QUERY, timezone: 'Not/AZone' })).toEqual([
      {
        path: ['timezone'],
        message: 'Unknown timezone "Not/AZone". Use an IANA time zone identifier such as "Europe/Berlin".',
      },
    ]);
  });

  it.each([
    [
      'a custom range without dates',
      { time_range: 'custom' },
      'start_date and end_date are required when time_range is "custom", and must be real calendar dates',
    ],
    [
      'an impossible date',
      { time_range: 'custom', start_date: '2026-02-31', end_date: '2026-03-01' },
      'start_date and end_date are required when time_range is "custom", and must be real calendar dates',
    ],
    [
      'reversed dates',
      { time_range: 'custom', start_date: '2026-03-01', end_date: '2026-02-01' },
      'start_date must be before or equal to end_date',
    ],
  ])('rejects %s at start_date', (_label, range, message) => {
    expect(issues({ ...QUERY, ...range })).toEqual([{ path: ['start_date'], message }]);
  });

  it('lists every problem at once, also next to a field with a bad value', () => {
    expect(issues({ ...QUERY, metrics: ['bounce_rate'], dimensions: ['page'], limit: 100_000 })).toEqual([
      { path: ['limit'], message: expect.stringContaining('10000') },
      { path: ['metrics', 0], message: expect.stringContaining("bounce_rate can't be broken down by page") },
    ]);
    expect(issues({ ...QUERY, start_date: '1/1/2026', order_by: 'pageviews' })).toEqual([
      { path: ['start_date'], message: 'start_date must be in YYYY-MM-DD format' },
      { path: ['order_by'], message: 'order_by must be one of the requested metrics or dimensions' },
      {
        path: ['start_date'],
        message: 'start_date only works with time_range "custom". Remove it, or set time_range to "custom".',
      },
    ]);
  });

  it.each([
    [
      'more than 20 filters',
      Array.from({ length: 21 }, () => ({ dimension: 'page', operator: 'is', values: ['/'] })),
      ['filters'],
      'A query can have at most 20 filters',
    ],
    [
      'more than 100 values in a filter',
      [{ dimension: 'page', operator: 'is', values: Array.from({ length: 5_000 }, (_, i) => `/${i}`) }],
      ['filters', 0, 'values'],
      'A filter can have at most 100 values',
    ],
    [
      'a value longer than 500 characters',
      [{ dimension: 'page', operator: 'is', values: ['x'.repeat(501)] }],
      ['filters', 0, 'values', 0],
      'A filter value can be at most 500 characters',
    ],
    [
      'an empty value, which would drop the filter',
      [{ dimension: 'country_code', operator: 'is_not', values: ['US', ''] }],
      ['filters', 0, 'values', 1],
      'A filter value can\'t be empty. To match rows without a value, use is_not with "*".',
    ],
  ])('caps filters: rejects %s at its path, as MCP does', (_label, filters, path, message) => {
    expect(issues({ ...QUERY, filters })).toEqual([{ path, message }]);
    expect(mcpIssues({ ...QUERY, filters })).toEqual([{ path, message }]);
  });

  it('caps the characters of all filter values together', () => {
    const filters = (length: number) => [
      { dimension: 'page', operator: 'is', values: Array.from({ length: 19 }, () => 'x'.repeat(500)) },
      { dimension: 'hostname', operator: 'is', values: ['x'.repeat(length)] },
    ];

    expect(StatsApiQuerySchema.safeParse({ ...QUERY, filters: filters(500) }).success).toBe(true);
    expect(
      StatsApiQuerySchema.safeParse({ ...QUERY, filters: [...filters(500), ...filters(1).slice(1)] }).error
        ?.issues,
    ).toEqual([
      expect.objectContaining({
        path: ['filters'],
        message:
          'The filter values of a query can have at most 10,000 characters together, and these have 10,001. Use fewer values, or a * wildcard.',
      }),
    ]);
  });

  it('caps metrics at 10', () => {
    const result = StatsApiQuerySchema.safeParse({
      ...QUERY,
      metrics: Array.from({ length: 11 }, () => 'visitors'),
    });

    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: ['metrics'], message: 'A query can have at most 10 metrics' }),
    ]);
  });

  it('caps dimensions at 10', () => {
    const dimensions = Array.from({ length: 11 }, (_, i) => `global_property.key${i}`);

    expect(issues({ ...QUERY, dimensions })).toEqual([
      { path: ['dimensions'], message: 'A query can have at most 10 dimensions' },
    ]);
  });

  it.each([
    ['no metrics', { metrics: [] }],
    ['a limit over 10000', { limit: 10_001 }],
    ['a negative offset', { offset: -1 }],
    ['an offset that is not a whole number', { offset: 2.5 }],
    ['an unknown granularity', { granularity: 'second' }],
    ['an empty filter value list', { filters: [{ dimension: 'page', operator: 'is', values: [] }] }],
  ])('keeps the MCP limits: rejects %s', (_label, extra) => {
    expect(StatsApiQuerySchema.safeParse({ ...QUERY, ...extra }).success).toBe(false);
  });
});

describe('field names in messages, snake_case over REST and camelCase over MCP', () => {
  const CUSTOM = { time_range: 'custom', start_date: '2026-01-01', end_date: '2026-01-31' };

  it.each<[string, object, { path: string; message: string }[]]>([
    [
      'a custom range without dates',
      { time_range: 'custom' },
      [
        {
          path: 'start_date',
          message:
            'start_date and end_date are required when time_range is "custom", and must be real calendar dates',
        },
      ],
    ],
    [
      'reversed dates',
      { ...CUSTOM, end_date: '2025-01-01' },
      [{ path: 'start_date', message: 'start_date must be before or equal to end_date' }],
    ],
    [
      'dates with a preset',
      { ...CUSTOM, time_range: '7d' },
      ['start_date', 'end_date'].map((name) => ({
        path: name,
        message: `${name} only works with time_range "custom". Remove it, or set time_range to "custom".`,
      })),
    ],
    [
      'an unrequested sort',
      { order_by: 'pageviews' },
      [{ path: 'order_by', message: 'order_by must be one of the requested metrics or dimensions' }],
    ],
    [
      'an aggregate by date',
      { order_by: 'date' },
      [{ path: 'order_by', message: 'order_by "date" needs a granularity; aggregate results have no date' }],
    ],
    [
      'a series by a metric',
      { granularity: 'day', order_by: 'visitors' },
      [
        {
          path: 'order_by',
          message: 'A time series is sorted by date, oldest first. Leave out order_by, or send "date".',
        },
      ],
    ],
  ])('names them for %s', (_label, fields, expected) => {
    const inMcpNames = (text: string) =>
      Object.entries(MCP_NAMES).reduce((result, [name, mcpName]) => result.replaceAll(name, mcpName), text);

    expect(issues({ ...QUERY, ...fields })).toEqual(
      expected.map(({ path, message }) => ({ path: [path], message })),
    );
    expect(mcpIssues({ ...QUERY, ...fields })).toEqual(
      expected.map(({ path, message }) => ({ path: [inMcpNames(path)], message: inMcpNames(message) })),
    );
  });

  it('names them for dates in another format', () => {
    const query = { ...QUERY, ...CUSTOM, start_date: '1/1/2026', end_date: '31/1/2026' };

    expect(issues(query)).toEqual(
      expect.arrayContaining([
        { path: ['start_date'], message: 'start_date must be in YYYY-MM-DD format' },
        { path: ['end_date'], message: 'end_date must be in YYYY-MM-DD format' },
      ]),
    );
    expect(mcpIssues(query)).toEqual([
      { path: ['startDate'], message: 'startDate must be in YYYY-MM-DD format' },
      { path: ['endDate'], message: 'endDate must be in YYYY-MM-DD format' },
    ]);
  });
});

describe('granularities and ranges, over REST and MCP', () => {
  const custom = (start_date: string, end_date: string) => ({ time_range: 'custom', start_date, end_date });
  const TAKES: Record<QueryGranularity, readonly string[]> = {
    minute: ['30m', '1h'],
    hour: ['30m', '1h', '24h', 'today', 'yesterday', '7d'],
    day: QUERY_PRESET_KEYS,
    week: QUERY_PRESET_KEYS,
    month: QUERY_PRESET_KEYS,
    year: QUERY_PRESET_KEYS,
  };

  it.each(QUERY_GRANULARITIES.flatMap((granularity) => QUERY_PRESET_KEYS.map((preset) => [granularity, preset])))(
    'takes %s with %s only within its limits',
    (granularity, preset) => {
      const body = { ...QUERY, time_range: preset, granularity };
      const takes = TAKES[granularity as QueryGranularity].includes(preset);

      expect(StatsApiQuerySchema.safeParse(body).success).toBe(takes);
      expect(McpQueryInputSchema.safeParse(toMcp(body)).success).toBe(takes);
    },
  );

  it.each([
    ['realtime', '30m'],
    ['1y', '365d'],
  ])('refuses %s over REST, and reads it as %s over MCP', (old, current) => {
    const body = { ...QUERY, time_range: old };

    expect(issues(body)).toEqual([{ path: ['time_range'], message: expect.stringContaining(`"${current}"`) }]);
    expect(McpQueryInputSchema.parse(toMcp(body)).query.timeRange).toBe(current);
  });

  it.each([
    [
      '7d by the minute',
      { time_range: '7d', granularity: 'minute' },
      "7d can't be split by minute: minute works with 30m and 1h. Use hour or day.",
    ],
    [
      'a day by the minute',
      { ...custom('2026-12-01', '2026-12-01'), granularity: 'minute' },
      "2026-12-01 to 2026-12-01 (1 day) can't be split by minute: minute works with 30m and 1h. Use hour or day.",
    ],
    [
      '28d by the hour',
      { time_range: '28d', granularity: 'hour' },
      "28d can't be split by hour: hour works with 30m, 1h, 24h, today, yesterday, 7d and custom ranges up to 7 days. Use day or week.",
    ],
    [
      '8 days by the hour',
      { ...custom('2026-12-01', '2026-12-08'), granularity: 'hour' },
      "2026-12-01 to 2026-12-08 (8 days) can't be split by hour: hour works with 30m, 1h, 24h, today, yesterday, 7d and custom ranges up to 7 days. Use day or week.",
    ],
  ])('refuses %s at granularity, naming the sizes that fit', (_label, fields, message) => {
    const body = { ...QUERY, ...fields };
    const expected = [{ path: ['granularity'], message }];

    expect(issues(body)).toEqual(expected);
    expect(mcpIssues(body)).toEqual(expected);
  });

  it('takes 7 days by the hour', () => {
    const body = { ...QUERY, ...custom('2026-12-01', '2026-12-07'), granularity: 'hour' };

    expect(StatsApiQuerySchema.safeParse(body).success).toBe(true);
    expect(McpQueryInputSchema.safeParse(toMcp(body)).success).toBe(true);
  });

  it('takes a custom range of 1,827 days, and refuses one of 1,828 at its end', () => {
    const fiveYears = { ...QUERY, ...custom('2021-12-20', '2026-12-20'), granularity: 'year' };
    const longer = { ...QUERY, ...custom('2021-12-19', '2026-12-20') };
    const message =
      'A custom range can be at most 1,827 days (5 years), and 2021-12-19 to 2026-12-20 is 1,828 days. Shorten it, or split it into ranges of up to 5 years.';

    expect(StatsApiQuerySchema.safeParse(fiveYears).success).toBe(true);
    expect(McpQueryInputSchema.safeParse(toMcp(fiveYears)).success).toBe(true);
    expect(issues(longer)).toEqual([{ path: ['end_date'], message }]);
    expect(mcpIssues(longer)).toEqual([{ path: ['endDate'], message }]);
  });

  it('refuses one date sent with a preset, at that date', () => {
    expect(issues({ ...QUERY, time_range: 'ytd', end_date: '2026-01-31' })).toEqual([
      {
        path: ['end_date'],
        message: 'end_date only works with time_range "custom". Remove it, or set time_range to "custom".',
      },
    ]);
  });
});

describe('the same query over REST and MCP', () => {
  const CUSTOM = {
    time_range: 'custom',
    start_date: '2026-11-01',
    end_date: '2026-11-07',
    timezone: 'Europe/Berlin',
  };

  const sqlOf = (query: Parameters<typeof planQuery>[0]) => buildAnalyticsQuery(planQuery(query), 'site-1');

  it.each([
    [
      'a breakdown over both tables',
      {
        metrics: ['visitors', 'pageviews', 'bounce_rate'],
        dimensions: ['device_type'],
        filters: [{ dimension: 'country_code', operator: 'is', values: ['DK'] }],
        order_by: 'visitors',
        order: 'asc',
        limit: 5,
      },
    ],
    [
      'a sessions series',
      {
        metrics: ['sessions', 'bounce_rate'],
        dimensions: ['entry_page'],
        filters: [{ dimension: 'exit_page', operator: 'is_not', values: ['/'] }],
        granularity: 'day',
      },
    ],
  ])('builds the same SQL and params for %s', (_label, fields) => {
    const body = { ...CUSTOM, ...fields };

    expect(sqlOf(StatsApiQuerySchema.parse(body))).toEqual(sqlOf(McpQueryInputSchema.parse(toMcp(body)).query));
  });

  it('builds the same SQL for the names MCP took before', () => {
    const current = {
      ...CUSTOM,
      metrics: ['avg_session_duration'],
      dimensions: ['channel'],
      filters: [{ dimension: 'event_property.plan', operator: 'is_not', values: ['free'] }],
    };
    const deprecated = {
      ...toMcp(CUSTOM),
      metrics: ['avg_visit_duration'],
      dimensions: ['referrer_source'],
      filters: [{ column: 'cep.plan', operator: '!=', values: ['free'] }],
    };

    expect(sqlOf(McpQueryInputSchema.parse(deprecated).query)).toEqual(sqlOf(StatsApiQuerySchema.parse(current)));
  });
});
