import 'server-only';

import { isFeatureEnabled } from '@/lib/feature-flags';
import { deletePaymentsOfGoneConnections, queueDueImports } from '@/services/payments/importSchedule.service';
import { paymentImportScanJobDefinition } from '@/worker/jobs/definitions';
import type { Job } from '@/worker/jobs/types';

export const paymentImportScanJob: Job = {
  ...paymentImportScanJobDefinition,
  runOnStart: false,
  handler: async () => {
    if (isFeatureEnabled('enableRevenue')) await queueDueImports();
    // A dashboard can also be deleted after revenue was switched off
    await deletePaymentsOfGoneConnections();
  },
};
