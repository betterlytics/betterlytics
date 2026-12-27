import { z } from 'zod';
import { parseVisitRef, type BillingType, type PaymentChange } from '@/entities/payments/payments.entities';
import {
  checkPermissions,
  definePaymentProvider,
  fromMinorUnits,
  negative,
  planReading,
  type ProviderApi,
  type ReadWindow,
} from '@/services/payments/provider';

/** Pinned, so an account's own default version never changes what comes back. */
const API_VERSION = '2026-04-22.dahlia';
const DAY_MS = 24 * 60 * 60 * 1000;
/** Stripe keeps events for 30 days. */
const EVENT_DAYS = 29;
/** An invoice can be this much older than its charge: cards are retried for two months, and some terms are 90 days. */
const INVOICE_DAYS = 100;
/** A voucher or a bank transfer can be paid this long after its checkout. */
const CHECKOUT_DAYS = 14;

const EVENT_TYPES = [
  'checkout.session.completed',
  'charge.succeeded',
  'charge.captured',
  'refund.created',
  'refund.updated',
  'refund.failed',
  // Accounts on an API version from before 2024-10-28 may only get these two for a refund
  'charge.refunded',
  'charge.refund.updated',
  'charge.dispute.created',
  'charge.dispute.updated',
  'charge.dispute.closed',
  'charge.dispute.funds_withdrawn',
  'charge.dispute.funds_reinstated',
] as const;

const REQUIRED_READS = [
  { permission: 'rak_charge_read', path: '/v1/charges' },
  { permission: 'rak_charge_read', path: '/v1/refunds' },
  { permission: 'rak_checkout_session_read', path: '/v1/checkout/sessions' },
  { permission: 'rak_invoice_read', path: '/v1/invoice_payments' },
  { permission: 'rak_dispute_read', path: '/v1/disputes' },
  { permission: 'rak_event_read', path: '/v1/events' },
] as const;
const PERMISSIONS = {
  rak_charge_read: 'Charges and Refunds',
  rak_checkout_session_read: 'Checkout Sessions',
  rak_invoice_read: 'Invoices',
  rak_dispute_read: 'Disputes',
  rak_event_read: 'Events',
} satisfies Record<(typeof REQUIRED_READS)[number]['permission'], string>;

// Stripe's own list, which differs from ISO's: https://docs.stripe.com/currencies#minor-units
const NO_DECIMALS = new Set('BIF CLP DJF GNF JPY KMF KRW MGA PYG RWF VND VUV XAF XOF XPF'.split(' '));
const THREE_DECIMALS = new Set('BHD JOD KWD OMR TND'.split(' '));

function toMoney(minor: number, currency: string) {
  const code = currency.toUpperCase();
  const decimals = NO_DECIMALS.has(code) ? 0 : THREE_DECIMALS.has(code) ? 3 : 2;
  return { amount: fromMinorUnits(minor, decimals), currency: code };
}

/** Stripe sends an id or the whole object, depending on what was asked for. */
const IdSchema = z
  .union([z.string(), z.object({ id: z.string() })])
  .transform((value) => (typeof value === 'string' ? value : value.id));
const MetadataSchema = z.record(z.string(), z.string());
const listOf = <T extends z.ZodType>(item: T) => z.object({ data: z.array(item), has_more: z.boolean() });

