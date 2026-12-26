import { z } from 'zod';
import { parseVisitRef, type BillingType, type PaymentChange } from '@/entities/payments/payments.entities';
import {
  checkPermissions,
  definePaymentProvider,
  fromMinorUnits,
  isZeroAmount,
  negative,
  planReading,
  type ProviderApi,
  type ReadWindow,
} from '@/services/payments/provider';

/** Polar doesn't say how long it keeps events, so anything older comes from the lists. */
const EVENT_DAYS = 29;

const EVENT_NAMES = [
  'order.paid',
  'order.refunded',
  'balance.refund_reversal', // a refund that failed after it went through
  'balance.dispute',
  'balance.dispute_reversal',
] as const;

const REQUIRED_READS = [
  { permission: 'events:read', path: '/v1/events/' },
  { permission: 'orders:read', path: '/v1/orders/' },
  { permission: 'refunds:read', path: '/v1/refunds/' },
  { permission: 'disputes:read', path: '/v1/disputes/' },
] as const;

const NO_DECIMALS = new Set('BIF CLP DJF GNF JPY KMF KRW MGA PYG RWF VND VUV XAF XOF XPF'.split(' '));

function toMoney(minor: number, currency: string) {
  const code = currency.toUpperCase();
  return { amount: fromMinorUnits(minor, NO_DECIMALS.has(code) ? 0 : 2), currency: code };
}

export const PolarEventSchema = z.object({
  name: z.string(),
  timestamp: z.string(),
  metadata: z.object({ order_id: z.string().optional(), dispute_id: z.string().optional() }),
});
export const PolarOrderSchema = z.object({
  id: z.string(),
  created_at: z.string(),
  paid: z.boolean(),
  /** What was charged: after discounts and the customer's credit, tax included. */
  due_amount: z.number(),
  currency: z.string(),
  billing_reason: z.string(),
  customer_id: z.string(),
  product_id: z.string().nullable(),
  product: z.object({ name: z.string() }).nullable(),
  subscription_id: z.string().nullable(),
  checkout_id: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()),
});
export const PolarRefundSchema = z.object({
  id: z.string(),
  created_at: z.string(),
  status: z.string(),
  amount: z.number(),
  tax_amount: z.number(),
  currency: z.string(),
  order_id: z.string(),
});
export const PolarDisputeSchema = z.object({
  id: z.string(),
  created_at: z.string(),
  status: z.string(),
  amount: z.number(),
  tax_amount: z.number(),
  currency: z.string(),
  order_id: z.string(),
});

type Order = z.infer<typeof PolarOrderSchema>;
type Refund = z.infer<typeof PolarRefundSchema>;
type Dispute = z.infer<typeof PolarDisputeSchema>;

const listOf = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), pagination: z.object({ max_page: z.number() }) });

const BILLING: Record<string, BillingType> = {
  purchase: 'one_time',
  subscription_create: 'subscription_start',
  subscription_cycle: 'renewal',
  subscription_meter_cycle: 'renewal',
  subscription_update: 'plan_change',
};

/** An order can be paid days after it was made, while Polar retries the card, so `paidAt` comes from the event. */
function* orderFrom(order: Order, paidAt: string): Generator<PaymentChange> {
  if (!order.paid) return;

  // Orders that didn't come from a checkout carry a copy of the metadata of the one that started the subscription
  const hasOwnMetadata = order.checkout_id !== null || order.billing_reason === 'purchase';
  const { betterlytics_ref: ref, reference_id: linkRef } = order.metadata;
  const links = {
    visitRef: hasOwnMetadata ? (parseVisitRef(ref) ?? parseVisitRef(linkRef)) : null,
    customerId: order.customer_id,
    subscriptionId: order.subscription_id,
  };
  const at = new Date(paidAt);
  const { amount, currency } = toMoney(order.due_amount, order.currency);

  // A free trial starts with an order of 0
  if (isZeroAmount(amount)) {
    yield { type: 'checkout', at, ...links };
    return;
  }
  yield {
    type: 'payment',
    entryId: order.id,
    at,
    amount,
    currency,
    billing: BILLING[order.billing_reason] ?? (order.subscription_id ? 'renewal' : 'one_time'),
    products: order.product_id ? [{ id: order.product_id, name: order.product?.name ?? '' }] : [],
    ...links,
  };
}

/** Unlike an order's, these amounts leave out the tax, which the customer gets back as well. */
function returned(type: 'refund' | 'dispute', item: Refund | Dispute, counts: boolean): PaymentChange {
  const { amount, currency } = toMoney(counts ? item.amount + item.tax_amount : 0, item.currency);
  return {
    type,
    entryId: item.id,
    at: new Date(item.created_at),
    amount: negative(amount),
    currency,
    paymentId: item.order_id,
  };
}

/** A refund can still fail after it went through. Then its row goes to 0. */
function* refundFrom(refund: Refund): Generator<PaymentChange> {
  if (refund.status === 'succeeded') yield returned('refund', refund, true);
  if (refund.status === 'failed' || refund.status === 'canceled') yield returned('refund', refund, false);
}

/** Polar only takes the money once a dispute is lost, and has no event before that. */
function disputeFrom(dispute: Dispute): PaymentChange {
  return returned('dispute', dispute, dispute.status === 'lost');
}

