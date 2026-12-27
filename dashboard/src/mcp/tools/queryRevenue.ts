import type { DashboardRole } from '@prisma/client';
import type { RevenueScope } from '@/entities/analytics/revenue.entities';
import type { ImportState } from '@/entities/payments/paymentConnection.entities';
import { clickhouse } from '@/lib/clickhouse';
import { McpQueryResultSchema, McpQueryRevenueInputSchema } from '@/mcp/entities/mcp.entities';
import { buildRevenueQuery, splitQueryFilters } from '@/mcp/query-builder/revenueBuilder';
import { buildSiteQuery } from '@/mcp/utils/buildSiteQuery';
import { resolveTimeRange } from '@/mcp/utils/resolveTimeRange';
import {
  findOldestCreditedVisit,
  getRevenueMatching,
  getUnconvertedRevenue,
} from '@/repositories/clickhouse/revenue.repository';
import { getImportState } from '@/services/analytics/revenue.service';
import { getRevenueAccess, type RevenueAccess } from '@/services/payments/revenueAccess.service';

type Refusal = Extract<RevenueAccess, { allowed: false }>['reason'];

const REFUSALS: Record<Refusal, string> = {
  turned_off: 'Revenue is not available on this Betterlytics instance.',
  no_permission:
    "You can't see revenue on this dashboard. An owner or admin can show it to all members under Settings > Revenue.",
  plan: "Revenue is not part of this dashboard's plan.",
  not_connected:
    'No payment provider is connected to this dashboard. An owner or admin can connect one under Settings > Revenue.',
};

const CREDIT =
  'A payment counts for the visit that paid. If that visit was direct, it counts for the latest earlier visit that day with a source. Renewals count for the visit of the first payment. So direct often means a customer who came back to pay, and says little about how they first found the site.';

const IMPORT_WARNINGS: Record<ImportState, string | null> = {
  needs_attention:
    "A payment provider's key stopped working, so recent payments are missing. Settings > Revenue says why.",
  delayed: "Payments haven't been updated since last_import, so recent ones are missing.",
  importing: 'Payments are still being imported, so recent ones are missing.',
  up_to_date: null,
};

/** What an assistant has to know to read the numbers right. */
function warnings(scope: RevenueScope, hasFilters: boolean, unconverted: { currency: string; amount: number }[]) {
  const importState = IMPORT_WARNINGS[getImportState(scope)];
  return [
    ...(scope.isTest ? ['These are test payments, not real revenue.'] : []),
    ...(importState ? [importState] : []),
    ...(hasFilters
      ? ['With filters, rows only have payments that were matched to a visit. matching still covers all of them.']
      : []),
    ...unconverted.map(
      ({ currency, amount }) =>
        `${amount} ${currency} is not in any amount, because there is no exchange rate for ${currency}.`,
    ),
  ];
}

export async function executeQueryRevenue(
  rawInput: unknown,
  siteId: string,
  dashboardId: string,
  role: DashboardRole,
) {
  const input = McpQueryRevenueInputSchema.parse(rawInput);
  const access = await getRevenueAccess({ dashboardId, siteId, role, isDemo: false });
  if (!access.allowed) throw new Error(REFUSALS[access.reason]);
  const { scope } = access;

  const timeRange = resolveTimeRange(input);
  const everything = buildSiteQuery({ siteId, timeRange, timezone: input.timezone });
  const { usable, ofVisit } = splitQueryFilters(input);
  const oldestVisit =
    ofVisit.length > 0
      ? await findOldestCreditedVisit(scope, { from: timeRange.startDateTime, to: timeRange.endDateTime })
      : null;
  const { taggedSql, taggedParams } = buildRevenueQuery(input, scope, oldestVisit);

  const [rows, matching, unconverted] = await Promise.all([
    clickhouse.query(taggedSql, { params: taggedParams }).toPromise(),
    getRevenueMatching(scope, everything),
    getUnconvertedRevenue(scope, everything),
  ]);

  const matchable = matching.matched + matching.no_reference + matching.unknown_reference;
  return {
    currency: scope.currency,
    rows: McpQueryResultSchema.parse(rows),
    credit: CREDIT,
    matching: {
      matched_payments: matching.matched,
      not_matched: {
        no_reference: matching.no_reference,
        unknown_reference: matching.unknown_reference,
        from_before_setup: matching.before_setup,
      },
      matched_share_percent: matchable > 0 ? Math.floor((100 * matching.matched) / matchable) : null,
    },
    last_import: new Date(Math.min(...scope.connections.map((c) => c.importedUntil.getTime()))).toISOString(),
    warnings: warnings(scope, usable.length > 0, unconverted),
  };
}
