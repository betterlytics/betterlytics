import type { ReferrerTableKey, ReferrerTableRow } from '@/entities/analytics/referrers.entities';
import type { ToDataTable } from '@/presenters/toDataTable';
import type { BARouterOutputs } from '@/trpc/client';

type TrafficRow = ToDataTable<ReferrerTableKey, ReferrerTableRow>;
type RevenueRow = BARouterOutputs['revenue']['sources']['rows'][number];
type Earned = Pick<RevenueRow['current'], 'revenue' | 'new_customers' | 'revenue_per_visit'>;
export type ReferrerRow = ToDataTable<ReferrerTableKey, ReferrerTableRow & Earned>;

const NOTHING: Earned = { revenue: 0, new_customers: 0, revenue_per_visit: 0 };

const keyOf = ({ source_type, source_name, source_url }: TrafficRow | RevenueRow) =>
  JSON.stringify([source_type, source_name, source_url]);

const earnedIn = ({ revenue, new_customers, revenue_per_visit }: Earned): Earned => ({
  revenue,
  new_customers,
  revenue_per_visit,
});

/** Adds what each source earned. Sources with revenue that aren't among the most visited come after the others. */
export function withRevenue(rows: TrafficRow[], revenueRows: RevenueRow[] = []): ReferrerRow[] {
  const revenueOf = new Map(revenueRows.map((row) => [keyOf(row), row]));

  const listed = rows.map((row): ReferrerRow => {
    const key = keyOf(row);
    const { current = NOTHING, compare = NOTHING, change = NOTHING } = revenueOf.get(key) ?? {};
    revenueOf.delete(key);
    return {
      ...row,
      current: { ...row.current, ...earnedIn(current) },
      compare: row.compare && { ...row.compare, ...earnedIn(compare) },
      change: row.change && { ...row.change, ...earnedIn(change) },
    };
  });

  return [...listed, ...[...revenueOf.values()].filter(({ current }) => current.revenue !== 0)];
}
