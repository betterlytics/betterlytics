import { z } from 'zod';

export const HEATMAP_DEVICES = ['desktop', 'tablet', 'mobile'] as const;

export const HeatmapDeviceSchema = z.enum(HEATMAP_DEVICES);

export type HeatmapDevice = z.infer<typeof HeatmapDeviceSchema>;

export const HEATMAP_DEVICE_WIDTHS: Record<HeatmapDevice, number> = {
  desktop: 1440,
  tablet: 768,
  mobile: 390,
};

// Window widths with the scrollbar that each device covers, as the backend buckets them
export const HEATMAP_DEVICE_WINDOW_RANGES: Record<HeatmapDevice, { min: number; max: number }> = {
  desktop: { min: 992, max: Infinity },
  tablet: { min: 576, max: 991 },
  mobile: { min: 1, max: 575 },
};

// A typical window height per device, which captureWindowFeatures opens a tablet or mobile capture
// popup at; a desktop popup fills the editor's screen instead
export const HEATMAP_DEVICE_VIEWPORT_HEIGHTS: Record<HeatmapDevice, number> = {
  desktop: 900,
  tablet: 1024,
  mobile: 844,
};

export const HEATMAP_MAX_PAGE_HEIGHT = 20000;

// Every page is loaded at once and searched in the browser, like filter values
export const HEATMAP_PAGE_LIMIT = 5000;

export const HEATMAP_POINT_CELL_PX = 4;

// Where a click landed inside its element is stored in 5% steps of the element's size
export const HEATMAP_OFFSET_STEPS = 20;

// A page visited in the period, with the devices it has heatmap clicks from in that period
export const HeatmapPageRowSchema = z.object({
  url: z.string(),
  devices: z.array(HeatmapDeviceSchema),
});

export type HeatmapPageRow = z.infer<typeof HeatmapPageRowSchema>;

// A point placed on an element also has the size of the step its offset was stored in, which
// its clicks may lie anywhere within
export const HeatmapClickPointSchema = z.object({
  x: z.coerce.number(),
  y: z.coerce.number(),
  count: z.coerce.number(),
  cellWidth: z.coerce.number().optional(),
  cellHeight: z.coerce.number().optional(),
});

export type HeatmapClickPoint = z.infer<typeof HeatmapClickPointSchema>;

// Clicks grouped by element anchor, with the group's average page position, also as a share of
// the page's height (relY), to tell look-alike elements on the background apart. Clicks on the
// page itself have no element to anchor to and are drawn at that position.
export const HeatmapClickAnchorSchema = z.object({
  selector: z.string(),
  offsetX: z.coerce.number(),
  offsetY: z.coerce.number(),
  x: z.coerce.number(),
  y: z.coerce.number(),
  relY: z.coerce.number(),
  fixed: z.coerce.number().transform((value) => value === 1),
  onPage: z.coerce.number().transform((value) => value === 1),
  count: z.coerce.number(),
});

export type HeatmapClickAnchor = z.infer<typeof HeatmapClickAnchorSchema>;
