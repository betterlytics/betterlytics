import 'server-only';

import { isFeatureEnabled } from '@/lib/feature-flags';
import { findAllPaymentConnections } from '@/repositories/postgres/paymentConnection.repository';
import { updateExchangeRates } from '@/services/payments/exchangeRates.service';
import { exchangeRatesJobDefinition } from '@/worker/jobs/definitions';
import type { Job } from '@/worker/jobs/types';

async function runExchangeRates(): Promise<void> {
  if (!isFeatureEnabled('enableRevenue')) return;
  // An instance without payments has no reason to call anyone
  const connections = await findAllPaymentConnections();
  if (connections.length === 0) return;

  const added = await updateExchangeRates();
  console.info({ job: 'exchange-rates', added });
}

export const exchangeRatesJob: Job = {
  ...exchangeRatesJobDefinition,
  runOnStart: false,
  handler: runExchangeRates,
};
