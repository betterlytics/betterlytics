'server-only';

import type { PaymentConnectionWithSite } from '@/entities/payments/paymentConnection.entities';
import { PAYMENT_PROVIDER_IDS } from '@/entities/payments/payments.entities';
import { deleteConnectionData, findConnectionsWithData } from '@/repositories/clickhouse/payments.repository';
import { findAllPaymentConnections } from '@/repositories/postgres/paymentConnection.repository';
import { paymentConnections, paymentImportDelaySeconds } from '@/services/payments/payments.metrics';
import { enqueueJob } from '@/worker/queue';

const SCAN_INTERVAL_MINUTES = 5;

export async function queuePaymentImport(connectionId: string): Promise<void> {
  await enqueueJob('payment-import', { connectionId }, { singletonKey: connectionId });
}

function measure(connections: PaymentConnectionWithSite[], now: Date): void {
  paymentConnections.reset();
  paymentImportDelaySeconds.reset();

  for (const provider of PAYMENT_PROVIDER_IDS) {
    const working = connections.filter((c) => c.provider === provider && c.status === 'ok');
    const broken = connections.filter((c) => c.provider === provider && c.status !== 'ok');
    const delays = working.map(({ importedUntil }) => (now.getTime() - importedUntil.getTime()) / 1000);

    paymentConnections.set({ provider, status: 'ok' }, working.length);
    paymentConnections.set({ provider, status: 'needs_attention' }, broken.length);
    paymentImportDelaySeconds.set({ provider }, Math.max(0, ...delays));
  }
}

/** Every five minutes: queues an import for each connection, and deletes the payments of those that are gone. */
export async function scanPaymentConnections(now: Date = new Date()): Promise<void> {
  // Read in this order, so a provider that is connected in the meantime is never taken for one that is gone
  const withData = await findConnectionsWithData();
  const connections = await findAllPaymentConnections();
  measure(connections, now);

  // Broken keys are tried once an hour, so a connection recovers by itself when its key works again
  const triesBrokenKeys = now.getUTCMinutes() < SCAN_INTERVAL_MINUTES;
  for (const { id, status } of connections) {
    if (status === 'ok' || triesBrokenKeys) await queuePaymentImport(id);
  }

  // Disconnecting a provider, or deleting a dashboard or an account, only deletes the connection itself. This also
  // cleans up after an import that was still running at that moment.
  const existing = new Set(connections.map(({ id }) => id));
  const orphans = withData.filter(({ id }) => !existing.has(id));
  if (orphans.length > 0) {
    await deleteConnectionData(orphans);
    console.info({ job: 'payment-import-scan', connections: connections.length, deleted: orphans.length });
  }
}
