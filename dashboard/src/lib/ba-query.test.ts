import { describe, it, expect, vi } from 'vitest';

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

import { BAQuery } from './ba-query';
import { safeSql } from './safe-sql';
import type { QueryFilter } from '@/entities/analytics/filter.entities';

function makeFilter(
  column: QueryFilter['column'],
  operator: QueryFilter['operator'],
  values: string[],
  id = 'filter-1',
): QueryFilter {
  return { id, column, operator, values };
}

function buildSql(filters: QueryFilter[]) {
  const parts = BAQuery.getFilterQuery(filters);
  return parts.map((part) => part.taggedSql).join(' AND ');
}

describe('getFilterQuery bare wildcard semantics', () => {
  it('treats = * as "value present"', () => {
    const sql = buildSql([makeFilter('custom_event_name', '=', ['*'])]);

    expect(sql).toBe(`custom_event_name != ''`);
  });

  it('treats != * as "value absent"', () => {
    const sql = buildSql([makeFilter('utm_source', '!=', ['*'])]);

    expect(sql).toBe(`utm_source = ''`);
  });

  it('keeps the ILIKE path for event_type since Enum8 cannot compare to empty string', () => {
    const sql = buildSql([makeFilter('event_type', '=', ['*'])]);

    expect(sql).toContain('event_type ILIKE pattern');
    expect(sql).not.toContain(`event_type != ''`);
  });

  it('keeps the NOT ILIKE path for event_type != *', () => {
    const sql = buildSql([makeFilter('event_type', '!=', ['*'])]);

    expect(sql).toContain('event_type NOT ILIKE pattern');
    expect(sql).not.toContain(`event_type = ''`);
  });

  it('does not special-case a wildcard mixed with other values', () => {
    const sql = buildSql([makeFilter('custom_event_name', '=', ['signup', '*'])]);

    expect(sql).toContain('custom_event_name ILIKE pattern');
  });

  it('does not special-case partial wildcard patterns', () => {
    const sql = buildSql([makeFilter('url', '=', ['/docs/*'])]);

    expect(sql).toContain('url ILIKE pattern');
  });

  it('applies the referrer_source column override to presence checks', () => {
    const sql = buildSql([makeFilter('referrer_source', '=', ['*'])]);

    expect(sql).toBe(`referrer_source_effective != ''`);
  });
});

