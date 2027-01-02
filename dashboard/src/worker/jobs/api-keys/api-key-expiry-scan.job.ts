import 'server-only';

import type { Job } from '@/worker/jobs/types';
import { apiKeyExpiryScanJobDefinition } from '@/worker/jobs/definitions';
import { findDashboardApiKeysExpiringSoon } from '@/repositories/postgres/dashboardApiKey.repository';
import { getDashboardCapabilities } from '@/lib/billing/capabilityAccess';
import { enqueueEmail } from '@/services/email/email.service';
import { createUserRecipientKey } from '@/services/email/recipient-key.service';
import { sharedEmailEnv } from '@/lib/env/shared.env';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOTICE_WINDOW_DAYS = 7;

/** Runs daily over the whole window; the campaign key keeps it to one email per key and person. */
export async function runApiKeyExpiryScan(now: Date = new Date()): Promise<void> {
  const until = new Date(now.getTime() + NOTICE_WINDOW_DAYS * DAY_MS);
  const keys = await findDashboardApiKeysExpiringSoon(now, until);

  let enqueued = 0;
  for (const key of keys) {
    try {
      // Without the API in the plan the key is refused already, so its expiry changes nothing
      const capabilities = await getDashboardCapabilities(key.dashboardId);
      if (!capabilities.statsApi.statsApiEnabled) continue;
    } catch (err) {
      console.error({ job: 'api-key-expiry-scan', keyId: key.id, err });
      continue;
    }

    for (const recipient of key.recipients) {
      try {
        const result = await enqueueEmail({
          type: 'api-key-expiring',
          recipientKey: createUserRecipientKey(recipient.userId),
          campaignKey: `api-key-expiring:${key.id}`,
          data: {
            to: recipient.email,
            userName: recipient.name,
            keyName: key.name,
            keyLastFour: key.lastFour,
            dashboardDomain: key.domain,
            expiresAt: key.expiresAt,
            settingsUrl: `${sharedEmailEnv.publicBaseUrl}/dashboard/${key.dashboardId}/settings/api`,
          },
        });
        if (result === 'enqueued') enqueued++;
      } catch (err) {
        console.error({ job: 'api-key-expiry-scan', keyId: key.id, userId: recipient.userId, err });
      }
    }
  }

  console.info({ job: 'api-key-expiry-scan', keys: keys.length, enqueued });
}

export const apiKeyExpiryScanJob: Job = {
  ...apiKeyExpiryScanJobDefinition,
  runOnStart: false,
  handler: async () => {
    await runApiKeyExpiryScan();
  },
};