export const StripeEventSchema = z.object({
  id: z.string(),
  type: z.string(),
  data: z.object({ object: z.object({ id: z.string() }) }),
});
export const StripeChargeSchema = z.object({
  id: z.string(),
  created: z.number(),
  status: z.string(),
  captured: z.boolean(),
  amount_captured: z.number(),
  currency: z.string(),
  customer: IdSchema.nullable(),
  payment_intent: IdSchema.nullable(),
  metadata: MetadataSchema,
});
export const StripeRefundSchema = z.object({
  id: z.string(),
  created: z.number(),
  status: z.string().nullable(),
  amount: z.number(),
  currency: z.string(),
  // The whole charge, to tell a refund from money that was only released
  charge: z
    .object({
      id: z.string(),
      captured: z.boolean(),
      amount: z.number(),
      amount_captured: z.number(),
      refunds: z.object({ data: z.array(z.object({ id: z.string() })) }).nullish(),
    })
    .nullable(),
});
export const StripeDisputeSchema = z.object({
  id: z.string(),
  created: z.number(),
  status: z.string(),
  amount: z.number(),
  currency: z.string(),
  charge: IdSchema,
});
export const StripeLineItemSchema = z.object({
  description: z.string().nullable(),
  price: z.object({ product: IdSchema }).nullable(),
});
export const StripeCheckoutSchema = z.object({
  id: z.string(),
  created: z.number(),
  status: z.string().nullable(),
  metadata: MetadataSchema.nullable(),
  client_reference_id: z.string().nullable(),
  customer: IdSchema.nullable(),
  subscription: IdSchema.nullable(),
  payment_intent: IdSchema.nullable(),
  line_items: listOf(StripeLineItemSchema).optional(),
});
export const StripeInvoiceSchema = z.object({
  billing_reason: z.string().nullable(),
  lines: listOf(
    z.object({
      amount: z.number(),
      description: z.string().nullable(),
      pricing: z.object({ price_details: z.object({ product: z.string() }).optional() }).nullable(),
    }),
  ),
  parent: z
    .object({
      subscription_details: z.object({ subscription: IdSchema, metadata: MetadataSchema.nullable() }).nullable(),
    })
    .nullable(),
});
const DeletedInvoiceSchema = z.object({ deleted: z.literal(true) }).transform(() => null);
export const StripeInvoicePaymentSchema = z.object({
  id: z.string(),
  invoice: z.union([StripeInvoiceSchema, DeletedInvoiceSchema]),
  payment: z.object({ payment_intent: IdSchema.optional() }),
});

type Charge = z.infer<typeof StripeChargeSchema>;
type Refund = z.infer<typeof StripeRefundSchema>;
type Dispute = z.infer<typeof StripeDisputeSchema>;
type Checkout = z.infer<typeof StripeCheckoutSchema>;
type Invoice = z.infer<typeof StripeInvoiceSchema>;

/** A charge names neither its invoice nor its checkout, so both are looked up by the ids it does have. */
type Lookup = {
  invoiceFor: (paymentIntent: string) => Promise<Invoice | null>;
  checkoutFor: (by: { payment_intent: string } | { subscription: string }) => Promise<Checkout | null>;
};

const toDate = (seconds: number) => new Date(seconds * 1000);
const toSeconds = (date: Date) => String(Math.floor(date.getTime() / 1000));

/** Payment links can't take metadata, so there the reference travels as client_reference_id. */
const refOfCheckout = (checkout: Checkout) =>
  parseVisitRef(checkout.metadata?.betterlytics_ref) ?? parseVisitRef(checkout.client_reference_id);

async function* listAll<T extends { id: string }>(
  api: ProviderApi,
  operation: string,
  path: string,
  item: z.ZodType<T>,
  { from, to }: ReadWindow,
  params: Record<string, string | readonly string[]> = {},
): AsyncGenerator<T> {
  let after: string | undefined;
  for (;;) {
    const page = await api.get(operation, path, listOf(item), {
      ...params,
      'created[gte]': toSeconds(from),
      'created[lt]': toSeconds(to),
      limit: '100',
      ...(after && { starting_after: after }),
    });
    yield* page.data;
    after = page.data.at(-1)?.id;
    if (!page.has_more || !after) return;
  }
}

const BILLING: Record<string, BillingType> = {
  subscription_create: 'subscription_start',
  subscription_cycle: 'renewal',
  subscription_threshold: 'renewal',
  subscription_update: 'plan_change',
};

