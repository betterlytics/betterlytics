import type Stripe from 'stripe';
import type { z } from 'zod';
import type * as Schemas from '@/services/payments/providers/stripe.provider';
import { isWithin, PAGE_SIZE, PERSON, REFS, T, type FakeServer } from './story';

/** The build fails when a field that the module reads is missing from Stripe's own types, or has another type. */
type Accepts<TSchema extends z.ZodType, TOfficial extends z.input<TSchema>> = [TSchema, TOfficial];
export type CheckedAgainstStripe = [
  Accepts<typeof Schemas.StripeChargeSchema, Stripe.Charge>,
  Accepts<typeof Schemas.StripeRefundSchema, Stripe.Refund & { charge: Stripe.Charge | null }>,
  Accepts<typeof Schemas.StripeDisputeSchema, Stripe.Dispute>,
  Accepts<typeof Schemas.StripeCheckoutSchema, Stripe.Checkout.Session>,
  Accepts<typeof Schemas.StripeInvoiceSchema, Stripe.Invoice>,
];

const unix = (time: string) => Date.parse(time) / 1000;
export const list = <T>(data: T[], has_more = false) => ({ object: 'list', data, has_more });

export const charge = (id: string, time: string, amount: number, currency: string, customer: string) =>
  ({
    id,
    object: 'charge',
    created: unix(time),
    status: 'succeeded',
    captured: true,
    amount,
    amount_captured: amount,
    currency,
    customer,
    metadata: {},
    payment_intent: `pi_${id}`,
    billing_details: { address: null, phone: null, tax_id: null, ...PERSON },
    receipt_email: PERSON.email,
  }) satisfies Partial<Stripe.Charge>;

export const checkout = (
  id: string,
  time: string,
  ref: string | null,
  customer: string,
  paid: { subscription: string } | { payment_intent: string },
) =>
  ({
    id,
    object: 'checkout.session',
    created: unix(time),
    status: 'complete',
    customer,
    metadata: ref ? { betterlytics_ref: ref } : {},
    // Sites keep their own ids here, which are none of our business
    client_reference_id: PERSON.email,
    subscription: 'subscription' in paid ? paid.subscription : null,
    payment_intent: 'payment_intent' in paid ? paid.payment_intent : null,
  }) satisfies Partial<Stripe.Checkout.Session>;

const withLineItems = (session: ReturnType<typeof checkout>) => ({
  ...session,
  line_items: list([{ description: 'Book', price: { product: { id: 'book', name: 'Book' } } }]),
});

type Line = { product: string; amount: number; description: string };
const PLAN: Line = { product: 'plan', amount: 2900, description: '1 × Plan (at €29.00 / week)' };

const invoicePayment = (
  intent: string,
  time: string,
  billing_reason: Stripe.Invoice.BillingReason,
  subscription: string,
  lines: Line[] = [PLAN],
) => ({
  id: `inpay_${intent}`,
  object: 'invoice_payment',
  created: unix(time),
  payment: { type: 'payment_intent', payment_intent: intent },
  invoice: {
    id: `in_${intent}`,
    billing_reason,
    customer_email: PERSON.email,
    lines: list(
      lines.map(({ product, ...line }) => ({
        ...line,
        pricing: { price_details: { price: 'price_1', product } },
      })),
    ),
    parent: {
      type: 'subscription_details',
      quote_details: null,
      subscription_details: { metadata: {}, subscription },
    },
  },
});

