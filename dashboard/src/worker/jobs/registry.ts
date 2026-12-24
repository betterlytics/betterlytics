import { emailReportsJob } from '@/worker/jobs/reports/email-reports.job';
import { sendEmailJob } from '@/worker/jobs/email/send-email.job';
import { usageThresholdScanJob } from '@/worker/jobs/billing/usage-threshold-scan.job';
import { subscriptionEndingScanJob } from '@/worker/jobs/billing/subscription-ending-scan.job';
import { onboardingEmailsJob } from '@/worker/jobs/onboarding/onboarding-emails.job';
import { retentionPurgeJob } from './data-retention/retention-purge.job';
import { mcpAuditLogPruneJob } from '@/worker/jobs/data-retention/mcp-audit-log-prune.job';
import { telemetryPingJob } from '@/worker/jobs/system/telemetry-ping.job';

export const JOB_REGISTRY = [
  emailReportsJob,
  sendEmailJob,
  usageThresholdScanJob,
  subscriptionEndingScanJob,
  retentionPurgeJob,
  mcpAuditLogPruneJob,
  onboardingEmailsJob,
  telemetryPingJob,
];