/** "1 × Pro (at $29.00 / month)" is about Pro. Other invoice lines are sentences, such as "Remaining time on …". */
const productNameIn = (description: string | null) => /^\d+ × (.+) \(at .+\)$/.exec(description ?? '')?.[1] ?? '';

function productsOf(invoice: Invoice | null, checkout: Checkout | null): { id: string; name: string }[] {
  const bought = (checkout?.line_items?.data ?? []).map((item) => ({
    id: item.price?.product,
    name: item.description ?? '',
  }));
  const invoiced = invoice?.lines.data
    .filter((line) => line.amount >= 0) // the rest is credit for the old plan
    .map((line) => ({ id: line.pricing?.price_details?.product, name: productNameIn(line.description) }));

  const names = new Map(bought.map(({ id, name }) => [id, name]));
  const byId = new Map<string, string>();
  for (const { id, name } of invoiced ?? bought) {
    if (id && !byId.get(id)) byId.set(id, name || (names.get(id) ?? ''));
  }
  return [...byId].map(([id, name]) => ({ id, name }));
}

/** Checkout, payment intent, charge and invoice all report the same money. Only the charge counts. */
async function* paymentFrom(charge: Charge, lookup: Lookup): AsyncGenerator<PaymentChange> {
  if (charge.status !== 'succeeded' || !charge.captured || charge.amount_captured === 0) return;

  const intent = charge.payment_intent;
  const invoice = intent ? await lookup.invoiceFor(intent) : null;
  const subscription = invoice?.parent?.subscription_details ?? null;
  const billing = (subscription && BILLING[invoice?.billing_reason ?? '']) || 'one_time';

  const at = toDate(charge.created);
  // Set by sites that make subscriptions without a checkout. Every invoice of the subscription repeats it
  const startRef = parseVisitRef(subscription?.metadata?.betterlytics_ref);

  // Renewals and upgrades are charged without a checkout, so any reference found there belongs to an older payment
  let checkout: Checkout | null = null;
  let visitRef: string | null = null;
  if (billing === 'one_time' && intent) {
    checkout = await lookup.checkoutFor({ payment_intent: intent });
  } else if (billing === 'subscription_start' && subscription) {
    checkout = await lookup.checkoutFor({ subscription: subscription.subscription });
    visitRef = startRef;
  } else if (subscription && startRef) {
    // The start itself was never charged when it was a free trial or a free plan. This may be the first to tell of it
    yield {
      type: 'checkout',
      at,
      visitRef: startRef,
      customerId: null,
      subscriptionId: subscription.subscription,
    };
  }
  if (billing === 'one_time' || billing === 'subscription_start') {
    // The last one covers sites with their own payment form: a charge gets its payment intent's metadata
    visitRef =
      (checkout && refOfCheckout(checkout)) ?? visitRef ?? parseVisitRef(charge.metadata.betterlytics_ref);
  }

  yield {
    type: 'payment',
    entryId: charge.id,
    at,
    ...toMoney(charge.amount_captured, charge.currency),
    billing,
    visitRef,
    customerId: charge.customer,
    subscriptionId: subscription?.subscription ?? null,
    products: productsOf(invoice, checkout),
  };
}

function* checkoutFrom(checkout: Checkout): Generator<PaymentChange> {
  if (checkout.status !== 'complete') return;
  yield {
    type: 'checkout',
    at: toDate(checkout.created),
    visitRef: refOfCheckout(checkout),
    customerId: checkout.customer,
    subscriptionId: checkout.subscription,
  };
}

function returned(
  type: 'refund' | 'dispute',
  { id, created, amount, currency }: Refund | Dispute,
  paymentId: string,
  counts: boolean,
): PaymentChange {
  const money = toMoney(counts ? amount : 0, currency);
  return { type, entryId: id, at: toDate(created), ...money, amount: negative(money.amount), paymentId };
}

/**
 * Money that was reserved on a card and never taken. Before API version 2025-03-31, Stripe made a refund for that as
 * well: for a payment that wasn't captured, or as the first one of a payment that was captured in part.
 */
