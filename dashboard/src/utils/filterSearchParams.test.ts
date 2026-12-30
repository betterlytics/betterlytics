import { describe, it, expect } from 'vitest';
import { BAFilterSearchParams, DEFAULT_INTERVAL, resolveDefaultInterval } from '@/utils/filterSearchParams';
import { type QueryFilter } from '@/entities/analytics/filter.entities';

const TZ = 'Etc/UTC';

function decodeParams(params: Record<string, string>) {
  return BAFilterSearchParams.decode(params, TZ);
}

function encodeFilters(filters: unknown[]) {
  return JSON.stringify(filters);
}

const validFilter = { id: 'f1', column: 'url', operator: '=', values: ['/pricing'] };

describe('BAFilterSearchParams.decode with malformed query filters', () => {
  it('drops only the invalid filter and keeps the rest', () => {
    const result = decodeParams({
      queryFilters: encodeFilters([
        validFilter,
        { id: 'f2', column: 'cep.ran\tdom', operator: '=', values: ['b'] },
      ]),
    });

    expect(result.queryFilters).toHaveLength(1);
    expect(result.queryFilters[0].column).toBe('url');
  });

  it('preserves unrelated state when a filter is invalid', () => {
    const result = decodeParams({
      queryFilters: encodeFilters([{ id: 'f2', column: 'not_a_column', operator: '=', values: ['x'] }]),
      interval: '7d',
    });

    expect(result.queryFilters).toHaveLength(0);
    expect(result.interval).toBe('7d');
  });

  it('treats unparseable queryFilters JSON as empty without touching other params', () => {
    const result = decodeParams({
      queryFilters: '{not-json',
      interval: '7d',
    });

    expect(result.queryFilters).toHaveLength(0);
    expect(result.interval).toBe('7d');
  });

  it('treats non-array queryFilters JSON as empty', () => {
    const result = decodeParams({ queryFilters: JSON.stringify({ id: 'f1' }) });

    expect(result.queryFilters).toHaveLength(0);
  });

  it('drops filters with a malformed shape', () => {
    const result = decodeParams({
      queryFilters: encodeFilters([{ id: 'f2', column: 'url' }, validFilter]),
    });

    expect(result.queryFilters).toHaveLength(1);
    expect(result.queryFilters[0].id).toBe('f1');
  });
});

describe('BAFilterSearchParams.decode existing behavior', () => {
  it('keeps valid filters as-is', () => {
    const result = decodeParams({
      queryFilters: encodeFilters([validFilter, { id: 'f2', column: 'gp.plan', operator: '!=', values: ['pro'] }]),
    });

    expect(result.queryFilters).toHaveLength(2);
    expect(result.queryFilters[1].column).toBe('gp.plan');
  });

  it('still migrates legacy single-value filters', () => {
    const result = decodeParams({
      queryFilters: encodeFilters([{ id: 'f1', column: 'url', operator: '=', value: '/pricing' }]),
    });

    expect(result.queryFilters).toHaveLength(1);
    expect(result.queryFilters[0].values).toEqual(['/pricing']);
  });

  it('still caps the number of filters at the row limit', () => {
    const filters = Array.from({ length: 15 }, (_, i) => ({
      id: `f${i}`,
      column: 'url',
      operator: '=',
      values: [`/${i}`],
    }));
    const result = decodeParams({ queryFilters: encodeFilters(filters) });

    expect(result.queryFilters).toHaveLength(10);
  });
});

describe('BAFilterSearchParams round trip', () => {
  /**
   * Ids travel in the query string and sanitizeQueryFilters requires them, so
   * an encoding that omitted them would decode to nothing and a reload would
   * discard the user's filters. The decode half is covered above; this pins
   * the encode half.
   */
  it('preserves filter ids through encode and decode', () => {
    const queryFilters: QueryFilter[] = [
      { id: 'f1', column: 'url', operator: '=', values: ['/pricing'] },
      { id: 'f2', column: 'browser', operator: '!=', values: ['Chrome'] },
    ];
    const encoded = Object.fromEntries(
      BAFilterSearchParams.encode({ ...BAFilterSearchParams.getDefaultFilters(), queryFilters }, TZ),
    );

    const result = decodeParams(encoded);

    expect(result.queryFilters.map((filter) => filter.id)).toEqual(['f1', 'f2']);
  });

  it.each(['America/New_York', 'Asia/Tokyo'])('keeps a custom range stable across URL syncs in %s', (tz) => {
    let params: Record<string, string> = { interval: 'custom', startDate: '2026-09-20', endDate: '2026-09-22' };

    for (let sync = 0; sync < 2; sync++) {
      const decoded = BAFilterSearchParams.decode(params, tz);
      const encoded = BAFilterSearchParams.encode(
        {
          ...BAFilterSearchParams.getDefaultFilters(),
          interval: decoded.interval,
          granularity: decoded.granularity,
          startDate: decoded.startDate,
          endDate: decoded.endDate,
        },
        tz,
      );
      params = Object.fromEntries(encoded);
    }

    expect(params.startDate).toBe('2026-09-20');
    expect(params.endDate).toBe('2026-09-22');
  });
});