const charges = [
  charge('ch_ann1', T.annSubscribes, 2900, 'eur', 'cus_ann'),
  charge('ch_ben', T.benBuys, 4900, 'usd', 'cus_ben'),
  charge('ch_dan', T.danBuys, 3000, 'jpy', 'cus_dan'),
  {
    ...charge('ch_refused', T.annRenewalDue, 2900, 'eur', 'cus_ann'),
    status: 'failed',
    captured: false,
    amount_captured: 0,
  } satisfies Partial<Stripe.Charge>,
  charge('ch_ann2', T.annRenews, 2900, 'eur', 'cus_ann'),
  charge('ch_ann3', T.annUpgrades, 1500, 'eur', 'cus_ann'),
  charge('ch_cleo', T.cleoPays, 2900, 'eur', 'cus_cleo'),
];
const checkouts = [
  checkout('cs_ann', T.annSubscribes, REFS.ann, 'cus_ann', { subscription: 'sub_ann' }),
  checkout('cs_ben', T.benBuys, REFS.ben, 'cus_ben', { payment_intent: 'pi_ch_ben' }),
  checkout('cs_cleo', T.cleoStartsTrial, REFS.cleo, 'cus_cleo', { subscription: 'sub_cleo' }),
  checkout('cs_dan', T.danBuys, null, 'cus_dan', { payment_intent: 'pi_ch_dan' }),
];
const refunds = [
  {
    id: 're_ann',
    object: 'refund',
    created: unix(T.annRefund),
    status: 'succeeded',
    amount: 1000,
    currency: 'eur',
    charge: 'ch_ann2',
  } satisfies Partial<Stripe.Refund>,
];
const disputes = [
  {
    id: 'dp_ben',
    object: 'dispute',
    created: unix(T.benDisputes),
    status: 'needs_response',
    amount: 4900,
    currency: 'usd',
    charge: 'ch_ben',
  } satisfies Partial<Stripe.Dispute>,
];
const invoicePayments = [
  invoicePayment('pi_ch_ann1', T.annSubscribes, 'subscription_create', 'sub_ann'),
  // The invoice is as old as the first attempt to charge the card
  invoicePayment('pi_ch_ann2', T.annRenewalDue, 'subscription_cycle', 'sub_ann'),
  invoicePayment('pi_ch_ann3', T.annUpgrades, 'subscription_update', 'sub_ann', [
    { product: 'plan', amount: -1400, description: 'Unused time on Plan after 10 Dec 2026' },
    { product: 'pro', amount: 2900, description: 'Remaining time on Pro after 10 Dec 2026' },
  ]),
  invoicePayment('pi_ch_cleo', T.cleoPays, 'subscription_cycle', 'sub_cleo'),
];

const events = [
  ...charges.map((object) => ({ type: `charge.${object.status}`, object })),
  ...checkouts.map((object) => ({ type: 'checkout.session.completed', object })),
  ...refunds.flatMap((object) => ['refund.created', 'refund.updated'].map((type) => ({ type, object }))),
  ...disputes.flatMap((object) =>
    ['charge.dispute.created', 'charge.dispute.funds_withdrawn'].map((type) => ({ type, object })),
  ),
].map(({ type, object }, index) => ({
  id: `evt_${index}`,
  type,
  created: object.created,
  data: { object: { id: object.id } },
}));

function pageOf(rows: { id: string; created: number }[], query: URLSearchParams) {
  const asTime = (key: string) => (query.has(key) ? new Date(Number(query.get(key)) * 1000).toISOString() : null);
  const matching = rows
    .filter(({ created }) =>
      isWithin(new Date(created * 1000).toISOString(), asTime('created[gte]'), asTime('created[lt]')),
    )
    .sort((a, b) => b.created - a.created); // Newest first, like Stripe
  const start = matching.findIndex(({ id }) => id === query.get('starting_after')) + 1;
  return list(matching.slice(start, start + PAGE_SIZE), start + PAGE_SIZE < matching.length);
}

/** Answers with the whole charge instead of its id, when that is asked for. */
function withCharge(refund: (typeof refunds)[number]) {
  const ofCharge = refunds.filter(({ charge }) => charge === refund.charge).map(({ id }) => ({ id }));
  return { ...refund, charge: { ...charges.find(({ id }) => id === refund.charge), refunds: list(ofCharge) } };
}

export const stripeServer: FakeServer = (path, query) => {
  const expandsLineItems = query.get('expand[]') === 'data.line_items';
  const expandsCharge = /^(data\.)?charge\.refunds$/.test(query.get('expand[]') ?? '');
  const refundsAsAsked = expandsCharge ? refunds.map(withCharge) : refunds;

  switch (path) {
    case '/v1/events':
      return pageOf(
        events.filter(({ type }) => query.getAll('types[]').includes(type)),
        query,
      );
    case '/v1/charges':
      return pageOf(charges, query);
    case '/v1/refunds':
      return pageOf(refundsAsAsked, query);
    case '/v1/disputes':
      return pageOf(disputes, query);
    case '/v1/invoice_payments': {
      const intent = query.get('payment[payment_intent]');
      return intent
        ? list(invoicePayments.filter(({ payment }) => payment.payment_intent === intent))
        : pageOf(invoicePayments, query);
    }
    case '/v1/checkout/sessions': {
      const sessions = expandsLineItems ? checkouts.map(withLineItems) : checkouts;
      const subscription = query.get('subscription');
      const intent = query.get('payment_intent');
      if (!subscription && !intent) return pageOf(sessions, query);
      return list(
        sessions.filter((session) =>
          subscription ? session.subscription === subscription : session.payment_intent === intent,
        ),
      );
    }
    default:
      return [...charges, ...refundsAsAsked, ...disputes, ...checkouts].find(({ id }) => path.endsWith(`/${id}`));
  }
};
