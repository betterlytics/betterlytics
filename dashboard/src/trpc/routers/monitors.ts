import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { createRouter, dashboardProcedure, memberDashboardProcedure } from '@/trpc/init';
import {
  getMonitorChecksWithStatus,
  getMonitorCheck,
  fetchMonitorMetrics,
  fetchRecentMonitorResults,
  fetchMonitorIncidentSegments,
  fetchLatestMonitorTlsResult,
  fetchMonitorDailyUptime,
  getMonitorDeletionImpact,
} from '@/services/analytics/monitoring.service';
import { getDashboardAlerts } from '@/services/analytics/dashboardAlerts.service';
import { toMonitorUptimePresentation } from '@/presenters/toMonitorUptimeDays';
import { BATimeZone } from '@/entities/analytics/analyticsQuery.entities';

export const monitorsRouter = createRouter({
  list: dashboardProcedure
    .input(z.object({ timezone: BATimeZone }))
    .query(async ({ ctx, input }) => {
      return await getMonitorChecksWithStatus(ctx.authContext.dashboardId, ctx.authContext.siteId, input.timezone);
    }),

  get: dashboardProcedure
    .input(z.object({ monitorId: z.string() }))
    .query(async ({ ctx, input }) => {
      return await getMonitorCheck(ctx.authContext.dashboardId, input.monitorId);
    }),

  metrics: dashboardProcedure
    .input(z.object({ monitorId: z.string(), timezone: BATimeZone }))
    .query(async ({ ctx, input }) => {
      return await fetchMonitorMetrics(ctx.authContext.dashboardId, input.monitorId, ctx.authContext.siteId, input.timezone);
    }),

  recentResults: dashboardProcedure
    .input(z.object({ monitorId: z.string(), errorsOnly: z.boolean() }))
    .query(async ({ ctx, input }) => {
      return await fetchRecentMonitorResults(input.monitorId, ctx.authContext.siteId, 10, input.errorsOnly);
    }),

  incidents: dashboardProcedure
    .input(z.object({ monitorId: z.string() }))
    .query(async ({ ctx, input }) => {
      return await fetchMonitorIncidentSegments(input.monitorId, ctx.authContext.siteId);
    }),

  latestTls: dashboardProcedure
    .input(z.object({ monitorId: z.string() }))
    .query(async ({ ctx, input }) => {
      return await fetchLatestMonitorTlsResult(input.monitorId, ctx.authContext.siteId);
    }),

  activeAlerts: dashboardProcedure.query(async ({ ctx }) => {
    if (ctx.authContext.isDemo) return { hasDownMonitors: false };
    return await getDashboardAlerts(ctx.authContext.dashboardId, ctx.authContext.siteId);
  }),

  uptime: dashboardProcedure
    .input(z.object({ monitorId: z.string(), timezone: BATimeZone, days: z.number().optional().default(180) }))
    .query(async ({ ctx, input }) => {
      const rows = await fetchMonitorDailyUptime(input.monitorId, ctx.authContext.dashboardId, ctx.authContext.siteId, input.timezone, input.days);
      return toMonitorUptimePresentation(rows, input.timezone, input.days);
    }),

  // Same access as deleting a monitor, which viewers and public views can't do
  deletionImpact: memberDashboardProcedure
    .input(z.object({ monitorId: z.string() }))
    .query(async ({ ctx, input }) => {
      if (ctx.authContext.role === 'viewer') {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'You do not have permission to perform this action' });
      }
      return await getMonitorDeletionImpact(ctx.authContext.dashboardId, input.monitorId);
    }),
});
