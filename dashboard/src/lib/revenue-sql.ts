import 'server-only';

import type { RevenueScope } from '@/entities/analytics/revenue.entities';
import type { PaymentScope } from '@/entities/payments/paymentConnection.entities';
import { VISIT_COLUMNS } from '@/entities/payments/paymentRows.entities';
import type { DateTimeString } from '@/types/dates';
import { prefixParams, safeSql, SQL, type SQLTaggedExpression } from './safe-sql';

const isPayment = safeSql`kind = 'payment'`;
const payments = safeSql`countIf(${isPayment})`;
const grossRevenue = safeSql`sumIf(value, ${isPayment})`;

/**
 * Revenue formulas over revenueRowsSql(), unrounded. Shared by the dashboard and the MCP query_revenue tool so the
 * two cannot drift. Refunds and disputes are negative, on the day they happen.
 */
export const RevenueMetricSql = {
  netRevenue: safeSql`sum(value)`,
  grossRevenue,
  refunds: safeSql`sumIf(value, NOT ${isPayment})`,
  payments,
  newCustomers: safeSql`uniqExactIf((connection_id, if(customer_id = '', entry_id, customer_id)), ${isPayment} AND is_first)`,
  averagePayment: safeSql`if(${payments} > 0, ${grossRevenue} / ${payments}, 0)`,
  /** Renewals and upgrades belong to an older visit, so they don't count towards revenue per visit. */
  newRevenue: safeSql`sumIf(value, is_first OR billing IN ('one_time', 'subscription_start'))`,
} as const;

export type RevenueSelection = {
  from: DateTimeString;
  to: DateTimeString;
  /** Conditions on the columns that payments copy from their visit. */
  filters?: SQLTaggedExpression[];
  /** A subquery with session ids. Leaves only the payments credited to one of these visits. */
  visits?: SQLTaggedExpression;
};

/**
 * Payments can answer most filters by themselves, so those also work once data retention has deleted the visit. The
 * others need the visit: they are about its pages, events and properties.
 */
export function splitRevenueFilters<T extends { column: string }>(filters: T[]): { own: T[]; ofVisit: T[] } {
  const isOwn = ({ column }: T) => (VISIT_COLUMNS as readonly string[]).includes(column);
  return { own: filters.filter(isOwn), ofVisit: filters.filter((filter) => !isOwn(filter)) };
}

/** These connections, and of each one only the products that were picked. */
export function connectionsSql(connections: Pick<PaymentScope, 'id' | 'productIds'>[]): SQLTaggedExpression {
  if (connections.length === 0) return safeSql`0`;
  return SQL.OR(
    connections.map(({ id, productIds }, index) => {
      const isConnection = safeSql`connection_id = ${SQL.String({ [`connection_${index}`]: id })}`;
      if (productIds.length === 0) return isConnection;
      return safeSql`(${isConnection} AND hasAny(product_ids, ${SQL.StringArray({ [`products_${index}`]: productIds })}))`;
    }),
  );
}

function selectedPaymentsSql(
  scope: RevenueScope,
  { from, to, filters = [], visits }: RevenueSelection,
): SQLTaggedExpression {
  return SQL.AND([
    safeSql`site_id = ${SQL.String({ siteId: scope.siteId })}`,
    safeSql`occurred_at BETWEEN ${SQL.DateTime({ paidFrom: from })} AND ${SQL.DateTime({ paidTo: to })}`,
    safeSql`(${connectionsSql(scope.connections)})`,
    // Without a visit, there is nothing to say whether a payment passes a filter
    ...(filters.length > 0 || visits ? [safeSql`matched_by != 'none'`] : []),
    ...filters,
    // Session queries use names like startDate for a range of their own
    ...(visits ? [safeSql`session_id IN ${prefixParams(visits, 'visit_')}`] : []),
  ]);
}

/**
 * When the oldest visit began that is credited with one of these payments. Renewals can be credited to a visit from
 * long ago, so this is where a search for `visits` has to start.
 */
export function oldestCreditedVisitSql(scope: RevenueScope, selection: RevenueSelection): SQLTaggedExpression {
  return safeSql`
    SELECT min(session_created_at) AS oldest
    FROM analytics.payments FINAL
    WHERE ${selectedPaymentsSql(scope, selection)} AND matched_by != 'none'
    HAVING count() > 0`;
}

/**
 * One row per payment, refund or dispute, with its amount converted in `value`. Never sampled. Rows whose currency
 * has no exchange rate have a value of 0 and is_converted = 0.
 */
export function revenueRowsSql(scope: RevenueScope, selection: RevenueSelection): SQLTaggedExpression {
  const currency = SQL.String({ revenueCurrency: scope.currency });

  // The last rate before the payment's day: that one is known and never changes, so past totals never move
  return safeSql`(
    SELECT
      p.*,
      p.currency = ${currency} OR rate.factor > 0 AS is_converted,
      toFloat64(p.amount) * if(p.currency = ${currency}, 1, rate.factor) AS value
    FROM (
      SELECT *, referrer_source_effective, occurred_at AS timestamp
      FROM analytics.payments FINAL
      WHERE ${selectedPaymentsSql(scope, selection)}
    ) AS p
    ASOF LEFT JOIN (
      SELECT paid.currency AS currency, paid.date AS date, target.per_euro / paid.per_euro AS factor
      FROM analytics.exchange_rates AS paid FINAL
      INNER JOIN (
        SELECT date, per_euro FROM analytics.exchange_rates FINAL WHERE currency = ${currency}
      ) AS target ON target.date = paid.date
    ) AS rate ON rate.currency = p.currency AND rate.date < toDate(p.timestamp)
  )`;
}