function isRelease({ id, amount, charge }: Refund): boolean {
  if (!charge?.captured) return true;
  const isFirst = charge.refunds?.data.at(-1)?.id === id; // Newest first
  return isFirst && amount === charge.amount - charge.amount_captured;
}

/** A refund can still fail after it went through. Then its row goes to 0. */
function* refundFrom(refund: Refund): Generator<PaymentChange> {
  if (!refund.charge || isRelease(refund)) return;
  const { id } = refund.charge;
  if (refund.status === 'succeeded') yield returned('refund', refund, id, true);
  if (refund.status === 'failed' || refund.status === 'canceled') yield returned('refund', refund, id, false);
}

/** Warnings and prevented disputes take no money, and after a won one it is given back. */
function disputeFrom(dispute: Dispute): PaymentChange {
  return returned('dispute', dispute, dispute.charge, !/^(warning|prevented|won)/.test(dispute.status));
}

/** Everything that was made in the window, with the invoices and checkouts fetched in bulk. Notes the ids in `done`. */
async function* readLists(api: ProviderApi, window: ReadWindow, done: Set<string>): AsyncGenerator<PaymentChange> {
  const startingEarlier = (days: number): ReadWindow => ({
    from: new Date(window.from.getTime() - days * DAY_MS),
    to: window.to,
  });

  const invoices = new Map<string, Invoice | null>();
  for await (const settled of listAll(
    api,
    'list_invoice_payments',
    '/v1/invoice_payments',
    StripeInvoicePaymentSchema,
    startingEarlier(INVOICE_DAYS),
    { 'expand[]': 'data.invoice' },
  )) {
    if (settled.payment.payment_intent) invoices.set(settled.payment.payment_intent, settled.invoice);
  }

  const checkouts = new Map<string, Checkout>();
  for await (const checkout of listAll(
    api,
    'list_checkouts',
    '/v1/checkout/sessions',
    StripeCheckoutSchema,
    startingEarlier(CHECKOUT_DAYS),
    { status: 'complete', 'expand[]': 'data.line_items' },
  )) {
    if (checkout.payment_intent) checkouts.set(checkout.payment_intent, checkout);
    if (checkout.subscription) checkouts.set(checkout.subscription, checkout);
    done.add(checkout.id);
    yield* checkoutFrom(checkout);
  }

  const lookup: Lookup = {
    invoiceFor: async (intent) => invoices.get(intent) ?? null,
    checkoutFor: async (by) => checkouts.get('subscription' in by ? by.subscription : by.payment_intent) ?? null,
  };
  for await (const charge of listAll(api, 'list_charges', '/v1/charges', StripeChargeSchema, window)) {
    done.add(charge.id);
    yield* paymentFrom(charge, lookup);
  }
  for await (const refund of listAll(api, 'list_refunds', '/v1/refunds', StripeRefundSchema, window, {
    'expand[]': 'data.charge.refunds',
  })) {
    done.add(refund.id);
    yield* refundFrom(refund);
  }
  for await (const dispute of listAll(api, 'list_disputes', '/v1/disputes', StripeDisputeSchema, window)) {
    done.add(dispute.id);
    yield disputeFrom(dispute);
  }
}

/**
 * Events only say which object changed. The object itself is read again, so late, repeated and reordered
 * events all end in the same row, and every account answers in the same API version. Skips what is in `done`.
 */
