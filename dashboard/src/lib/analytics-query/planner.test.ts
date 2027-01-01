import { describe, it, expect } from 'vitest';
import { planIssues, planQuery } from '@/lib/analytics-query/planner';
import type { AnalyticsQueryInput } from '@/entities/analytics/query.entities';

function input(overrides: Partial<AnalyticsQueryInput>): AnalyticsQueryInput {
  return { metrics: ['visitors'], timeRange: '7d', timezone: 'UTC', order: 'desc', ...overrides };
}

describe('planIssues', () => {
  it.each([
    [
      'pageviews',
      'entry_page',
      "pageviews can't be broken down by entry_page: pageviews counts events, and entry_page belongs to the whole session. Use pages_per_session for the pages viewed per session by entry_page.",
    ],
    [
      'custom_events',
      'utm_source',
      "custom_events can't be broken down by utm_source: custom_events counts events, and utm_source belongs to the whole session.",
    ],
    [
      'bounce_rate',
      'event_name',
      "bounce_rate can't be broken down by event_name: bounce_rate describes whole sessions, and event_name belongs to each event.",
    ],
  ] as const)('refuses %s by %s, at the metric', (metric, dimension, message) => {
    expect(planIssues({ metrics: ['sessions', metric], dimensions: [dimension] })).toEqual([
      { code: 'incompatible_fields', path: ['metrics', 1], message },
    ]);
  });

  it('points session metrics broken down by page at entry_page', () => {
    const [issue] = planIssues({ metrics: ['bounce_rate'], dimensions: ['page'] });

    expect(issue.message).toContain('Use entry_page to break sessions down by the page they started on.');
  });

  it('refuses an event dimension together with a session dimension, at the later one', () => {
    expect(planIssues({ metrics: ['visitors'], dimensions: ['utm_source', 'device_type', 'page'] })).toEqual([
      {
        code: 'incompatible_fields',
        path: ['dimensions', 2],
        message:
          "page and utm_source can't be combined: page belongs to each event, and utm_source belongs to the whole session.",
      },
    ]);
  });

  it.each<Pick<AnalyticsQueryInput, 'dimensions'>>([
    { dimensions: ['page'] },
    { dimensions: ['utm_source'] },
    { dimensions: ['event_property.plan'] },
    { dimensions: ['device_type', 'region_code'] },
  ])('lets visitors and sessions be broken down by $dimensions', ({ dimensions }) => {
    expect(planIssues({ metrics: ['visitors', 'sessions'], dimensions })).toEqual([]);
  });

  it('lets any filter go with any metric', () => {
    const filters: AnalyticsQueryInput['filters'] = [
      { dimension: 'page', operator: 'is', values: ['/pricing'] },
      { dimension: 'utm_source', operator: 'is', values: ['newsletter'] },
      { dimension: 'entry_page', operator: 'is_not', values: ['/blog*'] },
    ];

    expect(planIssues({ metrics: ['pageviews', 'bounce_rate'], filters })).toEqual([]);
  });

  it.each(['avg_time_on_page', 'avg_scroll_depth'] as const)('needs page for %s', (metric) => {
    expect(planIssues({ metrics: [metric] })).toEqual([
      {
        code: 'incompatible_fields',
        path: ['metrics', 0],
        message: `${metric} is measured per page: add page to dimensions or filters.`,
      },
    ]);
    expect(planIssues({ metrics: [metric], dimensions: ['page'] })).toEqual([]);
    expect(
      planIssues({ metrics: [metric], filters: [{ dimension: 'page', operator: 'is', values: ['/'] }] }),
    ).toEqual([]);
  });

  it('skips names it does not know, which the schema reports', () => {
    expect(planIssues({ metrics: ['fake'], dimensions: ['nope'] } as unknown as AnalyticsQueryInput)).toEqual([]);
  });
});

