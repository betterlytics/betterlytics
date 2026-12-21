import prisma from '@/lib/postgres';
import {
  HEATMAP_CAPTURE_LINK_TTL_MS,
  KEPT_HEATMAP_CAPTURES_PER_PAGE_AND_DEVICE,
  MAX_UNUSED_HEATMAP_CAPTURE_LINKS,
  HeatmapCaptureAddressSourceSchema,
  HeatmapCaptureLocationSchema,
  HeatmapCaptureSchema,
  type CreateHeatmapCaptureLinkInput,
  type HeatmapCapture,
  type HeatmapCaptureAddressSource,
  type HeatmapCaptureFilter,
  type HeatmapCaptureLocation,
} from '@/entities/analytics/heatmapCaptures.entities';

// Sweeps every expired link, plus this user's used and surplus links on the dashboard, so a
// user never holds more than a few live links per dashboard.
export async function createHeatmapCaptureLink(
  dashboardId: string,
  createdById: string,
  input: CreateHeatmapCaptureLinkInput,
  tokenHash: string,
): Promise<{ expiresAt: Date }> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + HEATMAP_CAPTURE_LINK_TTL_MS);

  await prisma.$transaction(async (tx) => {
    const kept = await tx.heatmapCaptureLink.findMany({
      where: { dashboardId, createdById, usedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
      take: MAX_UNUSED_HEATMAP_CAPTURE_LINKS - 1,
      select: { id: true },
    });
    await tx.heatmapCaptureLink.deleteMany({
      where: {
        OR: [
          { expiresAt: { lte: now } },
          { dashboardId, createdById, id: { notIn: kept.map((link) => link.id) } },
        ],
      },
    });
    await tx.heatmapCaptureLink.create({
      data: {
        tokenHash,
        dashboardId,
        createdById,
        path: input.path,
        device: input.device,
        expiresAt,
      },
    });
  });

  return { expiresAt };
}

const captureSelect = {
  id: true,
  dashboardId: true,
  path: true,
  device: true,
  viewportWidth: true,
  documentHeight: true,
  sizeBytes: true,
  createdAt: true,
  createdById: true,
  capturedFromUrl: true,
} as const;

/** Newest first, the kept number per page and device; the ones past it wait for the retention purge */
export async function findHeatmapCaptures(
  dashboardId: string,
  filter: HeatmapCaptureFilter,
  createdAfter: Date | undefined,
): Promise<HeatmapCapture[]> {
  const rows = await prisma.heatmapCapture.findMany({
    where: {
      dashboardId,
      path: filter.path,
      device: filter.device,
      createdAt: createdAfter && { gt: createdAfter },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: captureSelect,
  });

  const counts = new Map<string, number>();
  return rows
    .filter((row) => {
      const key = `${row.device} ${row.path}`;
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return count <= KEPT_HEATMAP_CAPTURES_PER_PAGE_AND_DEVICE;
    })
    .map((row) => HeatmapCaptureSchema.parse(row));
}

/** Pages with a capture or a live capture link, which count toward the plan's heatmap pages */
export async function findHeatmapCapturePaths(
  dashboardId: string,
  createdAfter: Date | undefined,
  now = new Date(),
): Promise<string[]> {
  const [captures, links] = await Promise.all([
    prisma.heatmapCapture.findMany({
      where: { dashboardId, createdAt: createdAfter && { gt: createdAfter } },
      distinct: ['path'],
      select: { path: true },
    }),
    prisma.heatmapCaptureLink.findMany({
      where: { dashboardId, usedAt: null, expiresAt: { gt: now } },
      distinct: ['path'],
      select: { path: true },
    }),
  ]);

  return [...new Set([...captures, ...links].map((row) => row.path))];
}

const MAX_ADDRESS_SOURCES = 100;

/**
 * The newest captures, optionally by one member, that can lend a page's capture dialog an address:
 * the page's own and, for a page with wildcards, those of pages starting with the same text up to
 * its first wildcard
 */
export async function findHeatmapCaptureAddressSources(
  dashboardId: string,
  path: string,
  createdAfter: Date | undefined,
  createdById?: string,
): Promise<HeatmapCaptureAddressSource[]> {
  const wildcard = path.indexOf('*');
  const rows = await prisma.heatmapCapture.findMany({
    where: {
      dashboardId,
      createdById,
      path: wildcard === -1 ? path : { startsWith: path.slice(0, wildcard + 1) },
      createdAt: createdAfter && { gt: createdAfter },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: MAX_ADDRESS_SOURCES,
    select: { path: true, capturedFromUrl: true, createdById: true },
  });

  return rows.map((row) => HeatmapCaptureAddressSourceSchema.parse(row));
}

export async function findHeatmapCaptureLocation(
  dashboardId: string,
  captureId: string,
  createdAfter: Date | undefined,
): Promise<HeatmapCaptureLocation | null> {
  const row = await prisma.heatmapCapture.findFirst({
    where: { id: captureId, dashboardId, createdAt: createdAfter && { gt: createdAfter } },
    select: { path: true, capturedFromUrl: true, storage: true, storageKey: true },
  });

  return row ? HeatmapCaptureLocationSchema.parse(row) : null;
}

export async function deleteHeatmapCaptureRow(dashboardId: string, captureId: string): Promise<void> {
  await prisma.heatmapCapture.deleteMany({ where: { id: captureId, dashboardId } });
}

/** Across every dashboard, deleted ones included */
export async function deleteExpiredHeatmapCaptures(cutoff: Date): Promise<number> {
  const { count } = await prisma.heatmapCapture.deleteMany({ where: { createdAt: { lte: cutoff } } });
  return count;
}

/** Across every dashboard, the captures past the kept number per page and device */
export async function deleteSurplusHeatmapCaptures(): Promise<number> {
  return await prisma.$executeRaw`
    DELETE FROM "HeatmapCapture"
    WHERE "id" IN (
      SELECT "id" FROM (
        SELECT "id", ROW_NUMBER() OVER (
          PARTITION BY "dashboardId", "path", "device"
          ORDER BY "createdAt" DESC, "id" DESC
        ) AS "rank"
        FROM "HeatmapCapture"
      ) AS "ranked"
      WHERE "rank" > ${KEPT_HEATMAP_CAPTURES_PER_PAGE_AND_DEVICE}
    )
  `;
}
