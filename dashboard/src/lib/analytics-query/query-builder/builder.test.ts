import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/env', () => ({
  env: {
    SAMPLING_TRAFFIC_THRESHOLD: 100_000,
    SAMPLING_FACTOR: 0.25,
    HIGH_TRAFFIC_CONCURRENCY_LIMIT: 20,
  },
}));

vi.mock('@/repositories/clickhouse/usage.repository', () => ({
  isHighTrafficSite: vi.fn().mockResolvedValue(false),
}));

vi.mock('@/observability/clickhouse-concurrency', () => ({
  setSiteConcurrencyLimit: vi.fn(),
}));

import { buildAnalyticsQuery } from '@/lib/analytics-query/query-builder/builder';
import { aliasSql } from '@/lib/analytics-query/query-builder/sql';
import { planQuery } from '@/lib/analytics-query/planner';
import { DIMENSION_KEYS } from '@/lib/analytics-query/registry/dimensions';
import type { AnalyticsQueryInput } from '@/entities/analytics/query.entities';

const siteId = 'test-site-id';

function build(overrides: Partial<AnalyticsQueryInput>) {
  const input: AnalyticsQueryInput = {
    metrics: ['pageviews'],
    timeRange: '7d',
    timezone: 'UTC',
    order: 'desc',
    ...overrides,
  };
  return buildAnalyticsQuery(planQuery(input), siteId);
}

const count = (text: string, part: string) => text.split(part).length - 1;