describe('planQuery', () => {
  it('reads event metrics from events and the other metrics from sessions', () => {
    expect(planQuery(input({ metrics: ['visitors', 'pageviews', 'bounce_rate'] })).parts).toEqual([
      { table: 'events', bucket: 'event_time', metrics: ['pageviews'] },
      { table: 'sessions', metrics: ['visitors', 'bounce_rate'] },
    ]);
  });

  it('reads visitors and sessions from events when an event dimension needs it', () => {
    expect(planQuery(input({ metrics: ['visitors', 'sessions'], dimensions: ['page'] })).parts).toEqual([
      { table: 'events', bucket: 'event_time', metrics: ['visitors', 'sessions'] },
    ]);
  });

  it('buckets an events series by event time, session start and first session', () => {
    const plan = planQuery(
      input({ metrics: ['pageviews', 'visitors', 'sessions'], dimensions: ['event_name'], granularity: 'day' }),
    );

    expect(plan.parts).toEqual([
      { table: 'events', bucket: 'event_time', metrics: ['pageviews'] },
      { table: 'events', bucket: 'first_session', metrics: ['visitors'] },
      { table: 'events', bucket: 'session_start', metrics: ['sessions'] },
    ]);
  });

  it('turns filters into dashboard filter columns, with their scope', () => {
    const plan = planQuery(
      input({
        filters: [
          { dimension: 'page', operator: 'is', values: ['/'] },
          { dimension: 'channel', operator: 'is_not', values: ['direct'] },
          { dimension: 'region_code', operator: 'is', values: ['US-CA'] },
          { dimension: 'event_property.currency', operator: 'is', values: ['USD'] },
          { dimension: 'global_property.plan', operator: 'is', values: ['pro'] },
          { dimension: 'entry_page', operator: 'is', values: ['/blog'] },
        ],
      }),
    );

    expect(plan.filters.map(({ scope, column, operator }) => [scope, column, operator])).toEqual([
      ['event', 'url', '='],
      ['session', 'referrer_source', '!='],
      ['either', 'subdivision_code', '='],
      ['event', 'cep.currency', '='],
      ['event', 'gp.plan', '='],
      ['session', 'entry_page', '='],
    ]);
  });

  it.each([[['*', 'EUR']], [['EUR', '**']]])(
    'reads %j as a lone *, so rows without a value stay out',
    (values) => {
      const plan = planQuery(
        input({ filters: [{ dimension: 'event_property.currency', operator: 'is', values }] }),
      );

      expect(plan.filters[0].values).toEqual(['*']);
    },
  );

  it('drops duplicate metrics and dimensions and names each dimension by its position', () => {
    const plan = planQuery(input({ metrics: ['visitors', 'visitors'], dimensions: ['os', 'browser', 'os'] }));

    expect(plan.metrics).toEqual(['visitors']);
    expect(plan.dimensions.map(({ name, alias }) => [name, alias])).toEqual([
      ['os', 'dim_0'],
      ['browser', 'dim_1'],
    ]);
  });

  it('sorts by the first metric, by a dimension alias, or by date in a time series', () => {
    expect(planQuery(input({ metrics: ['sessions', 'visitors'] })).orderBy).toBe('sessions');
    expect(planQuery(input({ dimensions: ['os'], orderBy: 'os' })).orderBy).toBe('dim_0');
    expect(planQuery(input({ granularity: 'day' })).orderBy).toBe('date');
  });

  it('sorts totals and breakdowns descending and a time series ascending by default', () => {
    expect(planQuery(input({ order: undefined })).order).toBe('desc');
    expect(planQuery(input({ dimensions: ['os'], order: undefined })).order).toBe('desc');
    expect(planQuery(input({ granularity: 'day', order: undefined })).order).toBe('asc');
    expect(planQuery(input({ order: 'asc' })).order).toBe('asc');
  });

  it('throws on an unrequested sort key or a query the planner refuses', () => {
    expect(() => planQuery(input({ dimensions: ['os'], orderBy: 'browser' }))).toThrow(
      'orderBy must be a requested metric or dimension: browser',
    );
    expect(() => planQuery(input({ metrics: ['bounce_rate'], dimensions: ['page'] }))).toThrow(
      "bounce_rate can't be broken down by page",
    );
  });
});
