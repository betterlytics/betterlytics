import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PaymentChange } from '@/entities/payments/payments.entities';
import { stripe } from './stripe.provider';
import { charge, checkout, list } from './testing/stripe.fixture';
import { fakeApi, readAll } from './testing/fakeApi';

// What is special about Stripe. That it tells the shared story is tested in provider-contract.test.ts.

const REF = 'bl_0b9f6c1e-4a51-4c0e-9d53-6f1f0a9e2b77';
const NOW = '2026-12-26T12:00:00Z';
const LATELY = { from: new Date('2026-12-26T11:45:00Z'), to: new Date(NOW) };

type StripeObject = { id: string; [field: string]: unknown };

const paid = charge('ch_1', NOW, 2900, 'eur', 'cus_1');

/** Reads one changed object by its event. `lists` has what the lookups find. */
function readChanged(
  type: string,
  path: string,
  object: StripeObject,
  lists: Record<string, unknown> = {},
): Promise<PaymentChange[]> {
  return readAll(
    stripe,
    fakeApi({
      '/v1/events': list([{ id: 'evt_1', type, data: { object: { id: object.id } } }]),
      '/v1/invoice_payments': list([]),
      '/v1/checkout/sessions': list([]),
      [`${path}/${object.id}`]: object,
      ...lists,
    }),
    LATELY,
  );
}

const readCharge = (object: StripeObject, lists?: Record<string, unknown>) =>
  readChanged('charge.succeeded', '/v1/charges', object, lists);

const readRefund = (refund: { status: string; amount: number }, ofCharge: Record<string, unknown>) =>
  readChanged('refund.updated', '/v1/refunds', {
    id: 're_1',
    created: 1,
    currency: 'eur',
    charge: { ...paid, refunds: list([{ id: 're_1' }]), ...ofCharge },
    ...refund,
  });

const amountsOf = (changes: PaymentChange[]) => changes.map((change) => 'amount' in change && change.amount);

