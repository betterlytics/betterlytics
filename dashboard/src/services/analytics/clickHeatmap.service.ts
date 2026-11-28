import 'server-only';

import {
  getHeatmapClickAnchors,
  getHeatmapPages,
  getMostVisitedHost,
  hasHeatmapClicks,
} from '@/repositories/clickhouse/clickHeatmap.repository';
import { env } from '@/lib/env';
import { findDashboardById } from '@/repositories/postgres/dashboard.repository';
import { findHeatmapCaptureAddressSources } from '@/repositories/postgres/heatmapCaptures.repository';
import { findLatestReplaySnapshot } from '@/repositories/clickhouse/replaySnapshots.repository';
import { isUrlOnDomain } from '@/utils/domainValidation';
import { fillPagePath, pathnameOf } from '@/utils/heatmapPagePath';
import { BASiteQuery } from '@/entities/analytics/analyticsQuery.entities';
import type { HeatmapCaptureAddressSource } from '@/entities/analytics/heatmapCaptures.entities';
import {
  HEATMAP_MAX_PAGE_HEIGHT,
  HEATMAP_PAGE_LIMIT,
  HeatmapBackground,
  HeatmapDevice,
} from '@/entities/analytics/clickHeatmap.entities';

export async function getHasHeatmapClicks(siteId: string): Promise<boolean> {
  return hasHeatmapClicks(siteId);
}

export async function getHeatmapPagesForSite(siteQuery: BASiteQuery) {
  return getHeatmapPages(siteQuery, HEATMAP_PAGE_LIMIT);
}

export async function getHeatmapBackground(
  siteQuery: BASiteQuery,
  url: string,
  device: HeatmapDevice,
): Promise<HeatmapBackground> {
  const snapshot = await findLatestReplaySnapshot(siteQuery, url, device);
  return snapshot ? { kind: 'replay', snapshot } : { kind: 'none' };
}

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$/;

/**
 * Where the capture dialog suggests opening the page: an address captured before, else the page
 * on the host most visitors used, preferring the dashboard's domain, else the domain itself.
 * Pageviews keep no scheme or port, so local hosts get http and everything else https; the
 * editor can change the address.
 */
export async function getCaptureOrigin(siteQuery: BASiteQuery, dashboardId: string, userId: string, url: string) {
  const dashboard = await findDashboardById(dashboardId);
  const [host, ownSources, sources] = await Promise.all([
    getMostVisitedHost(siteQuery, url, dashboard.domain, { anyHost: true }),
    // Fetched apart, so other members' newer captures can't crowd out the editor's own
    findHeatmapCaptureAddressSources(dashboardId, url, userId),
    findHeatmapCaptureAddressSources(dashboardId, url),
  ]);
  const origin = originOf(host ?? dashboard.domain);
  const address = capturedAddress(url, dashboard.domain, userId, [...ownSources, ...sources]) ?? `${origin}${url}`;
  return { origin, domain: dashboard.domain, address };
}

/**
 * The address the page, or a page sharing its wildcards, was captured from on the dashboard's
 * domain, with the wildcards filled in. The editor's own captures go first, since a value such as
 * an account id may only open for whoever captured it, then the one filling the most wildcards,
 * then the newest. Any link holder can upload a snapshot of any host, so an address off the
 * domain is never offered to the next editor along with a fresh link.
 */
function capturedAddress(
  pagePath: string,
  domain: string,
  userId: string,
  sources: HeatmapCaptureAddressSource[],
): string | null {
  let best: { address: string; own: boolean; wildcardsLeft: number } | null = null;
  for (const source of sources) {
    if (!isUrlOnDomain(source.capturedFromUrl, domain)) continue;
    let address = source.capturedFromUrl;
    if (source.path !== pagePath) {
      const path = fillPagePath(pagePath, source.path, source.capturedFromUrl);
      if (!path) continue;
      address = new URL(source.capturedFromUrl).origin + path;
    }
    const own = source.createdById === userId;
    const wildcardsLeft = pathnameOf(address).split('*').length - 1;
    // Sources come newest first, so a later one only wins by being the editor's own or filling more.
    // The editor's own come before everyone's, which repeats them.
    if (!best || (own && !best.own) || (own === best.own && wildcardsLeft < best.wildcardsLeft)) {
      best = { address, own, wildcardsLeft };
    }
  }
  return best?.address ?? null;
}

/** The origin on the dashboard's domain that visitors opened a page on most, or null without any */
export async function getVisitedOrigin(siteQuery: BASiteQuery, dashboardId: string, url: string) {
  const dashboard = await findDashboardById(dashboardId);
  const host = await getMostVisitedHost(siteQuery, url, dashboard.domain);
  return { origin: host ? originOf(host) : null, domain: dashboard.domain };
}

// In development, pages on the dashboard's own host (dashboard tracking) open on its port
function originOf(host: string) {
  const base = new URL(env.PUBLIC_BASE_URL);
  if (env.IS_DEVELOPMENT && host === base.hostname) return base.origin;
  return `${LOCAL_HOST.test(host) ? 'http' : 'https'}://${host}`;
}

export async function getHeatmapClickAnchorsForPage(
  siteQuery: BASiteQuery,
  url: string,
  device: HeatmapDevice,
  width: number,
) {
  return getHeatmapClickAnchors(siteQuery, url, device, width, HEATMAP_MAX_PAGE_HEIGHT);
}
