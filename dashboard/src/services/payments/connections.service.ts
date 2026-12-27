'server-only';

import type {
  PaymentConnection,
  ProviderErrorCode,
  ProviderMode,
} from '@/entities/payments/paymentConnection.entities';
import { PAYMENT_PROVIDER_IDS, type PaymentProviderId } from '@/entities/payments/payments.entities';
import type {
  ConnectProblem,
  ConnectResult,
  PaymentConnectionView,
  ProviderSetup,
  RevenueSettingsView,
} from '@/entities/payments/paymentSettings.entities';
import type { AuthContext } from '@/entities/auth/authContext.entities';
import { canDashboardUseRevenue } from '@/lib/billing/capabilityAccess';
import {
  findLatestPaymentId,
  getMatchingByConnection,
  getPaidProducts,
  getRevenueCurrencies,
} from '@/repositories/clickhouse/revenue.repository';
import {
  createPaymentConnection,
  deletePaymentConnection,
  findPaymentConnection,
  findPaymentConnections,
  updatePaymentConnection,
} from '@/repositories/postgres/paymentConnection.repository';
import { updateSettings } from '@/repositories/postgres/dashboardSettings.repository';
import { getDashboardSettings } from '@/services/dashboard/dashboardSettings.service';
import { encryptCredentials } from '@/services/payments/credentials';
import { queuePaymentImport } from '@/services/payments/importSchedule.service';
import {
  permissionLabels,
  ProviderError,
  type ConnectionCheck,
  type PaymentProvider,
  type ProviderApi,
} from '@/services/payments/provider';
import { createProviderApi } from '@/services/payments/provider-api';
import { PAYMENT_PROVIDERS } from '@/services/payments/providers';
import { toDateTimeString } from '@/utils/dateFormatters';
import { enqueueJob } from '@/worker/queue';

const DAY_MS = 24 * 60 * 60 * 1000;
/** How far back the first import goes when the dashboard keeps its data for longer, or forever. */
const MAX_HISTORY_DAYS = 5 * 365;
/** Settings shows how many payments of the last days found their visit. */
const MATCHING_DAYS = 30;

type Credentials = Record<string, string>;
type TestedCredentials = { mode: ProviderMode; api: ProviderApi; check: ConnectionCheck };

/** What Settings needs to know about the providers. Nothing in here is secret. */
function getProviderSetups(): ProviderSetup[] {
  return PAYMENT_PROVIDER_IDS.map((id) => {
    const { name, credentials, createKey, permissions, checkoutCode, linkParameter } = PAYMENT_PROVIDERS[id];
    return {
      id,
      name,
      createKey,
      permissions: Object.values(permissions),
      fields: Object.entries(credentials).map(([field, { pattern, placeholder }]) => ({
        name: field,
        pattern: pattern.source,
        placeholder,
      })),
      checkoutCode,
      linkParameter,
    };
  });
}

function toView(connection: PaymentConnection): PaymentConnectionView {
  const { id, provider, mode, status, problem, productIds, importedUntil, updatedAt } = connection;
  return {
    id,
    provider,
    mode,
    status,
    problem,
    missingPermissions: permissionLabels(PAYMENT_PROVIDERS[provider], connection.missingPermissions),
    productIds,
    importedUntil,
    updatedAt,
  };
}

export async function getRevenueSettings({
  dashboardId,
  siteId,
}: Pick<AuthContext, 'dashboardId' | 'siteId'>): Promise<RevenueSettingsView> {
  const [connections, settings, isInPlan] = await Promise.all([
    findPaymentConnections(dashboardId),
    getDashboardSettings(dashboardId),
    canDashboardUseRevenue(dashboardId),
  ]);
  const ids = connections.map(({ id }) => id);
  const since = toDateTimeString(new Date(Date.now() - MATCHING_DAYS * DAY_MS));
  const [matching, products, currencies] =
    ids.length > 0
      ? await Promise.all([
          getMatchingByConnection(siteId, connections, since),
          getPaidProducts(siteId, ids),
          getRevenueCurrencies(siteId, ids),
        ])
      : [[], [], []];

  return {
    isInPlan,
    providers: getProviderSetups(),
    connections: connections.map(toView),
    matching,
    products,
    currencies,
    currency: settings.revenueCurrency,
    visibleToMembers: settings.revenueVisibleToMembers,
  };
}

