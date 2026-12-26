import { describe, expect, it } from 'vitest';
import type { PaymentChange, PaymentReceived } from '@/entities/payments/payments.entities';
import { NO_VISIT, type PaymentRow, type PaymentSourceRow } from '@/entities/payments/paymentRows.entities';
import { matchPayments, sourceKey, type KnownPayments, type MatchedPayments } from './matching';
import { createConnection } from './providers/testing/memoryStore';
import type { VisitCredit } from './visitCredit';

const connection = createConnection({ createdAt: new Date('2026-12-01T00:00:00Z') });
const NOW = new Date('2026-12-26T12:00:00Z');
const REF = 'bl_0b9f6c1e-4a51-4c0e-9d53-6f1f0a9e2b77';
const OTHER_REF = 'bl_1b9f6c1e-4a51-4c0e-9d53-6f1f0a9e2b77';

const day = (n: number) => new Date(Date.UTC(2026, 11, n, 10));

const payment = (entryId: string, at: Date, links: Partial<PaymentReceived> = {}): PaymentReceived => ({
  type: 'payment',
  entryId,
  at,
  amount: '29.00',
  currency: 'EUR',
  billing: 'one_time',
  visitRef: null,
  customerId: 'ann',
  subscriptionId: null,
  products: [],
  ...links,
});
const checkout = (at: Date, links: Partial<PaymentReceived>): PaymentChange => ({
  type: 'checkout',
  at,
  visitRef: links.visitRef ?? null,
  customerId: links.customerId ?? null,
  subscriptionId: links.subscriptionId ?? null,
});
const refund = (entryId: string, at: Date, paymentId: string): PaymentChange => ({
  type: 'refund',
  entryId,
  at,
  amount: '-10.00',
  currency: 'EUR',
  paymentId,
});

const creditTo = (session_id: string, began = '2026-12-02 09:00:00'): VisitCredit => ({
  matchedBy: 'paying_visit',
  visit: { ...NO_VISIT, session_id, session_created_at: began },
});

const NOTHING: KnownPayments = {
  visits: new Map(),
  sources: new Map(),
  payments: new Map(),
};

/** What the next batch finds in the tables after this one was saved. */
function after(result: MatchedPayments, known: Partial<KnownPayments> = {}): KnownPayments {
  const byId = (rows: PaymentRow[]) => new Map(rows.map((row) => [row.entry_id, row]));
  const bySource = (rows: PaymentSourceRow[]) =>
    new Map(rows.map((row) => [sourceKey(row.id_type, row.provider_id), row]));

  return {
    visits: new Map(),
    sources: bySource(result.sources),
    payments: byId(result.payments),
    ...known,
  };
}

const match = (changes: PaymentChange[], known: Partial<KnownPayments> = {}) =>
  matchPayments(changes, { ...NOTHING, ...known }, connection, NOW);

const summary = ({ payments }: MatchedPayments) =>
  payments.map((row) => [row.entry_id, row.matched_by, row.unmatched_reason || row.session_id]);