/** The invoice that the charge above settles. */
const invoiceOf = (billing_reason: string, metadata: Record<string, string> = {}, lines: unknown[] = []) => ({
  id: 'inpay_1',
  payment: { payment_intent: 'pi_ch_1' },
  invoice: {
    billing_reason,
    lines: list(lines),
    parent: { subscription_details: { subscription: 'sub_1', metadata } },
  },
});

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW) });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('stripe', () => {
  it.each([
    ['eur', 2900, '29.00'],
    ['jpy', 3000, '3000'],
    ['kwd', 12500, '12.500'],
    ['isk', 500000, '5000.00'], // has no decimals, but Stripe sends two
  ])('reads amounts in %s', async (currency, minor, amount) => {
    const [change] = await readCharge(charge('ch_1', NOW, minor, currency, 'cus_1'));
    expect(change).toMatchObject({ amount, currency: currency.toUpperCase() });
  });

  it('counts what was captured, and nothing while a payment is only authorised', async () => {
    expect(await readCharge({ ...paid, captured: false, amount_captured: 0 })).toEqual([]);
    expect(await readCharge({ ...paid, amount_captured: 1000 })).toMatchObject([{ amount: '10.00' }]);
  });

  describe('finds the reference', () => {
    const session = checkout('cs_1', NOW, null, 'cus_1', { payment_intent: 'pi_ch_1' });

    it.each<[string, StripeObject, Record<string, unknown>]>([
      ['of a payment link', paid, { '/v1/checkout/sessions': list([{ ...session, client_reference_id: REF }]) }],
      ["in the metadata of a site's own payment form", { ...paid, metadata: { betterlytics_ref: REF } }, {}],
      [
        'in the metadata of a subscription that was made without a checkout',
        paid,
        { '/v1/invoice_payments': list([invoiceOf('subscription_create', { betterlytics_ref: REF })]) },
      ],
    ])('%s', async (_where, object, lists) => {
      expect(await readCharge(object, lists)).toMatchObject([{ visitRef: REF }]);
    });

    it.each(['subscription_cycle', 'subscription_update'])(
      'of a subscription without a checkout whose start was free, on %s',
      async (reason) => {
        const invoices = list([invoiceOf(reason, { betterlytics_ref: REF })]);
        expect(await readCharge(paid, { '/v1/invoice_payments': invoices })).toMatchObject([
          { type: 'checkout', visitRef: REF, subscriptionId: 'sub_1', customerId: null },
          { type: 'payment', visitRef: null, subscriptionId: 'sub_1', customerId: 'cus_1' },
        ]);
      },
    );

    it("but not an id that the site uses for itself, which isn't passed on either", async () => {
      const changes = await readCharge(paid, { '/v1/checkout/sessions': list([session]) });
      expect(session.client_reference_id).toBe('ann@example.com');
      expect(changes).toMatchObject([{ visitRef: null }]);
      expect(JSON.stringify(changes)).not.toContain('ann@example.com');
    });
  });

  it('names a product of an invoice after what the checkout calls it', async () => {
    const line = (product: string, amount: number, description: string) => ({
      amount,
      description,
      pricing: { price_details: { product } },
    });
    const invoice = {
      billing_reason: 'manual',
      lines: list([line('book', 2900, 'Book for Ann'), line('plan', 0, '2 × Plan (at €0.00 / month)')]),
      parent: null,
    };
    const session = {
      ...checkout('cs_1', NOW, null, 'cus_1', { payment_intent: 'pi_ch_1' }),
      line_items: list([{ description: 'Book', price: { product: 'book' } }]),
    };
    const changes = await readCharge(paid, {
      '/v1/invoice_payments': list([{ id: 'inpay_1', payment: { payment_intent: 'pi_ch_1' }, invoice }]),
      '/v1/checkout/sessions': list([session]),
    });
    expect(changes).toMatchObject([
      {
        products: [
          { id: 'book', name: 'Book' },
          { id: 'plan', name: 'Plan' },
        ],
      },
    ]);
  });

  it('looks further back for checkouts that stayed open and for invoices that were paid late', async () => {
    const from = new Date('2026-12-01T00:00:00Z');
    const api = fakeApi({}, list([]));
    const get = vi.spyOn(api, 'get');
    await readAll(stripe, api, { from, to: new Date(NOW) });

    const daysEarlier = Object.fromEntries(
      get.mock.calls.map(([operation, , , params]) => {
        const start = Number(params?.['created[gte]']);
        return [operation, (from.getTime() / 1000 - start) / (24 * 60 * 60)];
      }),
    );
    expect(daysEarlier).toEqual({
      list_invoice_payments: 100,
      list_checkouts: 14,
      list_charges: 0,
      list_refunds: 0,
      list_disputes: 0,
      list_events: 0,
    });
  });

  it.each([
    ['pending', []],
    ['succeeded', ['-10.00']],
    ['failed', ['0.00']], // it can still fail after it succeeded
    ['canceled', ['0.00']],
  ])('counts a refund that is %s as %j', async (status, amounts) => {
    expect(amountsOf(await readRefund({ status, amount: 1000 }, {}))).toEqual(amounts);
  });

  it('reads the refunds of a charge for accounts whose API version has no event for the refund itself', async () => {
    const event = (type: string, id: string) => ({ id: `evt_${type}`, type, data: { object: { id } } });
    const refund = { id: 're_1', created: 1, status: 'succeeded', amount: 1000, currency: 'eur' };
    const changes = await readAll(
      stripe,
      fakeApi({
        '/v1/events': list([event('charge.refunded', 'ch_1'), event('charge.succeeded', 'ch_1')]),
        '/v1/invoice_payments': list([]),
        '/v1/checkout/sessions': list([]),
        '/v1/charges/ch_1': paid,
        '/v1/refunds': list([{ ...refund, charge: { ...paid, refunds: list([{ id: 're_1' }]) } }]),
      }),
      LATELY,
    );
    expect(amountsOf(changes)).toEqual(['-10.00', '29.00']);
  });

  // Before API version 2025-03-31, Stripe made a refund for money that was reserved and never taken
  it.each([
    ['of a payment that was never captured', { captured: false, amount_captured: 0 }, 10000, ['re_1'], []],
    ['of the rest of one that was captured in part', { amount_captured: 6000 }, 4000, ['re_1'], []],
    ['of the same amount after that', { amount_captured: 6000 }, 4000, ['re_1', 're_release'], ['-40.00']],
    ['of another amount', { amount_captured: 6000 }, 6000, ['re_1'], ['-60.00']],
  ])(
    'counts a refund %s as money that went back only if it had come in',
    async (_, captured, amount, ids, amounts) => {
      const refunds = list(ids.map((id) => ({ id })));
      const changes = await readRefund({ status: 'succeeded', amount }, { amount: 10000, ...captured, refunds });
      expect(amountsOf(changes)).toEqual(amounts);
    },
  );

  it.each([
    ['warning_needs_response', ['0.00']], // a question from the bank, before any money moves
    ['prevented', ['0.00']],
    ['needs_response', ['-29.00']],
    ['lost', ['-29.00']],
    ['won', ['0.00']],
  ])('counts a dispute that is %s as %j', async (status, amounts) => {
    const dispute = { id: 'dp_1', created: 1, status, amount: 2900, currency: 'eur', charge: 'ch_1' };
    expect(amountsOf(await readChanged('charge.dispute.closed', '/v1/disputes', dispute))).toEqual(amounts);
  });
});
