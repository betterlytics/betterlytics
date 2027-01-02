import { z } from 'zod';
import { createRouter, analyticsProcedure, dashboardProcedure } from '@/trpc/init';
import {
  getCaptureOrigin,
  getHasHeatmapClicks,
  getHeatmapClickAnchorsForPage,
  getHeatmapPagesForSite,
} from '@/services/analytics/clickHeatmap.service';
import { canViewHeatmapOfPage, listViewableHeatmapPages } from '@/services/analytics/heatmapCaptures.service';
import { HeatmapDeviceSchema } from '@/entities/analytics/clickHeatmap.entities';

export const clickHeatmapRouter = createRouter({
  hasData: dashboardProcedure.query(async ({ ctx }) => {
    return getHasHeatmapClicks(ctx.authContext.siteId);
  }),

  pages: analyticsProcedure.query(async ({ ctx }) => {
    const pages = await getHeatmapPagesForSite(ctx.main);
    return await listViewableHeatmapPages(ctx.authContext, pages);
  }),

  captureOrigin: analyticsProcedure.input(z.object({ url: z.string() })).query(async ({ ctx, input }) => {
    if (ctx.authContext.isDemo) return null;
    return getCaptureOrigin(ctx.main, ctx.authContext.dashboardId, ctx.authContext.userId, input.url);
  }),

  anchors: analyticsProcedure
    .input(z.object({ url: z.string(), device: HeatmapDeviceSchema, width: z.number().int().min(1).max(16384) }))
    .query(async ({ ctx, input }) => {
      if (!canViewHeatmapOfPage(ctx.authContext, input.url)) return [];
      return getHeatmapClickAnchorsForPage(ctx.main, input.url, input.device, input.width);
    }),
});
