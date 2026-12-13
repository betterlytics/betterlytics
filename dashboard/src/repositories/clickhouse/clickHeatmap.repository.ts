import { clickhouse } from '@/lib/clickhouse';
import { safeSql } from '@/lib/safe-sql';
import { toDateTimeString } from '@/utils/dateFormatters';
import { BASiteQuery } from '@/entities/analytics/analyticsQuery.entities';
import {
  HEATMAP_DEVICES,
  HEATMAP_OFFSET_STEPS,
  HEATMAP_POINT_CELL_PX,
  HeatmapClickAnchor,
  HeatmapClickAnchorSchema,
  HeatmapDevice,
  HeatmapPageRow,
  HeatmapPageRowSchema,
} from '@/entities/analytics/clickHeatmap.entities';

const MAX_POINTS = 20000;

const HOUR_MS = 60 * 60 * 1000;

// Clicks are stored at the top of their 16 px row and drawn at its middle
const HALF_ROW_PX = 8;

// Page heights are stored rounded up to 100 px; relY divides by the middle of that step so it
// doesn't lean towards the top of the page
const HALF_HEIGHT_STEP_PX = 50;

// Clicks are stored with their time rounded down to the hour, so a period starting inside an hour
// takes that hour's clicks
function clicksFrom(startDate: Date) {
  return toDateTimeString(new Date(Math.floor(startDate.getTime() / HOUR_MS) * HOUR_MS));
}

export async function hasHeatmapClicks(siteId: string): Promise<boolean> {
  const query = safeSql`
    SELECT 1
    FROM analytics.heatmap_clicks
    WHERE site_id = {site_id:String}
    LIMIT 1
  `;

  const result = await clickhouse
    .query(query.taggedSql, { params: { ...query.taggedParams, site_id: siteId } })
    .toPromise();

  return result.length > 0;
}

// Pages visited in the period, most visited first, with the devices each has heatmap clicks from.
// Clicks don't need a pageview, so pages with clicks but no pageview in the period are listed too.
export async function getHeatmapPages(siteQuery: BASiteQuery, limit: number): Promise<HeatmapPageRow[]> {
  const { siteId, startDate, startDateTime, endDateTime } = siteQuery;

  const query = safeSql`
    SELECT url, groupUniqArrayIf(device, device != '') AS devices
    FROM (
      SELECT url, '' AS device, count() AS views
      FROM analytics.events
      WHERE site_id = {site_id:String}
        AND event_type = 'pageview'
        AND timestamp BETWEEN {start_date:DateTime} AND {end_date:DateTime}
      GROUP BY url
      UNION ALL
      SELECT url, toString(device) AS device, 0 AS views
      FROM analytics.heatmap_clicks
      WHERE site_id = {site_id:String}
        AND device IN {devices:Array(String)}
        AND timestamp BETWEEN {clicks_from:DateTime} AND {end_date:DateTime}
      GROUP BY url, device
    )
    GROUP BY url
    ORDER BY sum(views) DESC, url ASC
    LIMIT {limit:UInt32}
  `;

  const rows = await clickhouse
    .query(query.taggedSql, {
      params: {
        ...query.taggedParams,
        site_id: siteId,
        devices: HEATMAP_DEVICES,
        start_date: startDateTime,
        clicks_from: clicksFrom(startDate),
        end_date: endDateTime,
        limit,
      },
    })
    .toPromise();

  return rows.map((row) => HeatmapPageRowSchema.parse(row));
}