/** Tries the key on the provider before anything is saved, and finds out whether it is a live or a test key. */
async function testCredentials(provider: PaymentProvider, credentials: Credentials): Promise<TestedCredentials> {
  const knownMode = provider.modeOf(credentials);
  const modes: ProviderMode[] = knownMode ? [knownMode] : ['live', 'test'];

  for (const mode of modes) {
    try {
      // Someone is waiting for the answer, so one try has to do
      const api = createProviderApi(provider, credentials, mode, { attempts: 1 });
      return { mode, api, check: await provider.check(api) };
    } catch (error) {
      const isRefused = error instanceof ProviderError && error.code === 'invalid_credentials';
      if (!isRefused || mode === modes.at(-1)) throw error;
    }
  }
  throw new ProviderError('invalid_credentials', 'check');
}

const failure = (problem: ConnectProblem, missingPermissions: string[] = []): ConnectResult => ({
  ok: false,
  problem,
  missingPermissions,
});

async function test(
  providerId: PaymentProviderId,
  credentials: Credentials,
): Promise<Omit<TestedCredentials, 'check'> | { failed: ConnectResult }> {
  const provider = PAYMENT_PROVIDERS[providerId];
  const refused = (code: ProviderErrorCode, permissions: string[]) => ({
    failed: failure(code, permissionLabels(provider, permissions)),
  });
  try {
    const { mode, api, check } = await testCredentials(provider, credentials);
    return check.ok ? { mode, api } : refused('missing_permission', check.missingPermissions);
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    return refused(error.code, error.permissions);
  }
}

const trimmed = (credentials: Credentials): Credentials =>
  Object.fromEntries(Object.entries(credentials).map(([name, value]) => [name, value.trim()]));

export async function connectPaymentProvider(
  dashboardId: string,
  providerId: PaymentProviderId,
  input: Credentials,
): Promise<ConnectResult> {
  const credentials = trimmed(input);
  const tested = await test(providerId, credentials);
  if ('failed' in tested) return tested.failed;
  const { mode } = tested;

  const existing = await findPaymentConnections(dashboardId);
  if (existing.some((connection) => connection.provider === providerId && connection.mode === mode)) {
    return failure('already_connected');
  }

  const { dataRetentionDays } = await getDashboardSettings(dashboardId);
  const historyDays = dataRetentionDays > 0 ? Math.min(dataRetentionDays, MAX_HISTORY_DAYS) : MAX_HISTORY_DAYS;

  const connection = await createPaymentConnection({
    dashboardId,
    provider: providerId,
    mode,
    credentials: encryptCredentials(credentials),
    importedUntil: new Date(Date.now() - historyDays * DAY_MS),
  });

  // So far, test payments decided the currency. The import of the real ones chooses it again
  const wasTesting = existing.length > 0 && existing.every((other) => other.mode === 'test');
  if (mode === 'live' && wasTesting) await updateSettings(dashboardId, { revenueCurrency: null });

  // Both also run on a schedule, so neither is worth failing for
  await Promise.allSettled([queuePaymentImport(connection.id), enqueueJob('exchange-rates')]);
  return { ok: true, connection: toView(connection) };
}

/** For a key that was replaced or lacked a permission. The payments so far, and their visits, stay. */
export async function replacePaymentCredentials(
  { dashboardId, siteId }: Pick<AuthContext, 'dashboardId' | 'siteId'>,
  connectionId: string,
  input: Credentials,
): Promise<ConnectResult> {
  const connection = await findPaymentConnection(dashboardId, connectionId);
  if (!connection) throw new Error('Payment connection not found');

  const credentials = trimmed(input);
  const tested = await test(connection.provider, credentials);
  if ('failed' in tested) return tested.failed;
  if (tested.mode !== connection.mode) return failure('other_mode');

  // The payments of another account would be added to those that are already here
  const paymentId = await findLatestPaymentId(siteId, connection.id);
  if (paymentId && !(await PAYMENT_PROVIDERS[connection.provider].hasPayment(tested.api, paymentId))) {
    return failure('other_account');
  }

  await updatePaymentConnection(connection.id, {
    credentials: encryptCredentials(credentials),
    status: 'ok',
    problem: null,
    missingPermissions: [],
  });
  await Promise.allSettled([queuePaymentImport(connection.id)]);
  return {
    ok: true,
    connection: toView({
      ...connection,
      status: 'ok',
      problem: null,
      missingPermissions: [],
      updatedAt: new Date(),
    }),
  };
}

export async function choosePaymentProducts(
  dashboardId: string,
  connectionId: string,
  productIds: string[],
): Promise<void> {
  const connection = await findPaymentConnection(dashboardId, connectionId);
  if (!connection) throw new Error('Payment connection not found');
  await updatePaymentConnection(connection.id, { productIds });
}

/** Deletes the key at once. The import scan deletes the payments within a few minutes, and reports skip them now. */
export async function disconnectPaymentProvider(dashboardId: string, connectionId: string): Promise<void> {
  await deletePaymentConnection(dashboardId, connectionId);
}
