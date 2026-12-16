import 'server-only';

import { createHash, randomBytes } from 'crypto';
import { getTranslations } from 'next-intl/server';
import type { AuthContext } from '@/entities/auth/authContext.entities';
import {
  heatmapCaptureCutoff,
  type CreateHeatmapCaptureLinkInput,
  type HeatmapCapture,
  type HeatmapCaptureFilter,
} from '@/entities/analytics/heatmapCaptures.entities';
import { env, replayStorage, s3Env } from '@/lib/env';
import { UserException } from '@/lib/exceptions';
import { isFeatureEnabled } from '@/lib/feature-flags';
import { getDashboardCapabilities } from '@/lib/billing/capabilityAccess';
import { heatmapValidator } from '@/lib/billing/validators';
import {
  createHeatmapCaptureLink,
  deleteHeatmapCaptureRow,
  findHeatmapCaptureLocation,
  findHeatmapCapturePaths,
  findHeatmapCaptures,
} from '@/repositories/postgres/heatmapCaptures.repository';
import { captureSnapshotStoreFor } from '@/repositories/heatmapCaptureSnapshots.repository';

export class HeatmapCapturesForbiddenError extends Error {}

function assertMemberContext(ctx: AuthContext): void {
  if (ctx.isDemo) {
    throw new HeatmapCapturesForbiddenError('Heatmap captures are only available to dashboard members');
  }
}

// A snapshot is a copy of a page as an editor saw it, possibly signed in, so public views (the
// demo for non-members) never see captures. On Cloud the demo is our own site, whose captures it shows.
export function canViewHeatmapCaptures(ctx: AuthContext): boolean {
  return !ctx.isDemo || isFeatureEnabled('isCloud');
}

function assertCanViewCaptures(ctx: AuthContext): void {
  if (!canViewHeatmapCaptures(ctx)) {
    throw new HeatmapCapturesForbiddenError('Heatmap captures are only available to dashboard members');
  }
}

function hashCaptureToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// The token travels in the capture page's URL fragment; only its hash is stored. It names the
// dashboard's site, so only pages running this dashboard's tracking script take it up, on any
// host: the editor may walk to the page from another one, or capture a staging copy.
export async function createCaptureLink(ctx: AuthContext, input: CreateHeatmapCaptureLinkInput) {
  assertMemberContext(ctx);
  if (replayStorage === 's3' && (!s3Env.enabled || !s3Env.bucket)) {
    const t = await getTranslations('validation.heatmapCaptures');
    throw new UserException(t('storageNotConfigured'));
  }

  const caps = await getDashboardCapabilities(ctx.dashboardId);
  const validator = await heatmapValidator(caps.heatmaps);
  await validator.pageLimit(input.path, () => findCapturedPages(ctx)).validate();

  const token = `bhc_${ctx.siteId}.${randomBytes(32).toString('base64url')}`;
  const { expiresAt } = await createHeatmapCaptureLink(
    ctx.dashboardId,
    ctx.userId,
    { path: input.path, device: input.device },
    hashCaptureToken(token),
  );
  return { token, expiresAt };
}

function findCapturedPages(ctx: AuthContext): Promise<string[]> {
  return findHeatmapCapturePaths(ctx.dashboardId, heatmapCaptureCutoff(env.REPLAY_RETENTION_DAYS));
}

export async function listCapturedPages(ctx: AuthContext): Promise<string[]> {
  assertMemberContext(ctx);
  return await findCapturedPages(ctx);
}

export async function listCaptures(ctx: AuthContext, filter: HeatmapCaptureFilter): Promise<HeatmapCapture[]> {
  assertCanViewCaptures(ctx);
  const captures = await findHeatmapCaptures(
    ctx.dashboardId,
    filter,
    heatmapCaptureCutoff(env.REPLAY_RETENTION_DAYS),
  );
  return ctx.isDemo ? captures.map((capture) => ({ ...capture, createdById: null })) : captures;
}

export async function openCaptureSnapshot(ctx: AuthContext, captureId: string) {
  assertCanViewCaptures(ctx);
  const location = await findHeatmapCaptureLocation(
    ctx.dashboardId,
    captureId,
    heatmapCaptureCutoff(env.REPLAY_RETENTION_DAYS),
  );
  if (!location) return null;
  return await captureSnapshotStoreFor(location.storage).get(ctx.siteId, location.storageKey);
}

// Only the row: the snapshot stays unreachable in its store until it expires there
export async function deleteCapture(ctx: AuthContext, captureId: string): Promise<void> {
  await deleteHeatmapCaptureRow(ctx.dashboardId, captureId);
}
