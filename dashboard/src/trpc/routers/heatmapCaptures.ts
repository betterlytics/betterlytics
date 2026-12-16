import { createRouter, dashboardProcedure, memberDashboardProcedure } from '@/trpc/init';
import { HeatmapCaptureFilterSchema } from '@/entities/analytics/heatmapCaptures.entities';
import {
  canViewHeatmapCaptures,
  listCapturedPages,
  listCaptures,
} from '@/services/analytics/heatmapCaptures.service';

export const heatmapCapturesRouter = createRouter({
  list: dashboardProcedure.input(HeatmapCaptureFilterSchema).query(async ({ ctx, input }) => {
    if (!canViewHeatmapCaptures(ctx.authContext)) return [];
    return await listCaptures(ctx.authContext, { path: input.path, device: input.device });
  }),
  capturedPages: memberDashboardProcedure.query(async ({ ctx }) => {
    return await listCapturedPages(ctx.authContext);
  }),
});