describe('matchPayments', () => {
  it('credits a repeat purchase without a reference to the visit behind the customer', () => {
    const first = match([payment('p1', day(2), { visitRef: REF })], { visits: new Map([[REF, creditTo('1')]]) });
    const second = match([payment('p2', day(9))], after(first));

    expect(summary(second)).toEqual([['p2', 'customer', '1']]);
  });

  it('gives a customer the visit of the latest matched checkout, whatever order they are read in', () => {
    const visits = new Map([
      [REF, creditTo('1')],
      [OTHER_REF, creditTo('2')],
    ]);
    const older = payment('p1', day(2), { visitRef: REF });
    const newer = payment('p2', day(9), { visitRef: OTHER_REF });
    const unmatched = checkout(day(12), { customerId: 'ann' });
    const next = payment('p3', day(15));

    const forward = match([older, newer, unmatched], { visits });
    expect(summary(match([next], after(forward)))).toEqual([['p3', 'customer', '2']]);

    const again = match([older], after(forward, { visits }));
    expect(again.sources.filter((source) => source.id_type === 'customer')).toEqual([]);

    // A checkout that was opened first can be the last to complete. Its row has to win over the one without a visit
    const [source] = match([older], after(match([unmatched]), { visits })).sources;
    expect(source).toMatchObject({ session_id: '1', version: day(12).getTime() });
  });

  describe('renewals', () => {
    const visits = new Map([
      [REF, creditTo('1')],
      [OTHER_REF, creditTo('2', '2026-12-09 09:00:00')],
    ]);
    const ofSubscription = (entryId: string, at: Date, links: Partial<PaymentReceived> = {}) =>
      payment(entryId, at, { billing: 'renewal', subscriptionId: 'sub_1', ...links });
    const start = (links: Partial<PaymentReceived> = {}) =>
      ofSubscription('start', day(5), { billing: 'subscription_start', ...links });
    const laterPurchase = payment('later', day(9), { visitRef: OTHER_REF });

    it.each<[string, PaymentChange[], string[]]>([
      ['has a visit', [start({ visitRef: REF })], ['subscription', '1']],
      ['had no reference', [start()], ['none', 'no_reference']],
      ['was before the import began', [ofSubscription('old', day(5))], ['none', 'before_setup']],
      [
        'was paid with the card of an earlier purchase',
        [payment('p1', day(2), { visitRef: REF }), start()],
        ['subscription', '1'],
      ],
      [
        'was free, after a checkout that only saved the card',
        [checkout(day(2), { visitRef: REF, customerId: 'ann' }), ofSubscription('first', day(5))],
        ['subscription', '1'],
      ],
    ])('stay with the start of their subscription when it %s', (_when, begin, credit) => {
      const known = after(match([...begin, laterPurchase], { visits }), { visits });
      expect(summary(match([ofSubscription('renewal', day(15))], known))).toEqual([['renewal', ...credit]]);
    });

    it('make their customer known by the visit behind the subscription', () => {
      // A site's own form can start a free trial without a checkout. Then nothing has named the customer before
      const trial = checkout(day(2), { visitRef: REF, subscriptionId: 'sub_1' });
      const known = after(match([trial, ofSubscription('first', day(5))], { visits }));
      expect(summary(match([payment('purchase', day(9))], known))).toEqual([['purchase', 'customer', '1']]);
    });
  });

  it('changes nothing when payments are read again, after their customer came back', () => {
    const changes = [
      payment('before', day(1)),
      payment('first', day(2), { visitRef: REF }),
      payment('between', day(5)),
      payment('back', day(9), { visitRef: OTHER_REF }),
    ];
    const visits = new Map([
      [REF, creditTo('1')],
      [OTHER_REF, creditTo('2', '2026-12-09 09:00:00')],
    ]);
    const credits = [
      ['before', 'none', 'no_reference'],
      ['first', 'paying_visit', '1'],
      ['between', 'customer', '1'],
      ['back', 'paying_visit', '2'],
    ];

    const result = match(changes, { visits });
    expect(summary(result)).toEqual(credits);
    expect(summary(match(changes, after(result, { visits })))).toEqual(credits);
  });

  it('says why a payment has no visit', () => {
    const result = match([
      payment('before', new Date('2026-11-20T10:00:00Z'), { customerId: null }),
      payment('no-ref', day(2), { customerId: null }),
      payment('bad-ref', day(3), { customerId: null, visitRef: REF }),
      payment('old-subscription', day(4), { billing: 'renewal', customerId: 'ben', subscriptionId: 'sub_old' }),
    ]);

    expect(summary(result)).toEqual([
      ['before', 'none', 'before_setup'],
      ['no-ref', 'none', 'no_reference'],
      ['bad-ref', 'none', 'unknown_reference'],
      ['old-subscription', 'none', 'before_setup'],
    ]);
  });

  it.each<[string, PaymentChange]>([
    ['free trial', checkout(day(2), { customerId: 'ann', subscriptionId: 'sub' })],
    ['first payment', payment('p1', day(2), { billing: 'subscription_start', subscriptionId: 'sub' })],
  ])('gives renewals the reason of the %s that started them', (_start, change) => {
    const renewal = payment('p2', day(9), { billing: 'renewal', subscriptionId: 'sub' });
    expect(summary(match([renewal], after(match([change]))))).toEqual([['p2', 'none', 'no_reference']]);
  });

  it('matches a payment, its renewals and its refunds once a late reference arrives', () => {
    const changes = [
      payment('p1', day(2), { billing: 'subscription_start', visitRef: REF, subscriptionId: 'sub' }),
      payment('p2', day(9), { billing: 'renewal', subscriptionId: 'sub' }),
      refund('r1', day(10), 'p2'),
    ];
    const early = match([
      checkout(day(2), { visitRef: REF, customerId: 'ann', subscriptionId: 'sub' }),
      ...changes,
    ]);
    expect(summary(early)).toEqual([
      ['p1', 'none', 'unknown_reference'],
      ['p2', 'none', 'unknown_reference'],
      ['r1', 'none', 'unknown_reference'],
    ]);

    const late = match(changes, after(early, { visits: new Map([[REF, creditTo('1')]]) }));
    expect(summary(late)).toEqual([
      ['p1', 'paying_visit', '1'],
      ['p2', 'subscription', '1'],
      ['r1', 'original_payment', '1'],
    ]);
  });

  it('takes money back from the payment that brought it in', () => {
    const paid = match([payment('p1', day(2), { visitRef: REF, products: [{ id: 'book', name: 'Book' }] })], {
      visits: new Map([[REF, creditTo('1')]]),
    });
    const [row] = match([refund('r1', day(9), 'p1')], after(paid)).payments;
    expect(row).toMatchObject({ session_id: '1', product_ids: ['book'], customer_id: 'ann', is_first: true });

    const atOnce = match([refund('r1', day(2), 'p1'), payment('p1', day(2))]).payments;
    expect(atOnce.find((r) => r.entry_id === 'r1')).toMatchObject({ customer_id: 'ann' });

    const [orphan] = match([refund('r2', day(9), 'older-than-the-import')]).payments;
    expect(orphan).toMatchObject({ matched_by: 'none', unmatched_reason: 'before_setup', amount: '-10.00' });
  });

  describe('first payments', () => {
    const firsts = ({ payments }: MatchedPayments) =>
      payments.filter((row) => row.is_first).map((row) => row.entry_id);

    it('counts a customer once, also when the first payment is read again', () => {
      const result = match([payment('p1', day(2)), payment('p2', day(3))]);
      expect(firsts(result)).toEqual(['p1']);

      const again = match([payment('p1', day(2)), payment('p3', day(4))], after(result));
      expect(firsts(again)).toEqual(['p1']);
    });

    it('counts the payment after a free trial, although it is labelled as a renewal', () => {
      const result = match([
        checkout(day(2), { customerId: 'ann', subscriptionId: 'sub' }),
        payment('p1', day(9), { billing: 'renewal', subscriptionId: 'sub' }),
      ]);
      expect(firsts(result)).toEqual(['p1']);
    });

    it('leaves out customers who were already paying before the import began', () => {
      const renewal = { billing: 'renewal', subscriptionId: 'sub' } as const;
      const result = match([payment('p1', day(2), renewal), payment('p2', day(9), renewal)]);
      expect(firsts(result)).toEqual([]);

      expect(firsts(match([payment('p3', day(10))], after(result)))).toEqual([]);
    });

    it('still counts the first payment when saving stopped before the payments were saved', () => {
      const changes = [payment('p1', day(2)), payment('p2', day(3))];
      expect(firsts(match(changes, after(match(changes), { payments: new Map() })))).toEqual(['p1']);
    });

    it('counts every purchase of a guest', () => {
      const guest = { customerId: null };
      expect(firsts(match([payment('p1', day(2), guest), payment('p2', day(3), guest)]))).toEqual(['p1', 'p2']);
    });
  });

  it('keeps note of when a source was last used, for data retention', () => {
    const renewal = { billing: 'renewal', subscriptionId: 'sub' } as const;
    const started = match(
      [payment('p1', day(2), { billing: 'subscription_start', visitRef: REF, subscriptionId: 'sub' })],
      { visits: new Map([[REF, creditTo('1')]]) },
    );
    const renewed = match([payment('p2', day(9), renewal)], after(started));

    const used = { used_at: '2026-12-09 10:00:00', session_id: '1', version: day(2).getTime() };
    expect(renewed.sources).toEqual([
      expect.objectContaining({ ...used, id_type: 'subscription', first_payment_id: '' }),
      expect.objectContaining({ ...used, id_type: 'customer', first_payment_id: 'p1' }),
    ]);
    expect(match([payment('p1b', day(5), renewal)], after(renewed)).sources).toEqual([]);
  });
});
