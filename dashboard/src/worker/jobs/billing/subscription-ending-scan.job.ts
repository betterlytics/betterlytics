import 'server-only';

import type { Job } from '@/worker/jobs/types';
import { subscriptionEndingScanJobDefinition } from '@/worker/jobs/definitions';
import {
  findSubscriptionsEndingSoon,
  findYearlySubscriptionsRenewingSoon,
} from '@/repositories/postgres/subscription.repository';
import { findOwnedDashboardDomainsExceedingRetention } from '@/repositories/postgres/dashboardSettings.repository';
import { enqueueEmail } from '@/services/email/email.service';
import { createUserRecipientKey } from '@/services/email/recipient-key.service';
import { sharedEmailEnv } from '@/lib/env/shared.env';
import { type SubscriptionEndingSoonCandidate } from '@/entities/billing/billing.entities';
import { freePlan, freeSubscriptionDefaults, getPlan } from '@/lib/billing/catalog';
import { activeDiscount, applyPercentOff } from '@/lib/billing/discount';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOTICE_WINDOW_DAYS = 7;
// California's auto-renewal law wants yearly renewals announced 15-45 days ahead
const RENEWAL_NOTICE_DAYS = 30;
const FREE_EVENT_LIMIT = freeSubscriptionDefaults().eventLimit;
const FREE_RETENTION_DAYS = freePlan().capabilities.dataRetention.maxDataRetentionDays;

async function enqueueSubscriptionEndingSoon(candidate: SubscriptionEndingSoonCandidate): Promise<void> {
  const affectedDashboards = await findOwnedDashboardDomainsExceedingRetention(
    candidate.userId,
    FREE_RETENTION_DAYS,
  );

  await enqueueEmail({
    type: 'subscription-ending-soon',
    recipientKey: createUserRecipientKey(candidate.userId),
    campaignKey: `subscription-ending-soon:${candidate.currentPeriodEnd.toISOString()}`,
    data: {
      to: candidate.userEmail,
      userName: candidate.userName,
      periodEnd: candidate.currentPeriodEnd,
      billingUrl: `${sharedEmailEnv.publicBaseUrl}/billing`,
      freeEventLimit: FREE_EVENT_LIMIT,
      freeRetentionDays: FREE_RETENTION_DAYS,
      affectedDashboards,
    },
  });
}

async function runSubscriptionEndingScan(): Promise<void> {
  const endingBefore = new Date(Date.now() + NOTICE_WINDOW_DAYS * DAY_MS);
  const candidates = await findSubscriptionsEndingSoon(endingBefore);
  if (candidates.length === 0) {
    console.info({ job: 'subscription-ending-scan', candidates: 0 });
    return;
  }

  let enqueued = 0;
  for (const candidate of candidates) {
    try {
      await enqueueSubscriptionEndingSoon(candidate);
      enqueued++;
    } catch (err) {
      console.error({ job: 'subscription-ending-scan', userId: candidate.userId, err });
    }
  }

  console.info({ job: 'subscription-ending-scan', candidates: candidates.length, enqueued });
}

export async function runRenewalReminderScan(now: Date = new Date()): Promise<void> {
  const until = new Date(now.getTime() + RENEWAL_NOTICE_DAYS * DAY_MS);
  const candidates = await findYearlySubscriptionsRenewingSoon(now, until);

  let enqueued = 0;
  for (const candidate of candidates) {
    try {
      const discount = activeDiscount(candidate, candidate.currentPeriodEnd);
      await enqueueEmail({
        type: 'subscription-renewal-reminder',
        recipientKey: createUserRecipientKey(candidate.userId),
        campaignKey: `subscription-renewal-reminder:${candidate.currentPeriodEnd.toISOString()}`,
        data: {
          to: candidate.userEmail,
          userName: candidate.userName,
          planName: getPlan(candidate.planId).name,
          renewalDate: candidate.currentPeriodEnd,
          amount: discount ? applyPercentOff(candidate.price, discount.percentOff) : candidate.price,
          currency: candidate.currency,
          billingUrl: `${sharedEmailEnv.publicBaseUrl}/billing`,
        },
      });
      enqueued++;
    } catch (err) {
      console.error({ job: 'subscription-ending-scan', userId: candidate.userId, err });
    }
  }

  console.info({ job: 'subscription-ending-scan', renewalReminders: candidates.length, enqueued });
}

export const subscriptionEndingScanJob: Job = {
  ...subscriptionEndingScanJobDefinition,
  runOnStart: false,
  handler: async () => {
    await runSubscriptionEndingScan();
    await runRenewalReminderScan();
  },
};
