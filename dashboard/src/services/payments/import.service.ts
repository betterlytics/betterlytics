'server-only';

import type { PaymentConnectionWithSite } from '@/entities/payments/paymentConnection.entities';
import {
  PaymentChangeSchema,
  type PaymentChange,
  type PaymentReceived,
} from '@/entities/payments/payments.entities';
import type { PaymentRow, PaymentSourceRow } from '@/entities/payments/paymentRows.entities';
import {
  findMainCurrency,
  findPayments,
  findPaymentSources,
  findUnresolvedPayments,
  findUnresolvedSources,
  findVisitCandidates,
  findVisitRefOrigins,
  savePayments,
  savePaymentSources,
} from '@/repositories/clickhouse/payments.repository';
import {
  findPaymentConnectionForImport,
  findPaymentScopes,
  updatePaymentConnection,
} from '@/repositories/postgres/paymentConnection.repository';
import { updateSettings } from '@/repositories/postgres/dashboardSettings.repository';
import { decryptCredentials } from '@/services/payments/credentials';
import { matchPayments, sourceKey, type KnownPayments } from '@/services/payments/matching';
import { notifyConnectionProblem } from '@/services/payments/notifyConnectionProblem';
import { paymentChangesTotal } from '@/services/payments/payments.metrics';
import { ProviderError, type ProviderApi, type ReadWindow } from '@/services/payments/provider';
import { createProviderApi } from '@/services/payments/provider-api';
import { PAYMENT_PROVIDERS } from '@/services/payments/providers';
import { creditVisits, type VisitCredit } from '@/services/payments/visitCredit';
import { toDateTimeString } from '@/utils/dateFormatters';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Changes can show up a little late at the provider. Rows replace themselves, so reading some twice is harmless. */
const OVERLAP_MS = 10 * MINUTE_MS;
const MAX_WINDOW_MS = 30 * DAY_MS;
/** A long first import goes on in the next run, so it never holds up the others for long. */
const TIME_BUDGET_MS = 4 * MINUTE_MS;

/** A reference can arrive after its payment, when the backend was behind. */
const RETRY_DAYS = 3;
const MAX_RETRIES_PER_RUN = 500;

const idsOf = <T>(changes: T[], id: (change: T) => string | null) => changes.map(id).filter((v) => v !== null);

async function lookUpVisits(siteId: string, refs: string[]): Promise<Map<string, VisitCredit>> {
  if (refs.length === 0) return new Map();
  const origins = await findVisitRefOrigins(siteId, refs);
  if (origins.length === 0) return new Map();
  return creditVisits(origins, await findVisitCandidates(siteId, origins));
}

async function lookUpKnown(
  connection: PaymentConnectionWithSite,
  changes: PaymentChange[],
): Promise<KnownPayments> {
  const linked = changes.filter((change) => change.type === 'checkout' || change.type === 'payment');
  const entryIds = changes.flatMap((change) => {
    if (change.type === 'checkout') return [];
    return change.type === 'payment' ? [change.entryId] : [change.entryId, change.paymentId];
  });

  const [visits, subscriptions, customers, payments] = await Promise.all([
    lookUpVisits(
      connection.siteId,
      idsOf(linked, (change) => change.visitRef),
    ),
    findPaymentSources(
      connection,
      'subscription',
      idsOf(linked, (change) => change.subscriptionId),
    ),
    findPaymentSources(
      connection,
      'customer',
      idsOf(linked, (change) => change.customerId),
    ),
    findPayments(connection, entryIds),
  ]);

  return {
    visits,
    sources: new Map(
      [...subscriptions, ...customers].map((source) => [sourceKey(source.id_type, source.provider_id), source]),
    ),
    payments: new Map(payments.map((payment) => [payment.entry_id, payment])),
  };
}

/** Matches changes to visits and saves them. Saving the same ones again changes nothing. Returns the new rows. */
async function saveChanges(
  connection: PaymentConnectionWithSite,
  changes: PaymentChange[],
): Promise<PaymentRow[]> {
  if (changes.length === 0) return [];
  const known = await lookUpKnown(connection, changes);
  const { payments, sources } = matchPayments(changes, known, connection, new Date());

  // Sources first: if saving stops halfway, the payments are read again and find them
  await savePaymentSources(sources);
  await savePayments(payments);
  return payments.filter((row) => !known.payments.has(row.entry_id));
}

/** The change a saved payment came from. */
function toChange(row: PaymentRow): PaymentChange {
  const money = {
    entryId: row.entry_id,
    at: new Date(`${row.occurred_at.replace(' ', 'T')}Z`),
    amount: row.amount,
    currency: row.currency,
  };
  if (row.kind !== 'payment') return { type: row.kind, ...money, paymentId: row.payment_id };
  return {
    type: 'payment',
    ...money,
    billing: row.billing,
    visitRef: row.visit_ref || null,
    customerId: row.customer_id || null,
    subscriptionId: row.subscription_id || null,
    products: row.product_ids.map((id, index) => ({ id, name: row.product_names[index] ?? '' })),
  } satisfies PaymentReceived;
}

