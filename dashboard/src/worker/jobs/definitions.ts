import type { JobDefinition } from '@/worker/jobs/types';

export const emailReportsJobDefinition = {
  name: 'email-reports',
  schedule: '0 8-20 * * *',
  retryLimit: 3,
  retryBackoff: true,
  expireInSeconds: 3600,
  policy: 'standard',
  deadLetter: undefined,
} as const satisfies JobDefinition;

// The Rust backend inserts into this queue's tables directly (backend/src/jobqueue/mod.rs),
// so pg-boss is pinned; re-check that insert before bumping it.
export const sendEmailJobDefinition = {
  name: 'send-email',
  schedule: undefined,
  retryLimit: 3,
  retryBackoff: true,
  expireInSeconds: 300,
  policy: 'exclusive',
  deadLetter: undefined,
} as const satisfies JobDefinition;

export const usageThresholdScanJobDefinition = {
  name: 'usage-threshold-scan',
  schedule: '0 8-18/2 * * *',
  retryLimit: 3,
  retryBackoff: true,
  expireInSeconds: 600,
  policy: 'standard',
  deadLetter: undefined,
  saasOnly: true,
} as const satisfies JobDefinition;

export const retentionPurgeJobDefinition = {
  name: 'retention-purge',
  schedule: '0 2 * * 6',
  retryLimit: 2,
  retryBackoff: true,
  expireInSeconds: 600,
  policy: 'exclusive',
  deadLetter: undefined,
} as const satisfies JobDefinition;

export const subscriptionEndingScanJobDefinition = {
  name: 'subscription-ending-scan',
  schedule: '0 10 * * *',
  retryLimit: 3,
  retryBackoff: true,
  expireInSeconds: 600,
  policy: 'exclusive',
  deadLetter: undefined,
  saasOnly: true,
} as const satisfies JobDefinition;

export const onboardingEmailsJobDefinition = {
  name: 'onboarding-emails',
  schedule: '0 * * * *',
  retryLimit: 3,
  retryBackoff: true,
  expireInSeconds: 600,
  policy: 'exclusive',
  deadLetter: undefined,
  saasOnly: true,
} as const satisfies JobDefinition;

export const telemetryPingJobDefinition = {
  name: 'telemetry-ping',
  schedule: '0 * * * *',
  retryLimit: 0,
  retryBackoff: false,
  expireInSeconds: 60,
  policy: 'exclusive',
  deadLetter: undefined,
  selfHostOnly: true,
} as const satisfies JobDefinition;

export const paymentImportScanJobDefinition = {
  name: 'payment-import-scan',
  schedule: '*/5 * * * *',
  retryLimit: 0,
  retryBackoff: false,
  expireInSeconds: 240,
  policy: 'exclusive',
  deadLetter: undefined,
} as const satisfies JobDefinition;

// One per connection, by singletonKey, so a broken or slow one never holds up the others. The scan queues the next try.
// A month of a busy account can take hours, so the heartbeat is what notices a crashed worker
export const paymentImportJobDefinition = {
  name: 'payment-import',
  schedule: undefined,
  retryLimit: 0,
  retryBackoff: false,
  expireInSeconds: 6 * 60 * 60,
  heartbeatSeconds: 60,
  policy: 'exclusive',
  concurrency: 4,
  deadLetter: undefined,
} as const satisfies JobDefinition;

// The European Central Bank sets its rates around 16:00 CET on working days
export const exchangeRatesJobDefinition = {
  name: 'exchange-rates',
  schedule: '40 15 * * *',
  retryLimit: 5,
  retryBackoff: true,
  expireInSeconds: 300,
  policy: 'exclusive',
  deadLetter: undefined,
} as const satisfies JobDefinition;

export const JOB_DEFINITIONS = [
  emailReportsJobDefinition,
  sendEmailJobDefinition,
  usageThresholdScanJobDefinition,
  retentionPurgeJobDefinition,
  subscriptionEndingScanJobDefinition,
  onboardingEmailsJobDefinition,
  telemetryPingJobDefinition,
  paymentImportScanJobDefinition,
  paymentImportJobDefinition,
  exchangeRatesJobDefinition,
] as const;

export type JobName = (typeof JOB_DEFINITIONS)[number]['name'];
