import type { BASiteQuery } from '@/entities/analytics/analyticsQuery.entities';
import { isUsableFilter } from '@/entities/analytics/filter.entities';
import {
  CampaignVisitsRowSchema,
  RevenueByCampaignRowSchema,
  RevenueBySourceRowSchema,
  RevenueTotalsSchema,
  RevenueTrendRowSchema,
  UnconvertedRevenueRowSchema,
  type CampaignVisitsRow,
  type RevenueByCampaignRow,
  type RevenueBySourceRow,
  type RevenueScope,
  type RevenueTotals,
  type RevenueTrendRow,
  type UnconvertedRevenueRow,
} from '@/entities/analytics/revenue.entities';
import type { PaymentConnection } from '@/entities/payments/paymentConnection.entities';
import {
  ConnectionMatchingSchema,
  PaidProductSchema,
  PaymentMatchingSchema,
  type ConnectionMatching,
  type PaidProduct,
  type PaymentMatching,
} from '@/entities/payments/paymentSettings.entities';
import { BAQuery } from '@/lib/ba-query';
import { BASessionQuery } from '@/lib/ba-session-query';
import { clickhouse } from '@/lib/clickhouse';
import {
  connectionsSql,
  oldestCreditedVisitSql,
  RevenueMetricSql,
  revenueRowsSql,
  splitRevenueFilters,
  type RevenueSelection,
} from '@/lib/revenue-sql';
import { safeSql, SQL, type SQLTaggedExpression } from '@/lib/safe-sql';

const MAX_GROUPS = 1000;

async function select(query: SQLTaggedExpression): Promise<unknown[]> {
  return clickhouse.query(query.taggedSql, { params: query.taggedParams }).toPromise();
}

/** When the oldest visit began that is credited with one of these payments. Null when none was matched. */
export async function findOldestCreditedVisit(
  scope: RevenueScope,
  selection: RevenueSelection,
): Promise<string | null> {
  const [row] = (await select(oldestCreditedVisitSql(scope, selection))) as { oldest: string }[];
  return row?.oldest ?? null;
}

/** The payments of a query's range and filters, as a subquery. */
async function paymentRows(scope: RevenueScope, query: BASiteQuery): Promise<SQLTaggedExpression> {
  const { own, ofVisit } = splitRevenueFilters(query.queryFilters.filter(isUsableFilter));
  const selection: RevenueSelection = {
    from: query.startDateTime,
    to: query.endDateTime,
    filters: own.length > 0 ? BAQuery.getFilterQuery(own) : [],
  };
  if (ofVisit.length === 0) return revenueRowsSql(scope, selection);

  const visits = BASessionQuery.getSessionTableSubQuery(
    ['session_id'],
    ofVisit,
    scope.siteId,
    (await findOldestCreditedVisit(scope, selection)) ?? selection.to,
    selection.to,
  );
  return revenueRowsSql(scope, { ...selection, visits });
}

export async function getRevenueTotals(scope: RevenueScope, query: BASiteQuery): Promise<RevenueTotals> {
  const [row] = await select(safeSql`
    SELECT
      ${RevenueMetricSql.netRevenue} AS revenue,
      ${RevenueMetricSql.refunds} AS refunds,
      ${RevenueMetricSql.payments} AS payments,
      ${RevenueMetricSql.newCustomers} AS new_customers,
      sumIf(value, matched_by = 'none') AS unmatched_revenue,
      uniqExactIf(if(kind = 'payment', entry_id, payment_id), matched_by = 'none') AS unmatched_payments,
      sumIf(value, matched_by != 'none' AND utm_campaign = '') AS no_campaign_revenue,
      countIf(NOT is_converted) AS unconverted
    FROM ${await paymentRows(scope, query)}
  `);
  return RevenueTotalsSchema.parse(row);
}

export async function getRevenueTrend(scope: RevenueScope, query: BASiteQuery): Promise<RevenueTrendRow[]> {
  const { fill, timeWrapper, granularityFunc } = BAQuery.getTimestampRange(
    query.granularity,
    query.timezone,
    query.startDateTime,
    query.endDateTime,
  );
  const rows = await select(
    timeWrapper(safeSql`
      SELECT ${granularityFunc('timestamp')} AS date, ${RevenueMetricSql.netRevenue} AS revenue
      FROM ${await paymentRows(scope, query)}
      GROUP BY date
      ORDER BY date ASC ${fill}
    `),
  );
  return RevenueTrendRowSchema.array().parse(rows);
}

/** Grouped like the referrer table. */
export async function getRevenueBySource(scope: RevenueScope, query: BASiteQuery): Promise<RevenueBySourceRow[]> {
  const rows = await select(safeSql`
    SELECT
      referrer_source_effective AS source_type,
      referrer_source_name AS source_name,
      referrer_url AS source_url,
      ${RevenueMetricSql.netRevenue} AS revenue,
      ${RevenueMetricSql.newCustomers} AS new_customers,
      ${RevenueMetricSql.newRevenue} AS new_revenue
    FROM ${await paymentRows(scope, query)}
    WHERE matched_by != 'none'
    GROUP BY source_type, source_name, source_url
    ORDER BY revenue DESC
    LIMIT ${SQL.UInt32({ limit: MAX_GROUPS })}
  `);
  return RevenueBySourceRowSchema.array().parse(rows);
}

