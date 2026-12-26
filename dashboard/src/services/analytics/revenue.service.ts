'server-only';

import type { BASiteQuery } from '@/entities/analytics/analyticsQuery.entities';
import type { ReferrerTableRow } from '@/entities/analytics/referrers.entities';
import type {
  RevenueBySourceRow,
  RevenueScope,
  RevenueTotals,
  UnconvertedRevenueRow,
} from '@/entities/analytics/revenue.entities';
import { IMPORT_STATES, importStateOf, type ImportState } from '@/entities/payments/paymentConnection.entities';
import {
  getRevenueByCampaign,
  getRevenueBySource,
  getUnconvertedRevenue,
  getVisitsByCampaign,
} from '@/repositories/clickhouse/revenue.repository';
import { getReferrerTableDataForSite } from '@/services/analytics/referrers.service';

export { getRevenueTotals, getRevenueTrend } from '@/repositories/clickhouse/revenue.repository';

const MAX_SOURCES = 1000;

type RevenueMetrics = {
  revenue: number;
  new_customers: number;
  /** Null without visits to divide by. */
  revenue_per_visit: number | null;
};
export type RevenueSourceRow = ReferrerTableRow & RevenueMetrics;
export type RevenueCampaignRow = { campaign: string; visits: number } & RevenueMetrics;

type SourceKey = Pick<ReferrerTableRow, 'source_type' | 'source_name' | 'source_url'>;

const sourceKey = (row: SourceKey) => JSON.stringify([row.source_type, row.source_name, row.source_url]);

const toMetrics = (
  { revenue, new_customers, new_revenue }: Pick<RevenueBySourceRow, 'revenue' | 'new_customers' | 'new_revenue'>,
  visits: number,
): RevenueMetrics => ({
  revenue,
  new_customers,
  revenue_per_visit: visits > 0 ? new_revenue / visits : null,
});

/** Referrer table rows with what each source earned. Also has the sources that `others` lists, with their visits. */
async function toSourceRows(
  query: BASiteQuery,
  rows: RevenueBySourceRow[],
  others: RevenueBySourceRow[],
): Promise<RevenueSourceRow[]> {
  const byKey = new Map(rows.map((row) => [sourceKey(row), row]));
  const sources = new Map([...rows, ...others].map((row) => [sourceKey(row), row]));
  if (sources.size === 0) return [];

  const urls = [...new Set([...sources.values()].map(({ source_url }) => source_url))];
  const traffic = new Map(
    (await getReferrerTableDataForSite(query, MAX_SOURCES, urls)).map((row) => [sourceKey(row), row]),
  );

  return [...sources].map(([key, { source_type, source_name, source_url }]) => {
    const visited = traffic.get(key) ?? { visits: 0, bounce_rate: 0, avg_visit_duration: 0 };
    const earned = byKey.get(key) ?? { revenue: 0, new_customers: 0, new_revenue: 0 };
    return { ...visited, source_type, source_name, source_url, ...toMetrics(earned, visited.visits) };
  });
}

/** Both periods list the same sources, so one that stopped earning still shows its fall. */
export async function getRevenueSourceRows(
  scope: RevenueScope,
  main: BASiteQuery,
  compare: BASiteQuery | null,
): Promise<{ data: RevenueSourceRow[]; compare: RevenueSourceRow[] | null }> {
  const [mainRows, compareRows] = await Promise.all([
    getRevenueBySource(scope, main),
    compare ? getRevenueBySource(scope, compare) : null,
  ]);
  const [data, compareData] = await Promise.all([
    toSourceRows(main, mainRows, compareRows ?? []),
    compare && compareRows ? toSourceRows(compare, compareRows, mainRows) : null,
  ]);
  return { data, compare: compareData };
}

export async function getRevenueCampaignRows(
  scope: RevenueScope,
  query: BASiteQuery,
): Promise<RevenueCampaignRow[]> {
  const rows = await getRevenueByCampaign(scope, query);
  const visits = await getVisitsByCampaign(
    query,
    rows.map(({ campaign }) => campaign),
  );
  const visitsOf = new Map(visits.map((row) => [row.campaign, row.visits]));

  return rows.map((row) => {
    const campaignVisits = visitsOf.get(row.campaign) ?? 0;
    return { campaign: row.campaign, visits: campaignVisits, ...toMetrics(row, campaignVisits) };
  });
}

export async function getUnconverted(
  scope: RevenueScope,
  query: BASiteQuery,
  totals: RevenueTotals,
): Promise<UnconvertedRevenueRow[]> {
  return totals.unconverted > 0 ? getUnconvertedRevenue(scope, query) : [];
}

/** The worst of the connections: a broken one must not look like a day without sales. */
export function getImportState({ connections }: RevenueScope): ImportState {
  const states = new Set(connections.map((connection) => importStateOf(connection)));
  return IMPORT_STATES.find((state) => states.has(state)) ?? 'up_to_date';
}