describe('getFilterQuery regressions', () => {
  it('keeps = as arrayExists ILIKE for plain values', () => {
    const sql = buildSql([makeFilter('custom_event_name', '=', ['signup'])]);

    expect(sql).toMatch(/arrayExists\(pattern -> custom_event_name ILIKE pattern/);
  });

  it('keeps != as arrayAll NOT ILIKE for plain values', () => {
    const sql = buildSql([makeFilter('custom_event_name', '!=', ['signup'])]);

    expect(sql).toMatch(/arrayAll\(pattern -> custom_event_name NOT ILIKE pattern/);
  });

  it('keeps gp bare wildcard as key existence', () => {
    const equals = buildSql([makeFilter('gp.plan', '=', ['*'])]);
    const notEquals = buildSql([makeFilter('gp.plan', '!=', ['*'])]);

    expect(equals).toContain('has(global_properties_keys');
    expect(notEquals).toContain('NOT has(global_properties_keys');
  });
});

describe('getFilterQuery custom event properties', () => {
  it('filters = through JSONExtractString on the blob', () => {
    const sql = buildSql([makeFilter('cep.plan', '=', ['pro'])]);

    expect(sql).toMatch(/arrayExists\(pattern -> JSONExtractString\(custom_event_json, \{cep_key_0:String\}\) ILIKE pattern/);
  });

  it('keeps != as a per-event arrayAll NOT ILIKE', () => {
    const sql = buildSql([makeFilter('cep.plan', '!=', ['pro'])]);

    expect(sql).toMatch(/arrayAll\(pattern -> JSONExtractString\(custom_event_json, \{cep_key_0:String\}\) NOT ILIKE pattern/);
  });

  it('keeps cep bare wildcard as key existence', () => {
    const equals = buildSql([makeFilter('cep.plan', '=', ['*'])]);
    const notEquals = buildSql([makeFilter('cep.plan', '!=', ['*'])]);

    expect(equals).toContain('JSONHas(custom_event_json');
    expect(notEquals).toContain('NOT JSONHas(custom_event_json');
  });
});

describe('getFilterQuery literal metacharacters', () => {
  function buildParams(filters: QueryFilter[]) {
    return Object.assign({}, ...BAQuery.getFilterQuery(filters).map((part) => part.taggedParams));
  }

  it.each(['=', '!='] as const)('escapes underscore, percent and backslash for %s', (operator) => {
    const params = buildParams([makeFilter('custom_event_name', operator, ['plan_pro', '50%off', 'a\\b'])]);

    expect(params).toEqual({ query_filter_0: ['plan\\_pro', '50\\%off', 'a\\\\b'] });
  });

  it('escapes before mapping * so the wildcard stays live', () => {
    const params = buildParams([makeFilter('utm_campaign', '=', ['plan_*'])]);

    expect(params).toEqual({ query_filter_0: ['plan\\_%'] });
  });

  it.each([
    ['=', 'custom_event_name ILIKE pattern'],
    ['!=', 'custom_event_name NOT ILIKE pattern'],
  ] as const)('treats a lone percent sign as a literal for %s', (operator, expected) => {
    const filters = [makeFilter('custom_event_name', operator, ['%'])];

    expect(buildSql(filters)).toContain(expected);
    expect(buildParams(filters)).toEqual({ query_filter_0: ['\\%'] });
  });

  it.each(['=', '!='] as const)('escapes global property values for %s', (operator) => {
    const params = buildParams([makeFilter('gp.plan', operator, ['plan_pro', '50%off', 'a\\b'])]);

    expect(params.query_filter_0).toEqual(['plan\\_pro', '50\\%off', 'a\\\\b']);
  });

  it('keeps a lone percent sign on a global property as a value match, not key existence', () => {
    const sql = buildSql([makeFilter('gp.plan', '=', ['%'])]);

    expect(sql).not.toContain('has(global_properties_keys');
    expect(sql).toContain('ILIKE pattern');
  });
});

describe('getTimestampRange timeWrapper', () => {
  it('reads week and month Date buckets in the query zone', () => {
    const { timeWrapper } = BAQuery.getTimestampRange(
      'week',
      'Asia/Tokyo',
      '2026-09-01 00:00:00',
      '2026-09-30 23:59:59',
    );
    const { taggedSql, taggedParams } = timeWrapper(safeSql`SELECT today() AS date`);

    expect(taggedSql).toMatch(/toTimezone\(toDateTime64\(date, 0, \{timezone[^}]*:String\}\), 'UTC'\)/);
    expect(Object.values(taggedParams)).toContain('Asia/Tokyo');
  });
});

describe('buildPositionalUrlPredicate', () => {
  it('targets path at the 1-indexed slot with arrayExists ILIKE for =', () => {
    const sql = BAQuery.buildPositionalUrlPredicate(makeFilter('url', '=', ['/signup']), 2, 0);
    expect(sql.taggedSql).toContain('path[3]');
    expect(sql.taggedSql).toContain('arrayExists');
    expect(sql.taggedSql).toContain('ILIKE');
  });

  it('uses arrayAll NOT ILIKE for !=', () => {
    const sql = BAQuery.buildPositionalUrlPredicate(makeFilter('url', '!=', ['/login']), 0, 0);
    expect(sql.taggedSql).toContain('path[1]');
    expect(sql.taggedSql).toContain('arrayAll');
    expect(sql.taggedSql).toContain('NOT ILIKE');
  });

  it('rewrites * wildcards to % in the values param', () => {
    const sql = BAQuery.buildPositionalUrlPredicate(makeFilter('url', '=', ['/dashboard/*']), 1, 4);
    expect(sql.taggedParams).toEqual({ pos_filter_4: ['/dashboard/%'] });
  });

  it('compiles a bare wildcard to a presence check on the slot', () => {
    const sql = BAQuery.buildPositionalUrlPredicate(makeFilter('url', '=', ['*']), 2, 0);
    expect(sql.taggedSql).toBe(`path[3] != ''`);
  });

  it('throws on a non-integer or out-of-range slot', () => {
    expect(() => BAQuery.buildPositionalUrlPredicate(makeFilter('url', '=', ['/x']), 1.5, 0)).toThrow();
    expect(() => BAQuery.buildPositionalUrlPredicate(makeFilter('url', '=', ['/x']), -1, 0)).toThrow();
    expect(() => BAQuery.buildPositionalUrlPredicate(makeFilter('url', '=', ['/x']), 33, 0)).toThrow();
  });
});

describe('buildEntryPredicate', () => {
  it('wraps the column in argMin over timestamp', () => {
    const sql = BAQuery.buildEntryPredicate(makeFilter('utm_source', '=', ['newsletter']), 0);
    expect(sql.taggedSql).toContain('argMin(utm_source, timestamp)');
    expect(sql.taggedSql).toContain('arrayExists');
    expect(sql.taggedParams).toEqual({ entry_filter_0: ['newsletter'] });
  });

  it('resolves referrer_source through its SQL override', () => {
    const sql = BAQuery.buildEntryPredicate(makeFilter('referrer_source', '=', ['google']), 1);
    expect(sql.taggedSql).toContain('argMin(referrer_source_effective, timestamp)');
  });

  it('compiles a bare wildcard to a presence check on the entry value', () => {
    const sql = BAQuery.buildEntryPredicate(makeFilter('utm_source', '!=', ['*']), 0);
    expect(sql.taggedSql).toBe(`argMin(utm_source, timestamp) = ''`);
  });

  it('rejects property columns', () => {
    expect(() => BAQuery.buildEntryPredicate(makeFilter('gp.tenant', '=', ['x']), 0)).toThrow();
  });
});

describe('buildExitPredicate', () => {
  it('targets the outbound link url with namespaced params', () => {
    const sql = BAQuery.buildExitPredicate(makeFilter('outbound_link_url', '=', ['https://github.com/*']), 0);
    expect(sql.taggedSql).toContain('outbound_link_url');
    expect(sql.taggedSql).toContain('ILIKE');
    expect(sql.taggedParams).toEqual({ exit_filter_0: ['https://github.com/%'] });
  });

  it('rejects property columns', () => {
    expect(() => BAQuery.buildExitPredicate(makeFilter('gp.tenant', '=', ['x']), 0)).toThrow();
  });
});

describe('buildStepEventRowPredicate', () => {
  it('compiles an event name match with namespaced params', () => {
    const sql = BAQuery.buildStepEventRowPredicate(makeFilter('custom_event_name', '=', ['signup']), 0);
    expect(sql.taggedSql).toContain('custom_event_name');
    expect(sql.taggedSql).toContain('ILIKE');
    expect(sql.taggedParams).toEqual({ stepevt_filter_0: ['signup'] });
  });

  it('compiles the positive form even for != filters', () => {
    const sql = BAQuery.buildStepEventRowPredicate(makeFilter('custom_event_name', '!=', ['signup']), 1);
    expect(sql.taggedSql).not.toContain('NOT ILIKE');
    expect(sql.taggedParams).toEqual({ stepevt_filter_1: ['signup'] });
  });

  it('compiles cep filters against the json blob with a namespaced key', () => {
    const sql = BAQuery.buildStepEventRowPredicate(makeFilter('cep.plan', '=', ['pro']), 2);
    expect(sql.taggedSql).toContain('JSONExtractString');
    expect(Object.keys(sql.taggedParams)).toContain('stepevt_filter_2');
    expect(Object.keys(sql.taggedParams)).toContain('stepevt_cep_key_2');
  });

  it('compiles a bare wildcard name to a presence check', () => {
    const sql = BAQuery.buildStepEventRowPredicate(makeFilter('custom_event_name', '=', ['*']), 0);
    expect(sql.taggedSql).toBe(`custom_event_name != ''`);
  });

  it('rejects non-cep property columns', () => {
    expect(() => BAQuery.buildStepEventRowPredicate(makeFilter('gp.tenant', '=', ['x']), 0)).toThrow();
  });

  it('rejects non-custom_event_name standard columns', () => {
    expect(() => BAQuery.buildStepEventRowPredicate(makeFilter('url', '=', ['/x']), 0)).toThrow();
  });
});