// Offsets are rounded to 5% of the element so clicks from different window widths share a
// row; the group's average page position tells look-alike elements on the background apart. 5%
// of the whole page is too coarse, so clicks on the page itself (html or body, always a selector
// of one part) are grouped by page position instead.
export async function getHeatmapClickAnchors(
  siteQuery: BASiteQuery,
  url: string,
  device: HeatmapDevice,
  width: number,
  maxHeight: number,
): Promise<HeatmapClickAnchor[]> {
  const { siteId, startDate, endDateTime } = siteQuery;

  const query = safeSql`
    SELECT
      anchor AS selector,
      offsetX,
      offsetY,
      round(avg(scaledX)) AS x,
      round(avg(page_y)) + {half_row:UInt32} AS y,
      round(avg((page_y + {half_row:UInt32}) / greatest(document_height - {half_height_step:UInt32}, 1)), 4) AS relY,
      fixed,
      onPage,
      count() AS count
    FROM (
      SELECT
        (match(selector, '^(html|body)([.#]|$)') AND position(selector, ' > ') = 0) AS onPage,
        if(onPage, '', selector) AS anchor,
        if(onPage, 0, round(offset_x * {offset_steps:UInt32}) / {offset_steps:UInt32}) AS offsetX,
        if(onPage, 0, round(offset_y * {offset_steps:UInt32}) / {offset_steps:UInt32}) AS offsetY,
        page_x * {width:UInt32} / greatest(viewport_width, 1) AS scaledX,
        page_y,
        document_height,
        if(onPage, intDiv(toUInt32(round(scaledX)), {cell:UInt32}), 0) AS cellX,
        if(onPage, intDiv(page_y, {cell:UInt32}), 0) AS cellY,
        toUInt8(is_fixed) AS fixed
      FROM analytics.heatmap_clicks
      WHERE site_id = {site_id:String}
        AND device = {device:String}
        AND url = {url:String}
        AND timestamp BETWEEN {start_date:DateTime} AND {end_date:DateTime}
        AND page_y < {max_height:UInt32}
    )
    GROUP BY selector, offsetX, offsetY, cellX, cellY, fixed, onPage
    ORDER BY count DESC
    LIMIT {limit:UInt32}
  `;

  const rows = await clickhouse
    .query(query.taggedSql, {
      params: {
        ...query.taggedParams,
        site_id: siteId,
        device,
        url,
        width,
        cell: HEATMAP_POINT_CELL_PX,
        offset_steps: HEATMAP_OFFSET_STEPS,
        half_row: HALF_ROW_PX,
        half_height_step: HALF_HEIGHT_STEP_PX,
        max_height: maxHeight,
        start_date: clicksFrom(startDate),
        end_date: endDateTime,
        limit: MAX_POINTS,
      },
    })
    .toPromise();

  return rows.map((row) => HeatmapClickAnchorSchema.parse(row));
}

// The host visitors opened a page on most, preferring hosts on the dashboard's domain. Pageviews
// keep the host, heatmap clicks don't. Any host can be sent in a pageview, so a host off the
// domain is only picked when no host on it has pageviews of the page. Pageviews from an IP
// address are stored with the host "unknown".
export async function getMostVisitedHost(
  siteQuery: BASiteQuery,
  url: string,
  dashboardDomain: string,
): Promise<string | null> {
  const { siteId, startDateTime, endDateTime } = siteQuery;
  const domain = dashboardDomain.toLowerCase();

  const query = safeSql`
    SELECT domain
    FROM analytics.events
    WHERE site_id = {site_id:String}
      AND event_type = 'pageview'
      AND url = {url:String}
      AND domain NOT IN ('', 'unknown')
      AND timestamp BETWEEN {start_date:DateTime} AND {end_date:DateTime}
    GROUP BY domain
    ORDER BY (domain = {dashboard_domain:String} OR endsWith(domain, {dot_domain:String})) DESC, count() DESC
    LIMIT 1
  `;

  const rows = (await clickhouse
    .query(query.taggedSql, {
      params: {
        ...query.taggedParams,
        site_id: siteId,
        url,
        dashboard_domain: domain,
        dot_domain: `.${domain}`,
        start_date: startDateTime,
        end_date: endDateTime,
      },
    })
    .toPromise()) as { domain: string }[];

  return rows[0]?.domain ?? null;
}