/** Newest first, until the items are older than the window. */
async function* listBackTo<T extends { created_at: string }>(
  api: ProviderApi,
  operation: string,
  path: string,
  item: z.ZodType<T>,
  { from, to }: ReadWindow,
): AsyncGenerator<T> {
  for (let page = 1; ; page++) {
    const { items, pagination } = await api.get(operation, path, listOf(item), {
      sorting: '-created_at',
      limit: '100',
      page: String(page),
    });
    for (const found of items) {
      const createdAt = new Date(found.created_at);
      if (createdAt < from) return;
      if (createdAt < to) yield found;
    }
    if (page >= pagination.max_page) return;
  }
}

/** Everything that was made in the window. Notes the orders, so that their events need no lookup. */
async function* readLists(
  api: ProviderApi,
  window: ReadWindow,
  orders: Map<string, Order>,
): AsyncGenerator<PaymentChange> {
  for (let page = 1; ; page++) {
    const { items, pagination } = await api.get('list_orders', '/v1/orders/', listOf(PolarOrderSchema), {
      created_after: window.from.toISOString(),
      created_before: window.to.toISOString(),
      sorting: 'created_at',
      limit: '100',
      page: String(page),
    });
    for (const order of items) {
      orders.set(order.id, order);
      // Orders don't hold the moment they were paid. The event does, and replaces this row if there still is one
      yield* orderFrom(order, order.created_at);
    }
    if (page >= pagination.max_page) break;
  }
  for await (const refund of listBackTo(api, 'list_refunds', '/v1/refunds/', PolarRefundSchema, window)) {
    yield* refundFrom(refund);
  }
  for await (const dispute of listBackTo(api, 'list_disputes', '/v1/disputes/', PolarDisputeSchema, window)) {
    yield disputeFrom(dispute);
  }
}

/** Events only say what changed. The order, refund or dispute is read again, so repeated events are harmless. */
async function* readEvents(
  api: ProviderApi,
  { from, to }: ReadWindow,
  orders: ReadonlyMap<string, Order>,
): AsyncGenerator<PaymentChange> {
  for (let page = 1; ; page++) {
    const { items, pagination } = await api.get('list_events', '/v1/events/', listOf(PolarEventSchema), {
      source: 'system',
      name: EVENT_NAMES,
      start_timestamp: from.toISOString(),
      end_timestamp: to.toISOString(),
      sorting: 'timestamp',
      limit: '100',
      page: String(page),
    });

    for (const { name, timestamp, metadata } of items) {
      if (name === 'order.paid' && metadata.order_id) {
        const { order_id: id } = metadata;
        const order = orders.get(id) ?? (await api.find('get_order', `/v1/orders/${id}`, PolarOrderSchema));
        if (order) yield* orderFrom(order, timestamp);
      } else if (name.startsWith('balance.dispute') && metadata.dispute_id) {
        const dispute = await api.find('get_dispute', `/v1/disputes/${metadata.dispute_id}`, PolarDisputeSchema);
        if (dispute) yield disputeFrom(dispute);
      } else if (metadata.order_id) {
        const refunds = await api.get('find_refunds', '/v1/refunds/', listOf(PolarRefundSchema), {
          order_id: metadata.order_id,
          limit: '100',
        });
        for (const refund of refunds.items) yield* refundFrom(refund);
      }
    }
    if (page >= pagination.max_page) return;
  }
}

export const polar = definePaymentProvider({
  id: 'polar',
  name: 'Polar',
  credentials: { accessToken: { pattern: /^polar_oat_\w+$/, placeholder: 'polar_oat_…' } },
  createKey: { url: 'https://polar.sh/to/dashboard/settings/access-tokens', isPrefilled: false },
  permissions: Object.fromEntries(REQUIRED_READS.map(({ permission }) => [permission, permission])),
  checkoutCode: `const checkout = await polar.checkouts.create({
  // ...what you already have
  metadata: {
    // ...your own metadata, if you have any
    ...(visitRef && { betterlytics_ref: visitRef }),
  },
});`,
  linkParameter: 'reference_id',
  checkoutHosts: ['polar.sh', 'buy.polar.sh', 'sandbox.polar.sh'],
  // Tokens for the sandbox look the same
  modeOf: () => null,
  // Without a Polar-Version. Polar removes each one after about nine months, and a self-hosted server isn't always
  // updated that often. The schemas above notice when something that is read here changes.
  request: ({ accessToken }, mode) => ({
    baseUrl: mode === 'live' ? 'https://api.polar.sh' : 'https://sandbox-api.polar.sh',
    headers: { Authorization: `Bearer ${accessToken}` },
  }),
  check: (api) =>
    checkPermissions(
      api,
      REQUIRED_READS.map((read) => ({ ...read, params: { limit: '1' } })),
      z.unknown(),
    ),
  hasPayment: async (api, id) => (await api.find('get_order', `/v1/orders/${id}`, PolarOrderSchema)) !== null,
  async *read(api, window) {
    const { readsLists, events } = planReading(window, EVENT_DAYS);
    const orders = new Map<string, Order>();
    if (readsLists) yield* readLists(api, window, orders);
    if (events) yield* readEvents(api, events, orders);
  },
});
