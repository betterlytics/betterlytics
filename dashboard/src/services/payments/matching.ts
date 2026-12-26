import type {
  CheckoutChange,
  MoneyReturned,
  PaymentChange,
  PaymentReceived,
} from '@/entities/payments/payments.entities';
import type { PaymentConnectionWithSite } from '@/entities/payments/paymentConnection.entities';
import {
  NO_VISIT,
  PAID_BEFORE_IMPORT,
  visitOf,
  type CreditedVisit,
  type MatchedBy,
  type PaymentRow,
  type PaymentSourceRow,
  type PaymentSourceType,
  type UnmatchedReason,
} from '@/entities/payments/paymentRows.entities';
import type { VisitCredit } from '@/services/payments/visitCredit';
import { toDateTimeString } from '@/utils/dateFormatters';

/** What is known before a batch of changes is matched. */
export type KnownPayments = {
  /** By reference. One that no visit made is missing. */
  visits: ReadonlyMap<string, VisitCredit>;
  /** The checkout behind a subscription or customer, by sourceKey(). */
  sources: ReadonlyMap<string, PaymentSourceRow>;
  /** Rows that were saved before, by entry id: of this batch itself, and of the payments it returns money on. */
  payments: ReadonlyMap<string, PaymentRow>;
};

export type MatchedPayments = { payments: PaymentRow[]; sources: PaymentSourceRow[] };

type LinkedChange = CheckoutChange | PaymentReceived;
type Credit = { matchedBy: MatchedBy; visit: CreditedVisit; reason: UnmatchedReason };

export const sourceKey = (type: PaymentSourceType, id: string) => `${type}:${id}`;

const isMatched = (source: PaymentSourceRow) => source.unmatched_reason === '';
const later = (a: string, b: string) => (a > b ? a : b);

/** Paid without anyone at a checkout. */
const isFollowUp = (change: PaymentReceived) => change.billing === 'renewal' || change.billing === 'plan_change';

/** Within one second, too: a checkout comes before its payment, and a payment before what is returned of it. */
const ORDER: Record<PaymentChange['type'], number> = { checkout: 0, payment: 1, refund: 2, dispute: 2 };

/** Oldest first, so that what a change follows from is known by the time it is needed. */
function inOrder(changes: PaymentChange[]): PaymentChange[] {
  return [...changes].sort((a, b) => a.at.getTime() - b.at.getTime() || ORDER[a.type] - ORDER[b.type]);
}

/**
 * Credits every change to a visit and turns it into rows. The same for every provider, and nothing but
 * calculation: the import looks up what is known and saves what comes out.
 */