describe('BAFilterSearchParams default interval', () => {
  it('opens a URL without a range exactly like ?interval=<default>', () => {
    const withDefault = BAFilterSearchParams.decode({}, TZ, '90d');
    const explicit = BAFilterSearchParams.decode({ interval: '90d' }, TZ);

    expect(withDefault.interval).toBe('90d');
    expect(withDefault.granularity).toBe(explicit.granularity);
    expect(withDefault.startDate).toEqual(explicit.startDate);
    expect(withDefault.endDate).toEqual(explicit.endDate);
  });

  it('lets a range in the URL win over the default', () => {
    expect(BAFilterSearchParams.decode({ interval: '7d' }, TZ, '90d').interval).toBe('7d');
  });

  it('falls back to the global default when none is given', () => {
    expect(decodeParams({}).interval).toBe(BAFilterSearchParams.getDefaultFilters().interval);
  });

  it('always encodes the range, also when it equals the global default', () => {
    const encoded = Object.fromEntries(BAFilterSearchParams.encode(BAFilterSearchParams.getDefaultFilters(), TZ));

    expect(encoded.interval).toBe(BAFilterSearchParams.getDefaultFilters().interval);
  });
});

describe('BAFilterSearchParams.resolveUrlUpdate', () => {
  const encoded = [
    ['interval', '7d'],
    ['granularity', 'day'],
  ];

  it('fills in an address without a range without adding a history entry', () => {
    expect(BAFilterSearchParams.resolveUrlUpdate('', encoded)).toEqual({
      search: 'interval=7d&granularity=day',
      addsHistoryEntry: false,
    });
  });

  it('writes a changed range as a new history entry', () => {
    expect(BAFilterSearchParams.resolveUrlUpdate('?interval=24h', encoded)).toEqual({
      search: 'interval=7d&granularity=day',
      addsHistoryEntry: true,
    });
  });

  it('keeps the params it does not own and drops filter params that are no longer set', () => {
    expect(BAFilterSearchParams.resolveUrlUpdate('?tab=errors&interval=24h&offset=-1', encoded)).toEqual({
      search: 'tab=errors&interval=7d&granularity=day',
      addsHistoryEntry: true,
    });
  });

  it('treats an empty range as no range', () => {
    expect(BAFilterSearchParams.resolveUrlUpdate('?interval=', encoded)).toEqual({
      search: 'interval=7d&granularity=day',
      addsHistoryEntry: false,
    });
  });

  it('has nothing to write when another param sits after the filter params', () => {
    expect(
      BAFilterSearchParams.resolveUrlUpdate('?interval=7d&granularity=day&path=%2Fpricing', encoded),
    ).toBeNull();
    expect(
      BAFilterSearchParams.resolveUrlUpdate('?granularity=day&sessionId=abc&interval=7d', encoded),
    ).toBeNull();
  });

  it('has nothing to write when the address already matches', () => {
    expect(BAFilterSearchParams.resolveUrlUpdate('?interval=7d&granularity=day', encoded)).toBeNull();
    expect(BAFilterSearchParams.resolveUrlUpdate('?tab=errors&interval=7d&granularity=day', encoded)).toBeNull();
  });
});

describe('resolveDefaultInterval', () => {
  it('opens share links on the global default whatever the viewer prefers', () => {
    expect(resolveDefaultInterval(true, '90d')).toBe(DEFAULT_INTERVAL);
  });

  it("opens member dashboards on the viewer's own default", () => {
    expect(resolveDefaultInterval(false, '90d')).toBe('90d');
  });

  it('falls back to the global default for a viewer without one', () => {
    expect(resolveDefaultInterval(false, null)).toBe(DEFAULT_INTERVAL);
    expect(resolveDefaultInterval(false, undefined)).toBe(DEFAULT_INTERVAL);
  });
});
