import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { BAAnalyticsQuerySchema, type BASiteQuery } from '@/entities/analytics/analyticsQuery.entities';
import { isUsableFilter } from '@/entities/analytics/filter.entities';
import { REFERRER_TABLE_KEY } from '@/entities/analytics/referrers.entities';
import type { RevenueScope, RevenueTotals } from '@/entities/analytics/revenue.entities';
import { isEndBucketIncomplete, isStartBucketIncomplete } from '@/lib/ba-timerange';
import { toSiteQuery } from '@/lib/toSiteQuery';
import { toAreaChart, toSparklineSeries } from '@/presenters/toAreaChart';
import { toDataTable } from '@/presenters/toDataTable';
import { toPartialPercentageCompare } from '@/presenters/toPartialPercentageCompare';
import {
  getImportState,
  getRevenueCampaignRows,
  getRevenueSourceRows,
  getRevenueTotals,
  getRevenueTrend,
  getUnconverted,
} from '@/services/analytics/revenue.service';
import { getRevenueAccess } from '@/services/payments/revenueAccess.service';
import { createRouter, memberDashboardProcedure } from '@/trpc/init';

/** Every procedure in here reads payments through ctx.scope, which only comes from the access check. */
const revenueProcedure = memberDashboardProcedure
  .input(z.object({ query: BAAnalyticsQuerySchema }))
  .use(async ({ ctx, input, next }) => {
    const access = await getRevenueAccess(ctx.authContext);
    if (!access.allowed) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Revenue is not available on this dashboard' });
    }
    const { main, compare } = toSiteQuery(ctx.authContext.siteId, input.query);
    return next({ ctx: { ...ctx, main, compare, scope: access.scope } });
  });

/** What comes with every report, so nobody mistakes a part of the money for all of it. */
const toNotes = (scope: RevenueScope, { queryFilters }: BASiteQuery, totals: RevenueTotals) => ({
  currency: scope.currency,
  isTest: scope.isTest,
  isFiltered: queryFilters.some(isUsableFilter),
  importState: getImportState(scope),
  revenue: totals.revenue,
  unmatchedRevenue: totals.unmatched_revenue,
  unmatchedPayments: totals.unmatched_payments,
});

export const revenueRouter = createRouter({
  summary: revenueProcedure.query(async ({ ctx }) => {
    const { main, compare, scope } = ctx;
    const [totals, trend, compareTotals, compareTrend] = await Promise.all([
      getRevenueTotals(scope, main),
      getRevenueTrend(scope, main),
      compare && getRevenueTotals(scope, compare),
      compare && getRevenueTrend(scope, compare),
    ]);

    const series = {
      granularity: main.granularity,
      dateRange: { start: main.startDate, end: main.endDate },
      data: trend,
      dataKey: 'revenue' as const,
    };
    return {
      ...toNotes(scope, main, totals),
      refunds: totals.refunds,
      payments: totals.payments,
      newCustomers: totals.new_customers,
      unconverted: await getUnconverted(scope, main, totals),
      change: toPartialPercentageCompare({ data: totals, compare: compareTotals, keys: ['revenue'] }).revenue,
      sparkline: toSparklineSeries(series),
      areaChart: toAreaChart({
        ...series,
        compare: compareTrend,
        compareDateRange: compare ? { start: compare.startDate, end: compare.endDate } : undefined,
        bucketIncomplete:
          main.endDate.getTime() > Date.now() ||
          isEndBucketIncomplete(main.endDate, main.granularity, main.timezone),
        startBucketIncomplete: isStartBucketIncomplete(main.startDate, main.granularity, main.timezone),
      }),
    };
  }),

  sources: revenueProcedure.query(async ({ ctx }) => {
    const { main, compare, scope } = ctx;
    const [totals, rows] = await Promise.all([
      getRevenueTotals(scope, main),
      getRevenueSourceRows(scope, main, compare),
    ]);
    return { ...toNotes(scope, main, totals), rows: toDataTable({ ...rows, categoryKey: REFERRER_TABLE_KEY }) };
  }),

  campaigns: revenueProcedure.query(async ({ ctx }) => {
    // The campaigns page has no filters, so its other numbers ignore them too
    const query = { ...ctx.main, queryFilters: [] };
    const [totals, campaigns] = await Promise.all([
      getRevenueTotals(ctx.scope, query),
      getRevenueCampaignRows(ctx.scope, query),
    ]);
    return { ...toNotes(ctx.scope, query, totals), noCampaignRevenue: totals.no_campaign_revenue, campaigns };
  }),
});
