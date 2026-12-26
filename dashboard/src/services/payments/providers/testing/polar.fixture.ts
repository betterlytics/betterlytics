import { isWithin, PAGE_SIZE, PERSON, REFS, T, type FakeServer } from './story';

type OrderOptions = { product?: string; credit?: number; hasCheckout?: boolean };

const PRODUCT_NAMES: Record<string, string> = { plan: 'Plan', pro: 'Pro', book: 'Book' };

export const order = (
  id: string,
  created_at: string,
  total: number,
  currency: string,
  customer_id: string,
  billing_reason: string,
  subscription_id: string | null,
  ref: string | null,
  { product = 'plan', credit = 0, hasCheckout = false }: OrderOptions = {},
) => ({
  id,
  created_at,
  status: 'paid',
  paid: true,
  net_amount: Math.round(total * 0.8),
  tax_amount: total - Math.round(total * 0.8),
  total_amount: total,
  applied_balance_amount: -credit,
  due_amount: total - credit,
  currency,
  billing_reason,
  customer_id,
  product_id: product,
  product: { id: product, name: PRODUCT_NAMES[product] },
  subscription_id,
  checkout_id: hasCheckout ? `co_${id}` : null,
  metadata: { ...(ref && { betterlytics_ref: ref }), reference_id: PERSON.email },
  billing_name: PERSON.name,
  customer: PERSON,
});

const inCheckout = { hasCheckout: true };
const orders = [
  order('ord_ann1', T.annSubscribes, 2900, 'eur', 'c_ann', 'subscription_create', 's_ann', REFS.ann, inCheckout),
  order('ord_ben', T.benBuys, 4900, 'usd', 'c_ben', 'purchase', null, REFS.ben, {
    product: 'book',
    ...inCheckout,
  }),
  order(
    'ord_cleo0',
    T.cleoStartsTrial,
    0,
    'eur',
    'c_cleo',
    'subscription_create',
    's_cleo',
    REFS.cleo,
    inCheckout,
  ),
  order('ord_dan', T.danBuys, 3000, 'jpy', 'c_dan', 'purchase', null, null, { product: 'book' }),
  // Polar copies the metadata of the first checkout to everything the subscription brings later
  order('ord_ann2', T.annRenewalDue, 2900, 'eur', 'c_ann', 'subscription_cycle', 's_ann', REFS.ann),
  order('ord_ann3', T.annUpgrades, 2900, 'eur', 'c_ann', 'subscription_update', 's_ann', REFS.ann, {
    product: 'pro',
    credit: 1400,
  }),
  order('ord_cleo1', T.cleoPays, 2900, 'eur', 'c_cleo', 'subscription_cycle', 's_cleo', REFS.cleo),
];
const refunds = [
  {
    id: 'ref_ann',
    created_at: T.annRefund,
    status: 'succeeded',
    amount: 800,
    tax_amount: 200,
    currency: 'eur',
    order_id: 'ord_ann2',
  },
];
const disputes = [
  {
    id: 'dis_ben',
    created_at: T.benDisputes,
    status: 'needs_response',
    amount: 3920,
    tax_amount: 980,
    currency: 'usd',
    order_id: 'ord_ben',
    customer: PERSON,
  },
];
const events = [
  ...orders.map((o) => ({
    name: 'order.paid',
    timestamp: o.id === 'ord_ann2' ? T.annRenews : o.created_at,
    metadata: { order_id: o.id, amount: o.total_amount },
  })),
  { name: 'order.refunded', timestamp: T.annRefund, metadata: { order_id: 'ord_ann2', refunded_amount: 800 } },
  { name: 'balance.dispute', timestamp: T.benDisputes, metadata: { dispute_id: 'dis_ben', order_id: 'ord_ben' } },
];

function pageOf<T>(rows: T[], query: URLSearchParams) {
  const start = (Number(query.get('page') ?? 1) - 1) * PAGE_SIZE;
  return {
    items: rows.slice(start, start + PAGE_SIZE),
    pagination: { total_count: rows.length, max_page: Math.ceil(rows.length / PAGE_SIZE) },
  };
}

const newestFirst = <T extends { created_at: string }>(rows: T[]) =>
  [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));

export const polarServer: FakeServer = (path, query) => {
  switch (path) {
    case '/v1/events/':
      return pageOf(
        events.filter(
          ({ name, timestamp }) =>
            query.getAll('name').includes(name) &&
            isWithin(timestamp, query.get('start_timestamp'), query.get('end_timestamp')),
        ),
        query,
      );
    case '/v1/orders/':
      return pageOf(
        orders.filter((o) => isWithin(o.created_at, query.get('created_after'), query.get('created_before'))),
        query,
      );
    case '/v1/refunds/': {
      const orderId = query.get('order_id');
      return pageOf(newestFirst(refunds.filter((r) => !orderId || r.order_id === orderId)), query);
    }
    case '/v1/disputes/':
      return pageOf(newestFirst(disputes), query);
    default:
      return [...orders, ...disputes].find(({ id }) => path.endsWith(`/${id}`));
  }
};
