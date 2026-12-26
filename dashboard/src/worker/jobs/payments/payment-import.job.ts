import 'server-only';

import { importPayments } from '@/services/payments/import.service';
import { paymentImportJobDefinition } from '@/worker/jobs/definitions';
import type { Job } from '@/worker/jobs/types';

export type PaymentImportPayload = { connectionId: string };

export const paymentImportJob: Job<PaymentImportPayload> = {
  ...paymentImportJobDefinition,
  runOnStart: false,
  handler: ({ connectionId }, signal) => importPayments(connectionId, signal),
};