describe('buildAnalyticsQuery', () => {
  it('answers event metrics from analytics.events for the site', () => {
    const result = build({ metrics: ['pageviews', 'custom_events'] });

    expect(result.taggedSql).toContain("countIf(event_type = 'pageview') AS pageviews");
    expect(result.taggedSql).toContain("countIf(event_type = 'custom') AS custom_events");
    expect(result.taggedSql).toContain('FROM analytics.events');
    expect(result.taggedSql).not.toContain('analytics.sessions');
    expect(result.taggedParams.site_id).toBe(siteId);
  });

  it('answers visitors and sessions from analytics.sessions without an event dimension', () => {
    const result = build({ metrics: ['visitors', 'sessions'], dimensions: ['utm_source'] });

    expect(result.taggedSql).toContain('FROM analytics.sessions FINAL');
    expect(result.taggedSql).toContain('uniq(visitor_id) AS visitors');
    expect(result.taggedSql).toContain('count() AS sessions');
    expect(result.taggedSql).not.toContain('FROM analytics.events');
    expect(result.taggedParams.siteId).toBe(siteId);
  });

  it('answers visitors from analytics.events with an event dimension, counting the sessions that started in the range', () => {
    const result = build({ metrics: ['visitors'], dimensions: ['page'] });

    expect(result.taggedSql).toContain(
      'uniqIf(visitor_id, session_created_at BETWEEN {start_date:DateTime} AND {end_date:DateTime}) AS visitors',
    );
    expect(result.taggedSql).toContain('url AS dim_0');
    expect(result.taggedSql).not.toContain('analytics.sessions');
  });

  describe('the null row of a breakdown', () => {
    const LEFT_OUT = ['event_name', 'outbound_link'];

    it.each([...DIMENSION_KEYS.filter((key) => !LEFT_OUT.includes(key)), 'global_property.plan'] as const)(
      'keeps what has no %s, and returns it as null',
      (dimension) => {
        const result = build({ metrics: ['visitors'], dimensions: [dimension] });

        expect(result.taggedSql).toContain("SELECT nullIf(dim_0, '') AS dim_0, visitors");
        expect(result.taggedSql).not.toContain("!= ''");
      },
    );

    it.each([
      ['event_name', "custom_event_name != ''"],
      ['outbound_link', "outbound_link_url != ''"],
      ['event_property.plan', "JSONExtractString(custom_event_json, {dimension_key_0:String}) != ''"],
    ] as const)('leaves out the events without %s, which are of another kind', (dimension, predicate) => {
      const result = build({ metrics: ['visitors'], dimensions: [dimension, 'global_property.plan'] });

      expect(result.taggedSql).toContain(predicate);
      expect(count(result.taggedSql, "!= ''")).toBe(1);
    });

    it('keeps it in a series, in the bucket of each date', () => {
      const result = build({ metrics: ['sessions'], dimensions: ['utm_source'], granularity: 'day' });

      expect(result.taggedSql).toContain("SELECT date, nullIf(dim_0, '') AS dim_0, sessions");
      expect(result.taggedSql).not.toContain("!= ''");
    });

    it.each(['asc', 'desc'] as const)('sorts last with %s, by a dimension and by a metric', (order) => {
      const byDimension = build({ dimensions: ['city'], orderBy: 'city', order });
      const byMetric = build({ metrics: ['bounce_rate'], dimensions: ['city'], order });

      expect(byDimension.taggedSql).toContain(`ORDER BY dim_0 ${order.toUpperCase()} NULLS LAST`);
      expect(byMetric.taggedSql).toContain(
        `ORDER BY bounce_rate ${order.toUpperCase()} NULLS LAST, dim_0 ASC NULLS LAST`,
      );
    });

    it.each([
      ['is', "country_code != ''"],
      ['is_not', "country_code = ''"],
    ] as const)('is left out or picked alone by %s with "*", in every part', (operator, predicate) => {
      const result = build({
        metrics: ['pageviews', 'sessions'],
        dimensions: ['country_code'],
        filters: [{ dimension: 'country_code', operator, values: ['*'] }],
      });

      expect(count(result.taggedSql, predicate)).toBe(2);
    });
  });

  it('uses the Overview session metric formulas, but unrounded and NULL without sessions', () => {
    const result = build({ metrics: ['bounce_rate', 'avg_session_duration', 'pages_per_session'] });

    expect(result.taggedSql).toContain(
      'if(count() > 0, 100 * (count() - countIf(pageview_count > 1)) / count(), NULL) AS bounce_rate',
    );
    expect(result.taggedSql).toContain(
      "if(count() > 0, if(countIf(pageview_count > 1) > 0, sum(dateDiff('second', session_start, session_end)) / countIf(pageview_count > 1), 0), NULL) AS avg_session_duration",
    );
    expect(result.taggedSql).toContain(
      'if(count() > 0, sum(pageview_count) / count(), NULL) AS pages_per_session',
    );
    expect(result.taggedSql).not.toContain('round(');
  });

  it('averages scroll depth and time on page over the sessions that measured one, NULL without any', () => {
    const result = build({ metrics: ['avg_scroll_depth', 'avg_time_on_page'], dimensions: ['page'] });

    expect(result.taggedSql).toMatch(/arrayReduce\('avgOrNull', maxMapIf\(.+\)\.2\) AS avg_scroll_depth/);
    expect(result.taggedSql).toMatch(
      /arrayReduce\('avgOrNull', arrayFilter\(x -> x > 0, sumMapIf\(.+\)\.2\)\) AS avg_time_on_page/,
    );
  });

  it('reads only the session columns the metrics need', () => {
    const result = build({ metrics: ['sessions'] });

    expect(result.taggedSql).not.toContain('session_start');
    expect(result.taggedSql).not.toContain('visitor_id');
  });

  it('merges the totals of both tables into one row', () => {
    const result = build({ metrics: ['visitors', 'pageviews', 'bounce_rate'] });

    expect(result.taggedSql).toContain('SELECT visitors, pageviews, bounce_rate');
    expect(result.taggedSql).toContain('CROSS JOIN');
    expect(result.taggedSql).toContain('FROM analytics.events');
    expect(result.taggedSql).toContain('FROM analytics.sessions FINAL');
  });

  it('merges the parts on the date and the dimensions', () => {
    const result = build({
      metrics: ['pageviews', 'bounce_rate'],
      dimensions: ['device_type'],
      granularity: 'day',
    });

    expect(result.taggedSql).toContain("SELECT date, nullIf(dim_0, '') AS dim_0, pageviews, bounce_rate");
    expect(result.taggedSql).toContain('FULL OUTER JOIN');
    expect(result.taggedSql).toContain('USING (date, dim_0)');
  });

  it('buckets an events series by event time, session start and first session', () => {
    const result = build({
      metrics: ['visitors', 'sessions', 'pageviews'],
      dimensions: ['page'],
      granularity: 'day',
    });

    expect(count(result.taggedSql, 'FULL OUTER JOIN')).toBe(2);
    expect(result.taggedSql).toContain('min(session_created_at) AS custom_date');
    expect(result.taggedSql).toContain('toDate(custom_date, {timezone:String}) AS date');
    expect(result.taggedSql).toContain('toDate(session_created_at, {timezone:String}) AS date');
    expect(result.taggedSql).toContain('toDate(timestamp, {timezone:String}) AS date');
    expect(result.taggedSql).toContain('uniq(session_id) AS sessions');
  });

  it('buckets an hourly series by the start of the hour in the zone', () => {
    const result = build({ metrics: ['pageviews', 'sessions'], granularity: 'hour', timeRange: '24h' });

    expect(result.taggedSql).toContain('toStartOfInterval(timestamp, INTERVAL 1 HOUR, {timezone:String}) AS date');
    expect(result.taggedSql).toContain(
      'toStartOfInterval(session_created_at, INTERVAL 1 HOUR, {timezone:String}) AS date',
    );
  });

  it('counts visitors in the bucket of their first session on the sessions table', () => {
    const result = build({ metrics: ['visitors'], dimensions: ['device_type'], granularity: 'day' });

    expect(result.taggedSql).toContain(
      'min(session_created_at) OVER (PARTITION BY visitor_id, device_type) AS first_session_created_at',
    );
    expect(result.taggedSql).toContain(
      'uniqIf(visitor_id, session_created_at = first_session_created_at) AS visitors',
    );
  });

  it('zero-fills a daily series by calendar day and returns its dates as they are', () => {
    // America/Santiago skips midnight when summer time starts on 2026-09-06, so that day starts at 01:00
    const result = build({
      metrics: ['visitors', 'pageviews'],
      granularity: 'day',
      timeRange: 'custom',
      startDate: '2026-09-04',
      endDate: '2026-09-08',
      timezone: 'America/Santiago',
    });

    expect(result.taggedSql).toContain(
      'ORDER BY date ASC WITH FILL FROM toDate({startDate:DateTime}, {timezone:String}) TO toDate({fillEnd:DateTime}, {timezone:String}) + INTERVAL 1 DAY STEP INTERVAL 1 DAY',
    );
    expect(result.taggedSql).not.toContain('toTimezone');
    expect(result.taggedParams).toMatchObject({
      timezone: 'America/Santiago',
      startDate: '2026-09-04 04:00:00',
      fillEnd: '2026-09-09 02:59:59',
    });
    expect(result.granularity).toBe('day');
  });

  describe('at 12:38:20 in Berlin on 2026-12-19', () => {
    beforeEach(() => {
      vi.useFakeTimers({ now: new Date('2026-12-19T11:38:20Z'), toFake: ['Date'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const BERLIN = { metrics: ['pageviews'], timezone: 'Europe/Berlin' } as const;

    it('zero-fills an hourly series through the current hour and returns its dates in UTC', () => {
      const result = build({ ...BERLIN, granularity: 'hour', timeRange: '24h' });

      expect(result.taggedSql).toContain(
        'WITH FILL FROM toStartOfInterval({startDate:DateTime}, INTERVAL 1 HOUR, {timezone:String}) TO toStartOfInterval({fillEnd:DateTime}, INTERVAL 1 HOUR, {timezone:String}) + INTERVAL 1 HOUR STEP INTERVAL 1 HOUR',
      );
      expect(result.taggedSql).toMatch(
        /^SELECT toTimezone\(toDateTime64\(date, 0, \{timezone:String\}\), 'UTC'\) as date, q\.\* EXCEPT \(date\) FROM/,
      );
      // 13:00 yesterday to 12:59:59 today in Berlin; the fill holds the hour of now, 12:00
      expect(result.taggedParams).toMatchObject({
        timezone: 'Europe/Berlin',
        startDate: '2026-12-18 12:00:00',
        fillEnd: '2026-12-19 11:38:20',
      });
    });

    it('stops today by the hour at the current hour, not at midnight', () => {
      const result = build({ ...BERLIN, granularity: 'hour', timeRange: 'today' });

      expect(result.range.endDateTime).toBe('2026-12-19 22:59:59');
      expect(result.taggedParams.fillEnd).toBe('2026-12-19 11:38:20');
    });

    it('stops mtd and ytd at today, and a custom range that ends later too', () => {
      for (const timeRange of ['mtd', 'ytd'] as const) {
        expect(build({ ...BERLIN, granularity: 'day', timeRange }).taggedParams.fillEnd).toBe(
          '2026-12-19 11:38:20',
        );
      }
      const custom = build({
        ...BERLIN,
        granularity: 'week',
        timeRange: 'custom',
        startDate: '2026-12-01',
        endDate: '2027-01-31',
      });
      expect(custom.range.endDateTime).toBe('2027-01-31 22:59:59');
      expect(custom.taggedParams.fillEnd).toBe('2026-12-19 11:38:20');
    });

    it('fills a range that ended before now to its end', () => {
      expect(build({ ...BERLIN, granularity: 'hour', timeRange: 'yesterday' }).taggedParams.fillEnd).toBe(
        '2026-12-18 22:59:59',
      );
    });

    it('fills no rows for a custom range that starts after now', () => {
      const result = build({
        ...BERLIN,
        granularity: 'day',
        timeRange: 'custom',
        startDate: '2026-12-20',
        endDate: '2026-12-31',
      });

      expect(result.taggedSql).toContain('ORDER BY date ASC');
      expect(result.taggedSql).not.toContain('WITH FILL');
    });

    it('reads 24h from the same range with every size it takes', () => {
      const ranges = (['hour', 'day', 'week', 'month', 'year'] as const).map(
        (granularity) => build({ ...BERLIN, granularity, timeRange: '24h' }).range,
      );

      for (const range of ranges) {
        expect(range).toMatchObject({ startDateTime: '2026-12-18 12:00:00', endDateTime: '2026-12-19 11:59:59' });
      }
    });

    it('starts ytd on Jan 1 by the week too', () => {
      expect(build({ ...BERLIN, granularity: 'week', timeRange: 'ytd' }).range.startDateTime).toBe(
        '2025-12-31 23:00:00',
      );
    });

    it('buckets minutes by the start of the minute in the zone, through the current minute', () => {
      const result = build({
        ...BERLIN,
        metrics: ['pageviews', 'sessions'],
        granularity: 'minute',
        timeRange: '1h',
      });

      expect(result.taggedSql).toContain(
        'toStartOfInterval(timestamp, INTERVAL 1 MINUTE, {timezone:String}) AS date',
      );
      expect(result.taggedSql).toContain(
        'toStartOfInterval(session_created_at, INTERVAL 1 MINUTE, {timezone:String}) AS date',
      );
      expect(result.taggedSql).toContain(
        'TO toStartOfInterval({fillEnd:DateTime}, INTERVAL 1 MINUTE, {timezone:String}) + INTERVAL 1 MINUTE STEP INTERVAL 1 MINUTE',
      );
      expect(result.taggedParams).toMatchObject({
        startDate: '2026-12-19 10:39:00',
        fillEnd: '2026-12-19 11:38:20',
      });
    });
  });

  it.each([
    ['week', 'toMonday', '1 WEEK'],
    ['month', 'toStartOfMonth', '1 MONTH'],
    ['year', 'toStartOfYear', '1 YEAR'],
  ] as const)(
    'buckets by the %s as a calendar date and fills from the partial first one',
    (granularity, fn, step) => {
      // Copenhagen falls back on 2026-10-25, in the week and month this range starts in
      const result = build({
        metrics: ['visitors', 'pageviews', 'bounce_rate'],
        granularity,
        timeRange: 'custom',
        startDate: '2026-10-21',
        endDate: '2026-11-08',
        timezone: 'Europe/Copenhagen',
      });

      expect(result.taggedSql).toContain(`${fn}(timestamp, {timezone:String}) AS date`);
      expect(result.taggedSql).toContain(`${fn}(session_created_at, {timezone:String}) AS date`);
      expect(result.taggedSql).toContain(
        `WITH FILL FROM ${fn}({startDate:DateTime}, {timezone:String}) TO ${fn}({fillEnd:DateTime}, {timezone:String}) + INTERVAL ${step} STEP INTERVAL ${step}`,
      );
      expect(result.taggedSql).not.toContain('toTimezone');
      expect(result.taggedParams).toMatchObject({
        startDate: '2026-10-20 22:00:00',
        fillEnd: '2026-11-08 22:59:59',
      });
      expect(result.granularity).toBe(granularity);
    },
  );

  it('reads a custom range over 366 days whole', () => {
    const result = build({
      granularity: 'month',
      timeRange: 'custom',
      startDate: '2022-01-01',
      endDate: '2026-11-30',
    });

    expect(result.range).toMatchObject({
      startDateTime: '2022-01-01 00:00:00',
      endDateTime: '2026-11-30 23:59:59',
    });
  });

  it('does not zero-fill a series with dimensions', () => {
    const result = build({ metrics: ['pageviews'], dimensions: ['browser'], granularity: 'hour' });

    expect(result.taggedSql).toContain('ORDER BY date ASC');
    expect(result.taggedSql).not.toContain('WITH FILL');
  });

  it('keys dimensions by alias, reads channel from the effective referrer, and sorts by the alias', () => {
    const result = build({ metrics: ['sessions'], dimensions: ['channel'], orderBy: 'channel', order: 'asc' });

    expect(result.taggedSql).toContain('referrer_source_effective AS dim_0');
    expect(result.taggedSql).toContain('ORDER BY dim_0 ASC');
  });

  it('breaks sort ties by the dimensions, so pages of tied rows neither overlap nor skip a row', () => {
    const result = build({ metrics: ['visitors'], dimensions: ['page', 'browser'], limit: 10, offset: 10 });

    expect(result.taggedSql).toContain(
      'ORDER BY visitors DESC NULLS LAST, dim_0 ASC NULLS LAST, dim_1 ASC NULLS LAST',
    );
    expect(result.taggedSql).toContain('LIMIT {limit:UInt32} OFFSET {offset:UInt64}');
    expect(result.taggedParams).toMatchObject({ limit: 11, offset: 10 });
  });

  it('leaves the sort dimension out of the tie-breakers', () => {
    const result = build({
      metrics: ['sessions'],
      dimensions: ['channel', 'device_type'],
      orderBy: 'device_type',
      order: 'asc',
    });

    expect(result.taggedSql).toContain('ORDER BY dim_1 ASC NULLS LAST, dim_0 ASC NULLS LAST');
  });

  it('sorts a series with dimensions by date, then by the dimensions', () => {
    const result = build({ metrics: ['pageviews'], dimensions: ['browser'], granularity: 'day', offset: 5 });

    expect(result.taggedSql).toContain('ORDER BY date ASC, dim_0 ASC NULLS LAST');
    expect(result.taggedParams).toMatchObject({ limit: 1001, offset: 5 });
  });

  it('defaults orderBy to the first metric', () => {
    expect(build({ metrics: ['bounce_rate', 'sessions'] }).taggedSql).toContain('ORDER BY bounce_rate DESC');
  });

  it('ignores the sort key in a time series', () => {
    expect(build({ granularity: 'day', orderBy: 'date' }).taggedSql).toContain('ORDER BY date ASC');
  });

  it('defaults to 100 rows for an aggregate and 1000 for a time series, below an explicit limit', () => {
    // one row past the limit, which only says that more rows follow
    expect(build({ timeRange: '365d' }).taggedParams.limit).toBe(101);
    expect(build({ timeRange: '365d', granularity: 'day' }).taggedParams.limit).toBe(1001);
    expect(build({ timeRange: '365d', granularity: 'day', limit: 30 }).taggedParams.limit).toBe(31);
    expect(build({ limit: 25 }).taggedSql).toContain('LIMIT {limit:UInt32}');
  });

  it.each([
    ['America/Los_Angeles', '2026-09-20 07:00:00', '2026-09-23 06:59:59'],
    ['Asia/Tokyo', '2026-09-19 15:00:00', '2026-09-22 14:59:59'],
    ['UTC', '2026-09-20 00:00:00', '2026-09-22 23:59:59'],
  ])('reads custom dates as whole days in %s', (timezone, startDateTime, endDateTime) => {
    const result = build({
      metrics: ['pageviews', 'sessions'],
      timeRange: 'custom',
      startDate: '2026-09-20',
      endDate: '2026-09-22',
      timezone,
    });

    expect(result.taggedParams.start_date).toBe(startDateTime);
    expect(result.taggedParams.end_date).toBe(endDateTime);
    expect(result.taggedParams.startDate).toBe(startDateTime);
    expect(result.taggedParams.endDate).toBe(endDateTime);
  });

  it('filters event metrics on the columns of each event', () => {
    const result = build({
      metrics: ['pageviews'],
      filters: [
        { dimension: 'page', operator: 'is', values: ['/landing'] },
        { dimension: 'device_type', operator: 'is_not', values: ['mobile'] },
      ],
    });

    expect(result.taggedSql).toContain('url ILIKE pattern');
    expect(result.taggedSql).toContain('device_type NOT ILIKE pattern');
    expect(result.taggedSql).not.toContain('analytics.sessions');
  });

  it('keeps the events of the sessions that match a session filter', () => {
    const result = build({
      metrics: ['pageviews'],
      filters: [{ dimension: 'utm_source', operator: 'is', values: ['spring'] }],
    });

    expect(result.taggedSql).toContain('session_id IN (SELECT session_id FROM');
    expect(result.taggedSql).toContain('FROM analytics.sessions FINAL');
    expect(result.taggedSql).toContain('utm_source.2 ILIKE pattern');
    // the events of the range can belong to sessions that started before it
    expect(result.taggedSql).toContain('session_created_at BETWEEN (SELECT ifNull(minOrNull(session_created_at)');
  });

  it('applies entry and exit page filters to event metrics through the matching sessions', () => {
    const result = build({
      metrics: ['pageviews'],
      filters: [{ dimension: 'entry_page', operator: 'is', values: ['/blog*'] }],
    });

    expect(result.taggedSql).toContain('entry_page.2 as entry_page');
    expect(result.taggedSql).toContain(
      'arrayExists(pattern -> entry_page ILIKE pattern, {session_page_filter_0:Array(String)})',
    );
    expect(result.taggedParams.session_page_filter_0).toEqual(['/blog%']);
  });

  it('applies entry and exit page filters to the selected sessions', () => {
    const result = build({
      metrics: ['sessions'],
      filters: [
        { dimension: 'entry_page', operator: 'is', values: ['/blog*'] },
        { dimension: 'exit_page', operator: 'is_not', values: ['/pricing'] },
      ],
    });

    expect(result.taggedSql).toContain('exit_page.2 as exit_page');
    expect(result.taggedSql).toContain(
      'arrayExists(pattern -> entry_page ILIKE pattern, {page_filter_0:Array(String)})',
    );
    expect(result.taggedSql).toContain(
      'arrayAll(pattern -> exit_page NOT ILIKE pattern, {page_filter_1:Array(String)})',
    );
  });

  it('treats a bare wildcard page filter as a presence check', () => {
    const result = build({
      metrics: ['sessions'],
      filters: [{ dimension: 'entry_page', operator: 'is_not', values: ['*'] }],
    });

    expect(result.taggedSql).toContain("entry_page = ''");
  });

  it('matches %, _ and \\ in page filters literally', () => {
    const result = build({
      metrics: ['sessions'],
      filters: [{ dimension: 'entry_page', operator: 'is', values: ['/plan_pro/100%*', '/a\\b'] }],
    });

    expect(result.taggedParams.page_filter_0).toEqual(['/plan\\_pro/100\\%%', '/a\\\\b']);
  });

  it('bridges event filters on session metrics through analytics.events like the dashboard', () => {
    const result = build({
      metrics: ['bounce_rate'],
      filters: [
        { dimension: 'page', operator: 'is', values: ['/pricing'] },
        { dimension: 'event_name', operator: 'is_not', values: ['signup'] },
      ],
    });

    expect(result.taggedSql).toContain('session_id IN ( SELECT session_id FROM analytics.events');
    expect(result.taggedSql).toContain('session_id NOT IN ( SELECT session_id FROM analytics.events');
  });

  it.each([
    ['is', 'session_id IN'],
    ['is_not', 'session_id NOT IN'],
  ] as const)(
    'matches a hostname filter with %s on session metrics against the events of each session',
    (operator, bridge) => {
      const result = build({
        metrics: ['visitors', 'bounce_rate'],
        filters: [{ dimension: 'hostname', operator, values: ['app.example.com'] }],
      });

      expect(result.taggedSql).toMatch(
        new RegExp(
          `${bridge} \\( SELECT session_id FROM analytics\\.events [^)]*arrayExists\\(pattern -> domain ILIKE pattern`,
        ),
      );
      expect(count(result.taggedSql, 'domain ILIKE')).toBe(1);
    },
  );

  it('breaks a custom event property down on events', () => {
    const result = build({
      metrics: ['custom_events'],
      dimensions: ['event_property.plan'],
      filters: [{ dimension: 'event_name', operator: 'is', values: ['purchase'] }],
    });

    expect(result.taggedSql).toContain('{dimension_key_0:String}');
    expect(result.taggedParams.dimension_key_0).toBe('plan');
    expect(result.taggedSql).toContain('custom_event_name ILIKE pattern');
  });

  it('ignores duplicate metrics and dimensions', () => {
    const result = build({ metrics: ['sessions', 'sessions'], dimensions: ['os', 'os'] });

    expect(count(result.taggedSql, 'AS sessions')).toBe(1);
    expect(result.taggedSql).not.toContain('dim_1');
  });

  it.each(['visitors; DROP TABLE analytics.events', 'referrer_source_effective', 'dim_x'])(
    'refuses the column name %s',
    (name) => {
      expect(() => aliasSql(name)).toThrow();
    },
  );

  it.each([
    ['an unknown metric', { metrics: ['nope'] }, 'Unknown metric "nope"'],
    ['an unknown dimension', { dimensions: ['nope'] }, 'Unknown dimension "nope"'],
    [
      'an unknown filter dimension',
      { filters: [{ dimension: 'nope', operator: 'is', values: ['x'] }] },
      'Unknown dimension "nope"',
    ],
    [
      'a sort key outside the request',
      { orderBy: 'pageviews; DROP TABLE analytics.events' },
      'orderBy must be a requested metric or dimension',
    ],
  ])('refuses %s that skipped schema validation', (_label, overrides, message) => {
    expect(() => build(overrides as unknown as Partial<AnalyticsQueryInput>)).toThrow(message);
  });
});
