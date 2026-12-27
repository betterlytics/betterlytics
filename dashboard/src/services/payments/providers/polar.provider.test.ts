import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PaymentChange } from '@/entities/payments/payments.entities';
import { polar } from './polar.provider';
import { fakeApi, readAll } from './testing/fakeApi';
import { order } from './testing/polar.fixture';

// What is special about Polar. That it tells the shared story is tested in provider-contract.test.ts.

const REF = 'bl_0b9f6c1e-4a51-4c0e-9d53-6f1f0a9e2b77';
const NOW = '2026-12-26T12:00:00Z';
const LATELY = { from: new Date('2026-12-26T11:45:00Z'), to: new Date(NOW) };

const page = (items: unknown[]) => ({ items, pagination: { max_page: 1 } });
const paid = order('ord_1', NOW, 2900, 'eur', 'c_1', 'purchase', null, null);
/** A refund or dispute of that order. */
const returned = { created_at: NOW, amount: 800, tax_amount: 200, currency: 'eur', order_id: 'ord_1' };

/** Reads what one event leads to. `answers` has the changed objects. */
const readChanged = (name: string, answers: Record<string, unknown>): Promise<PaymentChange[]> =>
  readAll(
    polar,
    fakeApi({
      '/v1/events/': page([{ name, timestamp: NOW, metadata: { order_id: 'ord_1', dispute_id: 'dis_1' } }]),
      ...answers,
    }),
    LATELY,
  );
const readOrder = (object: object) => readChanged('order.paid', { '/v1/orders/ord_1': object });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW) });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('polar', () => {
  it.each([
    ['eur', 2900, '29.00'],
    ['jpy', 3000, '3000'],
  ])('reads amounts in %s', async (currency, minor, amount) => {
    const changes = await readOrder({ ...paid, due_amount: minor, currency });
    expect(changes).toMatchObject([{ amount, currency: currency.toUpperCase() }]);
  });

  it('finds the reference of a payment link, and keeps ids that the site uses for itself out', async () => {
    expect(await readOrder({ ...paid, metadata: { reference_id: REF } })).toMatchObject([{ visitRef: REF }]);

    const changes = await readOrder(paid);
    expect(paid.metadata.reference_id).toBe('ann@example.com');
    expect(changes).toMatchObject([{ visitRef: null }]);
    expect(JSON.stringify(changes)).not.toContain('ann@example.com');
  });

  it('leaves out orders that are not paid', async () => {
    expect(await readOrder({ ...paid, paid: false })).toEqual([]);
  });

  it('stops reading refunds once they are older than the window', async () => {
    const refund = (id: string, created_at: string) => ({ ...returned, id, status: 'succeeded', created_at });
    const pages = [
      [refund('new', '2026-12-20T00:00:00Z'), refund('old', '2026-11-20T00:00:00Z')],
      [refund('older', '2026-11-10T00:00:00Z')],
    ];
    const api = fakeApi({}, page([]));
    const get = vi.spyOn(api, 'get').mockImplementation(async (operation, _path, schema, params) => {
      const items = operation === 'list_refunds' ? pages[Number(params?.page) - 1] : [];
      return schema.parse({ items, pagination: { max_page: pages.length } });
    });

    const changes = await readAll(polar, api, { from: new Date('2026-12-01T00:00:00Z'), to: new Date(NOW) });

    expect(changes).toMatchObject([{ entryId: 'new' }]);
    expect(get.mock.calls.filter(([operation]) => operation === 'list_refunds')).toHaveLength(1);
  });

  it.each([
    ['pending', []],
    ['succeeded', ['-10.00']],
    ['failed', ['0.00']], // it can still fail after it succeeded
    ['canceled', ['0.00']],
  ])('counts a refund that is %s as %j, tax included', async (status, amounts) => {
    const changes = await readChanged('order.refunded', {
      '/v1/refunds/': page([{ id: 'ref_1', status, ...returned }]),
    });
    expect(changes.map((change) => 'amount' in change && change.amount)).toEqual(amounts);
  });

  it.each([
    ['early_warning', ['0.00']],
    ['prevented', ['0.00']],
    ['needs_response', ['0.00']], // Polar takes the money once it is lost
    ['lost', ['-10.00']],
    ['won', ['0.00']],
  ])('counts a dispute that is %s as %j, tax included', async (status, amounts) => {
    const changes = await readChanged('balance.dispute', {
      '/v1/disputes/dis_1': { id: 'dis_1', status, ...returned },
    });
    expect(changes.map((change) => 'amount' in change && change.amount)).toEqual(amounts);
  });
});