/** The checkout a saved source came from. */
function toCheckout(row: PaymentSourceRow): PaymentChange {
  return {
    type: 'checkout',
    at: new Date(row.version),
    visitRef: row.visit_ref || null,
    customerId: row.id_type === 'customer' ? row.provider_id : null,
    subscriptionId: row.id_type === 'subscription' ? row.provider_id : null,
  };
}

/** Looks once more for the visits of recent checkouts and payments whose reference wasn't known yet. */
async function retryUnresolved(connection: PaymentConnectionWithSite, now: Date): Promise<void> {
  const since = toDateTimeString(new Date(now.getTime() - RETRY_DAYS * DAY_MS));
  const [payments, sources] = await Promise.all([
    findUnresolvedPayments(connection, since, MAX_RETRIES_PER_RUN),
    findUnresolvedSources(connection, since, MAX_RETRIES_PER_RUN),
  ]);
  const refs = [...payments, ...sources].map((row) => row.visit_ref).filter(Boolean);
  if (refs.length === 0) return;

  const origins = await findVisitRefOrigins(connection.siteId, refs);
  if (origins.length > 0) await saveChanges(connection, [...sources.map(toCheckout), ...payments.map(toChange)]);
}

/** Imports everything that changed between two moments. */
async function importWindow(
  connection: PaymentConnectionWithSite,
  api: ProviderApi,
  window: ReadWindow,
): Promise<void> {
  const changes: PaymentChange[] = [];
  for await (const change of PAYMENT_PROVIDERS[connection.provider].read(api, window)) {
    const parsed = PaymentChangeSchema.safeParse(change);
    // Zod's own message could quote what the provider sent
    if (!parsed.success) throw new ProviderError('unexpected_response', 'shared_format');
    changes.push(parsed.data);
  }

  for (const { provider, kind, matched_by } of await saveChanges(connection, changes)) {
    paymentChangesTotal.inc({ provider, type: kind, matched_by });
  }
}

/**
 * Brings one connection up to date. Progress is saved after every window, so an import that is stopped
 * goes on where it was, and a server that was off for a week catches up by itself.
 */
export async function importPayments(connectionId: string, signal?: AbortSignal): Promise<void> {
  const connection = await findPaymentConnectionForImport(connectionId);
  if (!connection) return; // Deleted since the import was queued

  const now = new Date();
  const deadline = Date.now() + TIME_BUDGET_MS;

  try {
    const api = createProviderApi(
      PAYMENT_PROVIDERS[connection.provider],
      decryptCredentials(connection.credentials),
      connection.mode,
      { signal },
    );

    await retryUnresolved(connection, now);

    let { importedUntil } = connection;
    while (importedUntil < now && Date.now() < deadline) {
      const from = new Date(importedUntil.getTime() - OVERLAP_MS);
      const to = new Date(Math.min(importedUntil.getTime() + MAX_WINDOW_MS, now.getTime()));
      await importWindow(connection, api, { from, to });

      importedUntil = to;
      const isStillConnected = await updatePaymentConnection(connection.id, {
        importedUntil,
        status: 'ok',
        problem: null,
        missingPermissions: [],
      });
      if (!isStillConnected) return;
    }

    if (importedUntil >= now) await chooseCurrency(connection);
  } catch (error) {
    // Anything else is tried again with the next scan
    if (!(error instanceof ProviderError) || !error.needsCustomer) throw error;

    // Someone may have replaced the key while this import was still using the old one
    const latest = await findPaymentConnectionForImport(connection.id);
    if (latest?.credentials.encrypted !== connection.credentials.encrypted) return;

    await updatePaymentConnection(connection.id, {
      status: 'needs_attention',
      problem: error.code,
      missingPermissions: error.permissions,
    });
    if (connection.status === 'ok') await notifyConnectionProblem(connection, error);
  }
}

/** Reports start in the currency most payments are in. Settings can change it at any time. */
async function chooseCurrency(connection: PaymentConnectionWithSite): Promise<void> {
  if (connection.revenueCurrency) return;
  if (connection.mode === 'test') {
    // Reports leave test payments out as soon as there is a live connection
    const connections = await findPaymentScopes(connection.dashboardId);
    if (connections.some(({ mode }) => mode === 'live')) return;
  }
  const revenueCurrency = await findMainCurrency(connection.siteId, [connection.id]);
  if (revenueCurrency) await updateSettings(connection.dashboardId, { revenueCurrency });
}
