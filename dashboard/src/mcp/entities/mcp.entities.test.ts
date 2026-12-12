import { describe, it, expect } from 'vitest';
import { McpQueryInputSchema } from '@/mcp/entities/mcp.entities';

describe('McpQueryInputSchema', () => {
  it('accepts valid input with all fields', () => {
    const input = {
      metrics: ['visitors', 'pageviews'],
      dimensions: ['device_type'],
      filters: [{ column: 'url', operator: '=', values: ['/'] }],
      timeRange: '28d',
      timezone: 'UTC',
      granularity: 'day',
      orderBy: 'visitors',
      order: 'desc',
      limit: 50,
    };
    const result = McpQueryInputSchema.safeParse(input);
    expect(result.success).toBe(true);
  });

  it('applies the order default and leaves the limit default to the query builder', () => {
    const input = { metrics: ['visitors'], timeRange: '7d', timezone: 'UTC' };
    const result = McpQueryInputSchema.safeParse(input);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBeUndefined();
      expect(result.data.order).toBe('desc');
    }
  });

  it('rejects empty metrics array', () => {
    const result = McpQueryInputSchema.safeParse({ metrics: [], timeRange: '7d', timezone: 'UTC' });
    expect(result.success).toBe(false);
  });

  it('rejects unknown metric keys', () => {
    const result = McpQueryInputSchema.safeParse({ metrics: ['fake_metric'], timeRange: '7d', timezone: 'UTC' });
    expect(result.success).toBe(false);
  });

  it('rejects unknown dimension keys', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      dimensions: ['fake_dim'],
      timeRange: '7d',
      timezone: 'UTC',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid time range', () => {
    const result = McpQueryInputSchema.safeParse({ metrics: ['visitors'], timeRange: 'invalid', timezone: 'UTC' });
    expect(result.success).toBe(false);
  });

  it('rejects limit above 10000', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: '7d',
      timezone: 'UTC',
      limit: 50000,
    });
    expect(result.success).toBe(false);
  });

  it('rejects limit of 0', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: '7d',
      timezone: 'UTC',
      limit: 0,
    });
    expect(result.success).toBe(false);
  });

  it('rejects negative limit', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: '7d',
      timezone: 'UTC',
      limit: -1,
    });
    expect(result.success).toBe(false);
  });

  it('accepts date as orderBy for time-series queries', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: '7d',
      timezone: 'UTC',
      granularity: 'day',
      orderBy: 'date',
    });
    expect(result.success).toBe(true);
  });

  it('accepts referrer dimensions', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      dimensions: ['referrer_source'],
      timeRange: '7d',
      timezone: 'UTC',
    });
    expect(result.success).toBe(true);
  });

  it('accepts referrer_source_name dimension', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      dimensions: ['referrer_source_name'],
      timeRange: '7d',
      timezone: 'UTC',
    });
    expect(result.success).toBe(true);
  });

  it('requires both dates for custom time range', () => {
    expect(
      McpQueryInputSchema.safeParse({ metrics: ['visitors'], timeRange: 'custom', timezone: 'UTC' }).success,
    ).toBe(false);
    expect(
      McpQueryInputSchema.safeParse({
        metrics: ['visitors'],
        timeRange: 'custom',
        timezone: 'UTC',
        startDate: '2026-01-01',
      }).success,
    ).toBe(false);
    expect(
      McpQueryInputSchema.safeParse({
        metrics: ['visitors'],
        timeRange: 'custom',
        timezone: 'UTC',
        startDate: '2026-01-01',
        endDate: '2026-01-31',
      }).success,
    ).toBe(true);
  });

  it('rejects startDate after endDate', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: 'custom',
      timezone: 'UTC',
      startDate: '2026-02-01',
      endDate: '2026-01-01',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid date format', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: 'custom',
      timezone: 'UTC',
      startDate: '01/01/2026',
      endDate: '01/31/2026',
    });
    expect(result.success).toBe(false);
  });

  it('accepts a global-property filter column in gp.<key> form', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: '7d',
      timezone: 'UTC',
      filters: [{ column: 'gp.plan', operator: '=', values: ['pro'] }],
    });
    expect(result.success).toBe(true);
  });

  it('rejects a malformed global-property filter column (empty key)', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: '7d',
      timezone: 'UTC',
      filters: [{ column: 'gp.', operator: '=', values: ['pro'] }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects an unknown non-gp filter column', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: '7d',
      timezone: 'UTC',
      filters: [{ column: 'not_a_column', operator: '=', values: ['x'] }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid filter operator', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: '7d',
      timezone: 'UTC',
      filters: [{ column: 'url', operator: 'LIKE', values: ['/'] }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects filter with empty values array', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: '7d',
      timezone: 'UTC',
      filters: [{ column: 'url', operator: '=', values: [] }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects an omitted timezone on the timezone field', () => {
    const result = McpQueryInputSchema.safeParse({ metrics: ['visitors'], timeRange: '7d' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.join('.') === 'timezone');
      expect(issue?.message).toContain('timezone is required');
    }
  });

  it.each(['Foo/Bar', 'Etc/Unknown', '', '   ', '__proto__', 'constructor'])(
    'rejects unknown timezone %j on the timezone field',
    (timezone) => {
      const result = McpQueryInputSchema.safeParse({ metrics: ['visitors'], timeRange: '7d', timezone });
      expect(result.success).toBe(false);
      if (!result.success) {
        const issue = result.error.issues.find((i) => i.path.join('.') === 'timezone');
        expect(issue?.message).toContain(JSON.stringify(timezone));
        expect(issue?.message).toContain('Europe/Berlin');
      }
    },
  );

  it.each([
    ['europe/berlin', 'Europe/Berlin'],
    ['Europe/Berlin', 'Europe/Berlin'],
    ['America/New_York', 'America/New_York'],
    ['UTC', 'UTC'],
    ['Etc/UTC', 'Etc/UTC'],
  ])('normalizes timezone %j to %j', (timezone, expected) => {
    const result = McpQueryInputSchema.safeParse({ metrics: ['visitors'], timeRange: '7d', timezone });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.timezone).toBe(expected);
    }
  });

  it.each([null, 1, ['UTC'], { zone: 'UTC' }])('rejects non-string timezone %j', (timezone) => {
    const result = McpQueryInputSchema.safeParse({ metrics: ['visitors'], timeRange: '7d', timezone });
    expect(result.success).toBe(false);
  });

  it('rejects invalid granularity', () => {
    const result = McpQueryInputSchema.safeParse({
      metrics: ['visitors'],
      timeRange: '7d',
      timezone: 'UTC',
      granularity: 'yearly',
    });
    expect(result.success).toBe(false);
  });

  describe('orderBy', () => {
    const base = { metrics: ['visitors'], dimensions: ['referrer_source'], timeRange: '7d', timezone: 'UTC' };
    const issues = (input: object) => {
      const result = McpQueryInputSchema.safeParse({ ...base, ...input });
      return result.success ? [] : result.error.issues.map((issue) => issue.message);
    };

    it('accepts a requested metric or dimension in an aggregate', () => {
      expect(issues({ orderBy: 'visitors' })).toEqual([]);
      expect(issues({ orderBy: 'referrer_source' })).toEqual([]);
    });

    it('rejects an unrequested key in an aggregate', () => {
      expect(issues({ orderBy: 'pageviews' })).toEqual([
        'orderBy must be "date" or one of the requested metrics or dimensions',
      ]);
    });

    it('rejects date in an aggregate', () => {
      expect(issues({ orderBy: 'date' })).toEqual([
        'orderBy "date" needs a granularity; aggregate results have no date',
      ]);
    });

    it('accepts any known key in a time series, which ignores it', () => {
      expect(issues({ granularity: 'day', orderBy: 'pageviews' })).toEqual([]);
      expect(issues({ granularity: 'hour', orderBy: 'date' })).toEqual([]);
    });

    it('reports an unknown key once', () => {
      expect(issues({ orderBy: 'bounce_rate' })).toHaveLength(1);
      expect(issues({ orderBy: 'bounce_rate' })[0]).toMatch(/^orderBy must be one of: date, visitors/);
    });
  });
});
