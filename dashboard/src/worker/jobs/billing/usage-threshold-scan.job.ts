'server-only';

import type { Job } from '@/worker/jobs/types';
import { usageThresholdScanJobDefinition } from '@/worker/jobs/definitions';
import {
  classifyUsageThreshold,
  getScannableSubscriptions,
  loadUsageForSubscriptions,
  sumUsageForSubscription,
} from '@/services/billing/usage-scan.service';
import { enqueueEmail } from '@/services/email/email.service';
import { createUserRecipientKey } from '@/services/email/recipient-key.service';
import { sharedEmailEnv } from '@/lib/env/shared.env';
import { getPlan } from '@/lib/billing/catalog';
import { usageWindow } from '@/lib/billing/usage-window';

async function runUsageThresholdScan(): Promise<void> {
  const subs = await getScannableSubscriptions();

  if (subs.length === 0) {
    console.info('usage-threshold-scan: no scannable subscriptions');
    return;
  }

  const bySite = await loadUsageForSubscriptions(subs);
  const upgradeUrl = `${sharedEmailEnv.publicBaseUrl}/billing`;
  let enqueued = 0;

  for (const sub of subs) {
    try {
      const window = usageWindow(sub);
      const usage = sumUsageForSubscription(sub, bySite);
      const pct = Math.floor((usage / sub.eventLimit) * 100);
      const kind = classifyUsageThreshold(pct);
      if (!kind) continue;

      await enqueueEmail({
        type: 'usage-alert',
        recipientKey: createUserRecipientKey(sub.userId),
        campaignKey: `usage-alert:${kind}:${window.start.toISOString()}`,
        data: {
          to: sub.userEmail,
          userName: sub.userName,
          currentUsage: usage,
          usageLimit: sub.eventLimit,
          usagePercentage: pct,
          planName: getPlan(sub.planId).name,
          currentPeriodStart: window.start,
          currentPeriodEnd: window.end,
          upgradeUrl,
        },
      });
      enqueued++;
    } catch (err) {
      console.error(`usage-threshold-scan: user ${sub.userId} failed`, err);
    }
  }

  console.info(`usage-threshold-scan: scanned ${subs.length} subs, enqueued ${enqueued} emails`);
}

export const usageThresholdScanJob: Job = {
  ...usageThresholdScanJobDefinition,
  runOnStart: false,
  handler: async () => {
    await runUsageThresholdScan();
  },
};