export async function getRevenueByCampaign(
  scope: RevenueScope,
  query: BASiteQuery,
): Promise<RevenueByCampaignRow[]> {
  const rows = await select(safeSql`
    SELECT
      utm_campaign AS campaign,
      ${RevenueMetricSql.netRevenue} AS revenue,
      ${RevenueMetricSql.newCustomers} AS new_customers,
      ${RevenueMetricSql.newRevenue} AS new_revenue
    FROM ${await paymentRows(scope, query)}
    WHERE matched_by != 'none' AND utm_campaign != ''
    GROUP BY campaign
    ORDER BY revenue DESC
    LIMIT ${SQL.UInt32({ limit: MAX_GROUPS })}
  `);
  return RevenueByCampaignRowSchema.array().parse(rows);
}

/** Counted like the sessions on the campaigns page. */
export async function getVisitsByCampaign(query: BASiteQuery, campaigns: string[]): Promise<CampaignVisitsRow[]> {
  if (campaigns.length === 0) return [];
  const rows = await select(safeSql`
    SELECT utm_campaign AS campaign, uniqExact(session_id) AS visits
    FROM analytics.events
    WHERE site_id = ${SQL.String({ siteId: query.siteId })}
      AND timestamp BETWEEN ${SQL.DateTime({ from: query.startDateTime })} AND ${SQL.DateTime({ to: query.endDateTime })}
      AND event_type = 'pageview'
      AND utm_campaign IN ${SQL.StringArray({ campaigns })}
    GROUP BY campaign
  `);
  return CampaignVisitsRowSchema.array().parse(rows);
}

/** Money in currencies the European Central Bank has no rate for, so it is missing from every other number. */
export async function getUnconvertedRevenue(
  scope: RevenueScope,
  query: BASiteQuery,
): Promise<UnconvertedRevenueRow[]> {
  const rows = await select(safeSql`
    SELECT currency, toFloat64(sum(amount)) AS amount
    FROM ${await paymentRows(scope, query)}
    WHERE NOT is_converted
    GROUP BY currency
    ORDER BY currency
  `);
  return UnconvertedRevenueRowSchema.array().parse(rows);
}

const matchingColumns = safeSql`
  countIf(matched_by != 'none') AS matched,
  countIf(unmatched_reason = 'no_reference') AS no_reference,
  countIf(unmatched_reason = 'unknown_reference') AS unknown_reference,
  countIf(unmatched_reason = 'before_setup') AS before_setup`;

/** How many payments found their visit, and why the others didn't. */
export async function getRevenueMatching(scope: RevenueScope, query: BASiteQuery): Promise<PaymentMatching> {
  const [row] = await select(safeSql`
    SELECT ${matchingColumns}
    FROM ${await paymentRows(scope, query)}
    WHERE kind = 'payment'
  `);
  return PaymentMatchingSchema.parse(row);
}

// For Settings > Revenue, which is about the connections themselves

export async function getMatchingByConnection(
  siteId: string,
  connections: Pick<PaymentConnection, 'id' | 'productIds'>[],
  since: string,
): Promise<ConnectionMatching[]> {
  const rows = await select(safeSql`
    SELECT connection_id, ${matchingColumns}
    FROM analytics.payments FINAL
    WHERE site_id = ${SQL.String({ siteId })}
      AND (${connectionsSql(connections)})
      AND kind = 'payment'
      AND occurred_at >= ${SQL.DateTime({ since })}
    GROUP BY connection_id
  `);
  return ConnectionMatchingSchema.array().parse(rows);
}

/** The provider's id of the newest payment of a connection. Null when it has none. */
export async function findLatestPaymentId(siteId: string, connectionId: string): Promise<string | null> {
  const rows = (await select(safeSql`
    SELECT entry_id
    FROM analytics.payments
    WHERE site_id = ${SQL.String({ siteId })}
      AND connection_id = ${SQL.String({ connectionId })}
      AND kind = 'payment'
    ORDER BY occurred_at DESC
    LIMIT 1
  `)) as { entry_id: string }[];
  return rows[0]?.entry_id ?? null;
}

/** Every product that was ever paid for, by its latest name. */
export async function getPaidProducts(siteId: string, connectionIds: string[]): Promise<PaidProduct[]> {
  const rows = await select(safeSql`
    SELECT connection_id, product.1 AS id, argMaxIf(product.2, occurred_at, product.2 != '') AS name
    FROM analytics.payments FINAL
    ARRAY JOIN arrayZip(product_ids, product_names) AS product
    WHERE site_id = ${SQL.String({ siteId })}
      AND connection_id IN ${SQL.StringArray({ connectionIds })}
      AND kind = 'payment'
    GROUP BY connection_id, id
    ORDER BY name, id
    LIMIT ${SQL.UInt32({ limit: MAX_GROUPS })}
  `);
  return PaidProductSchema.array().parse(rows);
}

/** Currencies that everything can be converted to, and those that customers paid in. */
export async function getRevenueCurrencies(siteId: string, connectionIds: string[]): Promise<string[]> {
  const rows = (await select(safeSql`
    SELECT currency
    FROM analytics.exchange_rates
    WHERE date = (SELECT max(date) FROM analytics.exchange_rates)
    UNION DISTINCT
    SELECT currency
    FROM analytics.payments
    WHERE site_id = ${SQL.String({ siteId })} AND connection_id IN ${SQL.StringArray({ connectionIds })}
  `)) as { currency: string }[];
  return rows.map(({ currency }) => currency).sort();
}
