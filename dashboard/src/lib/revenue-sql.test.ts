import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import type { RevenueScope } from '@/entities/analytics/revenue.entities';
import type { PaymentScope } from '@/entities/payments/paymentConnection.entities';
import { BASessionQuery } from './ba-session-query';
import { revenueRowsSql, splitRevenueFilters } from './revenue-sql';
import { safeSql } from './safe-sql';

const connection = (id: string, productIds: string[] = []): PaymentScope => ({
  id,
  productIds,
  mode: 'live',
  status: 'ok',
  importedUntil: new Date(),
  updatedAt: new Date(),
});
const scope = (connections: PaymentScope[]): RevenueScope => ({
  siteId: 'site-1',
  connections,
  currency: 'EUR',
  isTest: false,
});
const RANGE = { from: '2026-12-01 00:00:00', to: '2026-12-31 23:59:59' };

describe('revenueRowsSql', () => {
  it('reads only the connections of the scope, and only the products that were picked', () => {
    const { taggedSql, taggedParams } = revenueRowsSql(scope([connection('a'), connection('b', ['book'])]), RANGE);

    expect(taggedSql).toContain(
      '(connection_id = {connection_0:String} OR (connection_id = {connection_1:String} AND hasAny(product_ids, {products_1:Array(String)})))',
    );
    expect(taggedParams).toMatchObject({
      siteId: 'site-1',
      connection_0: 'a',
      connection_1: 'b',
      products_1: ['book'],
    });
  });

  it('reads nothing without a connection', () => {
    expect(revenueRowsSql(scope([]), RANGE).taggedSql).toContain('AND (0)');
  });

  it('keeps the range of the payments apart from that of the visits, which began earlier', () => {
    const visits = BASessionQuery.getSessionTableSubQuery(
      ['session_id'],
      [{ id: 'f', column: 'device_type', operator: '=', values: ['mobile'] }],
      'site-1',
      '2026-03-01 00:00:00',
      RANGE.to,
    );
    const { taggedSql, taggedParams } = revenueRowsSql(scope([connection('a')]), { ...RANGE, visits });

    expect(taggedParams).toMatchObject({
      paidFrom: RANGE.from,
      paidTo: RANGE.to,
      visit_startDate: '2026-03-01 00:00:00',
      visit_endDate: RANGE.to,
    });
    // Every parameter in the text has a value, and the other way round
    const used = new Set([...taggedSql.matchAll(/\{(\w+):/g)].map(([, name]) => name));
    expect(new Set(Object.keys(taggedParams))).toEqual(used);
  });

  it('leaves out payments without a visit as soon as there is a filter', () => {
    const { taggedSql } = revenueRowsSql(scope([connection('a')]), { ...RANGE, filters: [safeSql`os != 'iOS'`] });
    expect(taggedSql).toContain("matched_by != 'none' AND os != 'iOS'");
    expect(revenueRowsSql(scope([connection('a')]), RANGE).taggedSql).not.toContain('matched_by');
  });

  it('converts at the last rate before the day of the payment, since the rate of the day itself comes later', () => {
    expect(revenueRowsSql(scope([connection('a')]), RANGE).taggedSql).toContain('rate.date < toDate(p.timestamp)');
  });

  it('never reads a sample', () => {
    expect(revenueRowsSql(scope([connection('a')]), RANGE).taggedSql).not.toMatch(/SAMPLE|_sample_factor/);
  });
});

describe('splitRevenueFilters', () => {
  it('only needs the visit for what payments did not copy from it', () => {
    const columns = [
      'device_type',
      'referrer_source',
      'utm_campaign',
      'entry_page',
      'url',
      'os_version',
      'gp.plan',
    ];
    const { own, ofVisit } = splitRevenueFilters(columns.map((column) => ({ column })));

    expect(own.map(({ column }) => column)).toEqual([
      'device_type',
      'referrer_source',
      'utm_campaign',
      'entry_page',
    ]);
    expect(ofVisit.map(({ column }) => column)).toEqual(['url', 'os_version', 'gp.plan']);
  });
});
