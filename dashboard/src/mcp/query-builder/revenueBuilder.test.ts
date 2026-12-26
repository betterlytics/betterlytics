import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/env', () => ({ env: {} }));
vi.mock('@/repositories/clickhouse/usage.repository', () => ({}));

import type { RevenueScope } from '@/entities/analytics/revenue.entities';
import type { McpQueryRevenueInput } from '@/mcp/entities/mcp.entities';
import { buildRevenueQuery } from '@/mcp/query-builder/revenueBuilder';

const SCOPE: RevenueScope = {
  siteId: 'site-1',
  connections: [
    { id: 'a', productIds: [], mode: 'live', status: 'ok', importedUntil: new Date(), updatedAt: new Date() },
  ],
  currency: 'EUR',
  isTest: false,
};

const build = (overrides: Partial<McpQueryRevenueInput>, oldestVisit: string | null = null) =>
  buildRevenueQuery(
    { metrics: ['net_revenue'], timeRange: '7d', timezone: 'UTC', order: 'desc', limit: 100, ...overrides },
    SCOPE,
    oldestVisit,
  );

describe('buildRevenueQuery', () => {
  it('names payments without a visit instead of leaving them out', () => {
    const { taggedSql, taggedParams } = build({ dimensions: ['utm_campaign', 'billing'] });

    expect(taggedSql).toContain(
      "if(matched_by = 'none', {notMatched:String}, toString(utm_campaign)) AS utm_campaign",
    );
    expect(taggedSql).toContain('toString(billing) AS billing');
    expect(taggedSql).not.toContain("utm_campaign != ''");
    expect(taggedParams.notMatched).toBe('(not matched)');
  });

  it('only looks at visits when a metric or filter needs them', () => {
    expect(build({}).taggedSql).not.toContain('analytics.sessions');
    const filters = [
      { column: 'device_type', operator: '=', values: ['mobile'] },
      { column: 'entry_page', operator: '!=', values: ['/blog*'] },
    ] as const;
    const { taggedSql, taggedParams } = build({ filters: filters.map((f) => ({ ...f, values: [...f.values] })) });
    expect(taggedSql).not.toContain('analytics.sessions');
    expect(taggedParams).toMatchObject({ query_filter_0: ['mobile'], mcp_page_filter_0: ['/blog%'] });
    expect(build({ metrics: ['revenue_per_visit'] }).taggedSql).toContain('CROSS JOIN');
    expect(build({ metrics: ['revenue_per_visit'], dimensions: ['country_code'] }).taggedSql).toContain(
      'ON visited.country_code = earned.country_code',
    );
  });

  it('starts at the oldest credited visit when it looks for the visits that pass the filters', () => {
    const { taggedSql, taggedParams } = build(
      {
        metrics: ['revenue_per_visit'],
        filters: [
          { column: 'exit_page', operator: '=', values: ['/thanks'] },
          { column: 'browser_version', operator: '=', values: ['143'] },
          { column: 'device_type', operator: '=', values: ['mobile'] },
        ],
      },
      '2025-01-01 00:00:00',
    );

    expect(taggedParams.visit_startDate).toBe('2025-01-01 00:00:00');
    // The visits to divide by are only those of the range itself
    expect(taggedParams.visited_startDate).toBe(taggedParams.paidFrom);
    expect(taggedParams).toMatchObject({
      query_filter_0: ['mobile'],
      visit_mcp_page_filter_0: ['/thanks'],
      visited_mcp_page_filter_0: ['/thanks'],
    });
    const used = new Set([...taggedSql.matchAll(/\{(\w+):/g)].map(([, name]) => name));
    expect(new Set(Object.keys(taggedParams))).toEqual(used);
  });

  it('fills days without payments, but not in a breakdown', () => {
    expect(build({ granularity: 'day' }).taggedSql).toContain('WITH FILL');
    expect(build({ granularity: 'day', dimensions: ['provider'] }).taggedSql).not.toContain('WITH FILL');

    // Days with visits and no payments earned 0 per visit, so those have to come from the visits
    const perVisit = { metrics: ['revenue_per_visit'], granularity: 'day' } as const;
    expect(build({ ...perVisit, metrics: [...perVisit.metrics] }).taggedSql).toContain('FULL JOIN');
    expect(
      build({ ...perVisit, metrics: [...perVisit.metrics], dimensions: ['country_code'] }).taggedSql,
    ).toContain('LEFT JOIN');
  });

  it('refuses names that are not in the registries', () => {
    expect(() => build({ dimensions: ['x; DROP TABLE y' as never] })).toThrow('Unknown dimension');
    expect(() => build({ orderBy: 'x; DROP TABLE y' as never })).toThrow();
  });
});