export function matchPayments(
  changes: PaymentChange[],
  known: KnownPayments,
  connection: Pick<PaymentConnectionWithSite, 'id' | 'siteId' | 'provider' | 'createdAt'>,
  now: Date,
): MatchedPayments {
  const sources = new Map(known.sources);
  const payments = new Map(known.payments);
  const changedSources = new Map<string, PaymentSourceRow>();
  const changedPayments = new Map<string, PaymentRow>();

  const ids = { site_id: connection.siteId, connection_id: connection.id };

  function linksOf(change: LinkedChange): { type: PaymentSourceType; id: string; key: string }[] {
    return [
      { type: 'subscription' as const, id: change.subscriptionId },
      { type: 'customer' as const, id: change.customerId },
    ].flatMap(({ type, id }) => (id ? [{ type, id, key: sourceKey(type, id) }] : []));
  }

  function saveSource(key: string, source: PaymentSourceRow): void {
    sources.set(key, source);
    changedSources.set(key, source);
  }

  function savePayment(row: PaymentRow): void {
    payments.set(row.entry_id, row);
    changedPayments.set(row.entry_id, row);
  }

  function reasonFor(change: LinkedChange): UnmatchedReason {
    if (change.visitRef) return 'unknown_reference';
    if (change.at < connection.createdAt) return 'before_setup';

    if (change.type === 'checkout' || !isFollowUp(change)) return 'no_reference';

    // It shares the reason of what started the subscription. If that was never seen, it was before the import began.
    const start = change.subscriptionId
      ? sources.get(sourceKey('subscription', change.subscriptionId))
      : undefined;
    return start?.unmatched_reason || 'before_setup';
  }

  function creditFor(change: LinkedChange): Credit {
    const own = change.visitRef ? known.visits.get(change.visitRef) : undefined;
    if (own) return { ...own, reason: '' };

    // Reading a payment again doesn't move it to a visit that its customer made since
    const saved = change.type === 'payment' ? payments.get(change.entryId) : undefined;
    if (saved && saved.matched_by !== 'none') {
      return { matchedBy: saved.matched_by, visit: visitOf(saved), reason: '' };
    }

    const paidAt = toDateTimeString(change.at);
    for (const { type, key } of linksOf(change)) {
      const source = sources.get(key);
      if (source && isMatched(source) && source.session_created_at <= paidAt) {
        return { matchedBy: type, visit: visitOf(source), reason: '' };
      }
      // A renewal stays with the start of its subscription, whatever its customer bought since
      if (source && type === 'subscription' && change.type === 'payment' && isFollowUp(change)) break;
    }
    return { matchedBy: 'none', visit: NO_VISIT, reason: reasonFor(change) };
  }

  /**
   * Remembers the visit behind a subscription and a customer for the payments that follow, or why there is none.
   */
  function rememberSource(change: LinkedChange, credit: Credit): void {
    const hasOwnVisit = credit.matchedBy === 'paying_visit' || credit.matchedBy === 'earlier_visit';
    const at = change.at.getTime();

    for (const { type, id, key } of linksOf(change)) {
      const existing = sources.get(key);

      if (hasOwnVisit) {
        // A customer's latest matched checkout wins; reading an older one again changes nothing
        if (existing && isMatched(existing) && existing.version > at) continue;
      } else if (existing) {
        continue;
      }

      // One that is new also takes over a visit that the change is only credited to: a subscription that is paid with a
      // saved card belongs to the visit its customer was known by, and stays with it
      saveSource(key, {
        ...ids,
        ...credit.visit,
        id_type: type,
        provider_id: id,
        used_at: later(existing?.used_at ?? '', toDateTimeString(change.at)),
        first_payment_id: existing?.first_payment_id ?? '',
        visit_ref: change.visitRef ?? '',
        unmatched_reason: credit.reason,
        // Replaces whatever was there, also what a later checkout without a visit left behind
        version: Math.max(at, existing?.version ?? 0),
      });
    }
  }

  function isFirstPayment(change: PaymentReceived): boolean {
    // A guest can't be recognised, so every purchase is a first one
    if (!change.customerId) return !isFollowUp(change);

    const firstPaymentId = sources.get(sourceKey('customer', change.customerId))?.first_payment_id;
    if (firstPaymentId) return firstPaymentId === change.entryId;

    // After a free trial, the first payment is labelled as a renewal. Any other renewal of a subscription
    // whose checkout was never seen comes from a customer who was already paying.
    const sawCheckout =
      change.subscriptionId !== null && sources.has(sourceKey('subscription', change.subscriptionId));
    return !isFollowUp(change) || sawCheckout;
  }

  /** Notes which payment of the customer was the first, and that both rows are still in use: retention needs that. */
  function notePayment(change: PaymentReceived, isFirst: boolean): void {
    for (const { type, key } of linksOf(change)) {
      const source = sources.get(key);
      if (!source) continue;

      const used_at = later(source.used_at, toDateTimeString(change.at));
      const first_payment_id =
        type === 'customer' ? source.first_payment_id || (isFirst ? change.entryId : PAID_BEFORE_IMPORT) : '';
      if (used_at !== source.used_at || first_payment_id !== source.first_payment_id) {
        saveSource(key, { ...source, used_at, first_payment_id });
      }
    }
  }

  function matchPayment(change: PaymentReceived): void {
    const credit = creditFor(change);
    const isFirst = isFirstPayment(change);
    rememberSource(change, credit);
    notePayment(change, isFirst);

    savePayment({
      ...ids,
      ...credit.visit,
      provider: connection.provider,
      entry_id: change.entryId,
      kind: 'payment',
      occurred_at: toDateTimeString(change.at),
      amount: change.amount,
      currency: change.currency,
      billing: change.billing,
      is_first: isFirst,
      payment_id: '',
      customer_id: change.customerId ?? '',
      subscription_id: change.subscriptionId ?? '',
      product_ids: change.products.map(({ id }) => id),
      product_names: change.products.map(({ name }) => name),
      visit_ref: change.visitRef ?? '',
      matched_by: credit.matchedBy,
      unmatched_reason: credit.reason,
      version: now.getTime(),
    });
  }

  /** Money that goes back comes off the visit, the products and the kind of payment that brought it in. */
  function matchReturn(change: MoneyReturned): void {
    const original = payments.get(change.paymentId);
    const isMatchedOriginal = original !== undefined && original.matched_by !== 'none';

    savePayment({
      ...ids,
      ...(original ? visitOf(original) : NO_VISIT),
      provider: connection.provider,
      entry_id: change.entryId,
      kind: change.type,
      occurred_at: toDateTimeString(change.at),
      amount: change.amount,
      currency: change.currency,
      billing: original?.billing ?? 'one_time',
      is_first: original?.is_first ?? false,
      payment_id: change.paymentId,
      customer_id: original?.customer_id ?? '',
      subscription_id: original?.subscription_id ?? '',
      product_ids: original?.product_ids ?? [],
      product_names: original?.product_names ?? [],
      visit_ref: '',
      matched_by: isMatchedOriginal ? 'original_payment' : 'none',
      // Without the payment itself, it was made before the import began
      unmatched_reason: original ? original.unmatched_reason : 'before_setup',
      version: now.getTime(),
    });
  }

  for (const change of inOrder(changes)) {
    if (change.type === 'checkout') rememberSource(change, creditFor(change));
    else if (change.type === 'payment') matchPayment(change);
    else matchReturn(change);
  }

  return { payments: [...changedPayments.values()], sources: [...changedSources.values()] };
}
