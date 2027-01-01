import { describe, it, expect } from 'vitest';
import { McpQueryInputBaseSchema, McpQueryInputSchema } from '@/mcp/entities/mcp.entities';

const RANGE = { timeRange: '7d', timezone: 'UTC' };

function messages(input: object) {
  const result = McpQueryInputSchema.safeParse({ metrics: ['visitors'], ...RANGE, ...input });
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('McpQueryInputSchema', () => {
  it('accepts valid input with all fields', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors', 'pageviews', 'bounce_rate'],
      dimensions: ['device_type'],
      filters: [{ dimension: 'page', operator: 'is', values: ['/'] }],
      ...RANGE,
      timeRange: '28d',
      granularity: 'day',
      orderBy: 'date',
      order: 'asc',
      limit: 50,
    });
    expect(result.success).toBe(true);
  });

  it('leaves the order and limit defaults to the planner', () => {
    const { query } = McpQueryInputSchema.parse({ metrics: ['visitors'], ...RANGE });
    expect(query.limit).toBeUndefined();
    expect(query.order).toBeUndefined();
  });

  it.each([
    ['an empty metrics array', { metrics: [] }],
    ['an unknown metric', { metrics: ['fake_metric'] }],
    ['an unknown dimension', { dimensions: ['fake_dim'] }],
    ['an invalid time range', { timeRange: 'invalid' }],
    ['a limit above 10000', { limit: 50_000 }],
    ['a limit of 0', { limit: 0 }],
    ['a negative limit', { limit: -1 }],
    ['a negative offset', { offset: -1 }],
    ['an invalid granularity', { granularity: 'yearly' }],
    ['a filter with no values', { filters: [{ dimension: 'page', operator: 'is', values: [] }] }],
    ['an invalid operator', { filters: [{ dimension: 'page', operator: 'LIKE', values: ['/'] }] }],
    ['a property with no key', { filters: [{ dimension: 'global_property.', operator: 'is', values: ['pro'] }] }],
    ['a filter without a dimension', { filters: [{ operator: 'is', values: ['pro'] }] }],
  ])('rejects %s', (_label, input) => {
    expect(McpQueryInputSchema.safeParse({ metrics: ['visitors'], ...RANGE, ...input }).success).toBe(false);
  });

  it('requires both dates for a custom range, in order', () => {
    const custom = { metrics: ['visitors'], timeRange: 'custom', timezone: 'UTC' };
    expect(McpQueryInputSchema.safeParse(custom).success).toBe(false);
    expect(McpQueryInputSchema.safeParse({ ...custom, startDate: '2026-01-01' }).success).toBe(false);
    expect(
      McpQueryInputSchema.safeParse({ ...custom, startDate: '2026-02-01', endDate: '2026-01-01' }).success,
    ).toBe(false);
    expect(
      McpQueryInputSchema.safeParse({ ...custom, startDate: '01/01/2026', endDate: '01/31/2026' }).success,
    ).toBe(false);
    expect(
      McpQueryInputSchema.safeParse({ ...custom, startDate: '2026-01-01', endDate: '2026-01-31' }).success,
    ).toBe(true);
  });

  it('rejects an omitted timezone on the timezone field', () => {
    const result = McpQueryInputSchema.safeParse({ metrics: ['visitors'], timeRange: '7d' });
    expect(result.error?.issues.find((i) => i.path.join('.') === 'timezone')?.message).toContain(
      'timezone is required',
    );
  });

  it.each(['Foo/Bar', 'Etc/Unknown', '', '   ', '__proto__', 'constructor'])(
    'rejects unknown timezone %j on the timezone field',
    (timezone) => {
      const result = McpQueryInputSchema.safeParse({ metrics: ['visitors'], timeRange: '7d', timezone });
      const issue = result.error?.issues.find((i) => i.path.join('.') === 'timezone');
      expect(issue?.message).toContain(JSON.stringify(timezone));
      expect(issue?.message).toContain('Europe/Berlin');
    },
  );

  it.each([
    ['europe/berlin', 'Europe/Berlin'],
    ['America/New_York', 'America/New_York'],
    ['Etc/UTC', 'Etc/UTC'],
  ])('normalizes timezone %j to %j', (timezone, expected) => {
    expect(McpQueryInputSchema.parse({ metrics: ['visitors'], timeRange: '7d', timezone }).query.timezone).toBe(
      expected,
    );
  });

  it.each([null, 1, ['UTC'], { zone: 'UTC' }])('rejects non-string timezone %j', (timezone) => {
    expect(McpQueryInputSchema.safeParse({ metrics: ['visitors'], timeRange: '7d', timezone }).success).toBe(
      false,
    );
  });

  it('refuses a breakdown the planner refuses, naming both fields', () => {
    expect(messages({ metrics: ['pageviews', 'bounce_rate'], dimensions: ['entry_page'] })).toEqual([
      "pageviews can't be broken down by entry_page: pageviews counts events, and entry_page belongs to the whole session. Use pages_per_session for the pages viewed per session by entry_page.",
    ]);
  });

  it.each([
    ['metrics', 'toString', /^Unknown metric "toString"\. Use one of: visitors, /],
    ['dimensions', 'constructor', /^Unknown dimension "constructor"\. Use one of: page, /],
    ['dimensions', '__proto__', /^Unknown dimension "__proto__"\. Use one of: page, /],
  ])('lists the valid names for a name of Object.prototype in %s: %s', (field, value, message) => {
    expect(messages({ [field]: [value] })).toEqual([expect.stringMatching(message)]);
  });

  it.each(['event_property.', 'global_property.pl\u0007an', `cep.${'k'.repeat(65)}`])(
    'rejects the property dimension %j on the server',
    (dimension) => {
      expect(messages({ dimensions: [dimension] })).toEqual([expect.stringMatching(/^Unknown dimension /)]);
    },
  );

  it('lists the valid names for a filter on a name of Object.prototype', () => {
    expect(messages({ filters: [{ column: 'constructor', operator: '=', values: ['x'] }] })).toEqual([
      expect.stringMatching(/^Unknown dimension "constructor"\. Use one of: page, /),
    ]);
  });

  describe('deprecated names', () => {
    it('maps the names MCP took before to the current ones', () => {
      const { query } = McpQueryInputSchema.parse({
        metrics: ['sessions', 'avg_visit_duration'],
        dimensions: ['referrer_source', 'subdivision_code'],
        filters: [
          { column: 'url', operator: '=', values: ['/pricing'] },
          { column: 'custom_event_name', operator: '!=', values: ['signup'] },
          { column: 'cep.plan', operator: '=', values: ['pro'] },
          { column: 'gp.tier', operator: '=', values: ['gold'] },
          { column: 'referrer_source_name', operator: '=', values: ['google.com'] },
          { column: 'domain', operator: '=', values: ['example.com'] },
          { column: 'outbound_link_url', operator: '=', values: ['*'] },
        ],
        orderBy: 'avg_visit_duration',
        ...RANGE,
      });

      expect(query.metrics).toEqual(['sessions', 'avg_session_duration']);
      expect(query.dimensions).toEqual(['channel', 'region_code']);
      expect(query.filters).toEqual([
        { dimension: 'page', operator: 'is', values: ['/pricing'] },
        { dimension: 'event_name', operator: 'is_not', values: ['signup'] },
        { dimension: 'event_property.plan', operator: 'is', values: ['pro'] },
        { dimension: 'global_property.tier', operator: 'is', values: ['gold'] },
        { dimension: 'referrer_domain', operator: 'is', values: ['google.com'] },
        { dimension: 'hostname', operator: 'is', values: ['example.com'] },
        { dimension: 'outbound_link', operator: 'is', values: ['*'] },
      ]);
      expect(query.orderBy).toBe('avg_session_duration');
    });

    it('remembers each name the caller sent, for the result rows', () => {
      const { sentNames } = McpQueryInputSchema.parse({
        metrics: ['visitors', 'avg_visit_duration'],
        dimensions: ['referrer_source', 'device_type'],
        ...RANGE,
      });

      expect(sentNames).toEqual({ avg_session_duration: 'avg_visit_duration', channel: 'referrer_source' });
    });

    it('takes current and deprecated names side by side', () => {
      const { query } = McpQueryInputSchema.parse({
        metrics: ['visitors'],
        dimensions: ['url'],
        orderBy: 'page',
        filters: [{ dimension: 'page', operator: '=', values: ['/'] }],
        ...RANGE,
      });

      expect(query.dimensions).toEqual(['page']);
      expect(query.orderBy).toBe('page');
      expect(query.filters).toEqual([{ dimension: 'page', operator: 'is', values: ['/'] }]);
    });

    it('gives pageviews its current meaning, as query_sessions callers get it too', () => {
      expect(messages({ metrics: ['sessions', 'pageviews'], dimensions: ['entry_page'] })).toEqual([
        expect.stringContaining("pageviews can't be broken down by entry_page"),
      ]);
    });

    it.each([
      ['event_type', /^event_type was removed\. Count one kind of event with pageviews/],
      ['referrer_search_term', /^referrer_search_term was removed/],
    ])('says what replaced %s', (column, message) => {
      expect(messages({ filters: [{ column, operator: '=', values: ['x'] }] })).toEqual([
        expect.stringMatching(message),
      ]);
    });

    it('takes a filter dimension under one name only', () => {
      expect(messages({ filters: [{ dimension: 'page', column: 'url', operator: 'is', values: ['/'] }] })).toEqual(
        ['A filter needs a dimension (or column, its deprecated name), but not both.'],
      );
    });

    it('names the current preset in a message about a deprecated one', () => {
      expect(messages({ timeRange: '1y', granularity: 'hour' })).toEqual([
        expect.stringMatching(/^365d can't be split by hour/),
      ]);
      expect(messages({ timeRange: 'realtime', granularity: 'minute' })).toEqual([]);
    });

    it('registers the deprecated names with the MCP SDK, which checks the arguments first', () => {
      const result = McpQueryInputBaseSchema.safeParse({
        metrics: ['avg_visit_duration'],
        dimensions: ['url', 'cep.plan'],
        filters: [{ column: 'referrer_source', operator: '!=', values: ['direct'] }],
        timeRange: 'realtime',
        timezone: 'UTC',
      });

      expect(result.success).toBe(true);
    });
  });

  describe('orderBy', () => {
    const base = { metrics: ['visitors'], dimensions: ['channel'] };

    it('accepts a requested metric or dimension in an aggregate, in either name', () => {
      expect(messages({ ...base, orderBy: 'visitors' })).toEqual([]);
      expect(messages({ ...base, orderBy: 'channel' })).toEqual([]);
      expect(messages({ ...base, orderBy: 'referrer_source' })).toEqual([]);
    });

    it('rejects an unrequested key or date in an aggregate', () => {
      expect(messages({ ...base, orderBy: 'pageviews' })).toEqual([
        'orderBy must be one of the requested metrics or dimensions',
      ]);
      expect(messages({ ...base, orderBy: 'date' })).toEqual([
        'orderBy "date" needs a granularity; aggregate results have no date',
      ]);
    });

    it('takes only "date" and "asc" in a time series, as the stats API does', () => {
      const series = { ...base, granularity: 'day' };

      expect(messages({ ...series, orderBy: 'date', order: 'asc' })).toEqual([]);
      expect(messages({ ...series, orderBy: 'url', order: 'desc' })).toEqual([
        'A time series is sorted by date, oldest first. Leave out orderBy, or send "date".',
        'A time series is sorted by date, oldest first. Leave out order, or send "asc".',
      ]);
      expect(messages({ ...series, orderBy: 'nope' })).toEqual([
        'A time series is sorted by date, oldest first. Leave out orderBy, or send "date".',
      ]);
    });
  });
});
