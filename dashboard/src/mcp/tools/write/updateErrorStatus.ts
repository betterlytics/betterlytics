import { z } from 'zod';
import { ErrorGroupStatusValueSchema, type ErrorGroupStatusValue } from '@/entities/analytics/errors.entities';
import type { WriteTool } from '@/mcp/tools/write/types';
import { dashboardUrl } from '@/mcp/utils/dashboardUrl';
import { parseToolInput } from '@/mcp/utils/parseToolInput';
import {
  bulkUpsertErrorGroupForSite,
  getErrorGroupStatusesForSite,
  getErrorGroupTimestampsForSite,
} from '@/services/analytics/errors.service';

// One full page of list_errors
const MAX_FINGERPRINTS = 50;
// Fingerprints are 32 hex characters; the bound keeps arbitrary text out of the lookup
const MAX_FINGERPRINT_LENGTH = 64;

const DESCRIPTION =
  "Set the status of one or more error groups: resolved, ignored, or unresolved to reopen them, like the status actions on the dashboard's Errors page. Pass up to 50 fingerprints from list_errors. The tool skips fingerprints the site has no errors for and returns them in not_found, and lists the others by the status they had before in previous_status. It changes only the status and never changes or deletes error events.";

const FINGERPRINTS_DESCRIPTION =
  'Fingerprints of the error groups to change, as returned by list_errors. 1 to 50 per call.';
const STATUS_DESCRIPTION = 'The new status: "resolved", "ignored", or "unresolved" to reopen.';

const UpdateErrorStatusInputSchema = z.object({
  fingerprints: z
    .array(z.string().min(1).max(MAX_FINGERPRINT_LENGTH))
    .min(1)
    .max(MAX_FINGERPRINTS)
    .describe(FINGERPRINTS_DESCRIPTION),
  status: ErrorGroupStatusValueSchema.describe(STATUS_DESCRIPTION),
});

function byStatus(
  fingerprints: string[],
  statuses: Record<string, ErrorGroupStatusValue>,
): Partial<Record<ErrorGroupStatusValue, string[]>> {
  const grouped: Partial<Record<ErrorGroupStatusValue, string[]>> = {};
  for (const fingerprint of fingerprints) (grouped[statuses[fingerprint]!] ??= []).push(fingerprint);
  return grouped;
}

export const UPDATE_ERROR_STATUS_TOOL: WriteTool = {
  name: 'update_error_status',
  title: 'Update error status',
  description: DESCRIPTION,
  inputSchema: UpdateErrorStatusInputSchema,
  scope: 'errors:write',
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  describe: {
    description: DESCRIPTION,
    inputs: [
      { name: 'fingerprints', type: 'string[]', required: true, description: FINGERPRINTS_DESCRIPTION },
      { name: 'status', type: 'string', required: true, description: STATUS_DESCRIPTION },
    ],
  },
  async execute(params, target) {
    const input = parseToolInput(UpdateErrorStatusInputSchema, params);
    const fingerprints = [...new Set(input.fingerprints)];

    // Only fingerprints the site has recorded get a status, so a typo creates no row
    const [{ firstSeenMap }, statuses] = await Promise.all([
      getErrorGroupTimestampsForSite(
        { siteId: target.siteId, dashboardId: target.dashboardId, isDemo: false },
        fingerprints,
      ),
      getErrorGroupStatusesForSite(target.dashboardId, fingerprints),
    ]);
    const recorded = new Set(Object.keys(firstSeenMap));
    const updated = fingerprints.filter((fingerprint) => recorded.has(fingerprint));
    if (updated.length > 0) await bulkUpsertErrorGroupForSite(target.dashboardId, updated, input.status);

    return {
      status: input.status,
      updated,
      previous_status: byStatus(updated, statuses),
      not_found: fingerprints.filter((fingerprint) => !recorded.has(fingerprint)),
      url: dashboardUrl(target.dashboardId, 'errors'),
    };
  },
};