async function* readEvents(
  api: ProviderApi,
  window: ReadWindow,
  done: Set<string>,
): AsyncGenerator<PaymentChange> {
  const lookup: Lookup = {
    async invoiceFor(intent) {
      const { data } = await api.get('find_invoice', '/v1/invoice_payments', listOf(StripeInvoicePaymentSchema), {
        'payment[type]': 'payment_intent',
        'payment[payment_intent]': intent,
        'expand[]': 'data.invoice',
      });
      return data[0]?.invoice ?? null;
    },
    async checkoutFor(by) {
      const { data } = await api.get('find_checkout', '/v1/checkout/sessions', listOf(StripeCheckoutSchema), {
        ...by,
        'expand[]': 'data.line_items',
      });
      return data[0] ?? null;
    },
  };

  for await (const event of listAll(api, 'list_events', '/v1/events', StripeEventSchema, window, {
    'types[]': EVENT_TYPES,
  })) {
    const { id } = event.data.object;
    // Names the charge and not its refund, so a charge that was read isn't done yet
    const isRefundOfCharge = event.type === 'charge.refunded';
    const key = isRefundOfCharge ? `refunds of ${id}` : id;
    if (done.has(key)) continue;
    done.add(key);

    if (event.type.startsWith('checkout.')) {
      const checkout = await api.find('get_checkout', `/v1/checkout/sessions/${id}`, StripeCheckoutSchema);
      if (checkout) yield* checkoutFrom(checkout);
    } else if (isRefundOfCharge) {
      const refunds = await api.get('find_refunds', '/v1/refunds', listOf(StripeRefundSchema), {
        charge: id,
        limit: '100',
        'expand[]': 'data.charge.refunds',
      });
      for (const refund of refunds.data) {
        done.add(refund.id);
        yield* refundFrom(refund);
      }
    } else if (event.type.startsWith('refund.') || event.type === 'charge.refund.updated') {
      const refund = await api.find('get_refund', `/v1/refunds/${id}`, StripeRefundSchema, {
        'expand[]': 'charge.refunds',
      });
      if (refund) yield* refundFrom(refund);
    } else if (event.type.startsWith('charge.dispute.')) {
      const dispute = await api.find('get_dispute', `/v1/disputes/${id}`, StripeDisputeSchema);
      if (dispute) yield disputeFrom(dispute);
    } else {
      const charge = await api.find('get_charge', `/v1/charges/${id}`, StripeChargeSchema);
      if (charge) yield* paymentFrom(charge, lookup);
    }
  }
}

const createKeyParams = Object.keys(PERMISSIONS)
  .map((permission, index) => `permissions[${index}]=${permission}`)
  .join('&');

export const stripe = definePaymentProvider({
  id: 'stripe',
  name: 'Stripe',
  // Restricted keys only: a full sk_ key could move money
  credentials: { apiKey: { pattern: /^rk_(live|test)_\w+$/, placeholder: 'rk_live_…' } },
  createKey: {
    url: `https://dashboard.stripe.com/apikeys/create?name=Betterlytics&${createKeyParams}`,
    isPrefilled: true,
  },
  permissions: PERMISSIONS,
  checkoutCode: `const session = await stripe.checkout.sessions.create({
  // ...what you already have
  metadata: {
    // ...your own metadata, if you have any
    ...(visitRef && { betterlytics_ref: visitRef }),
  },
});`,
  linkParameter: 'client_reference_id',
  checkoutHosts: ['checkout.stripe.com', 'buy.stripe.com', 'billing.stripe.com', 'hooks.stripe.com'],
  modeOf: ({ apiKey }) => (apiKey.startsWith('rk_test_') ? 'test' : 'live'),
  request: ({ apiKey }) => ({
    baseUrl: 'https://api.stripe.com',
    headers: { Authorization: `Bearer ${apiKey}`, 'Stripe-Version': API_VERSION },
  }),
  permissionsIn: (refusal) => [...new Set(refusal.match(/\brak_[a-z_]+/g))],
  check: (api) =>
    checkPermissions(
      api,
      REQUIRED_READS.map((read) => ({ ...read, params: { limit: '1' } })),
      z.unknown(),
    ),
  hasPayment: async (api, id) => (await api.find('get_charge', `/v1/charges/${id}`, StripeChargeSchema)) !== null,
  async *read(api, window) {
    const { readsLists, events } = planReading(window, EVENT_DAYS);
    const done = new Set<string>();
    if (readsLists) yield* readLists(api, window, done);
    if (events) yield* readEvents(api, events, done);
  },
});
