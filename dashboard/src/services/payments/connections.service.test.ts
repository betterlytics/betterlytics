import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  PaymentConnectionCreate,
  PaymentConnectionUpdate,
} from '@/entities/payments/paymentConnection.entities';
import { polarServer } from './providers/testing/polar.fixture';
import { stripeServer } from './providers/testing/stripe.fixture';

const mocks = vi.hoisted(() => ({
  connections: [] as Record<string, unknown>[],
  dataRetentionDays: 365,
  enqueueJob: vi.fn(),
  updateSettings: vi.fn(),
  getMatchingByConnection: vi.fn(async () => []),
  latestPaymentId: null as string | null,
}));

vi.mock('@/repositories/postgres/paymentConnection.repository', () => ({
  findPaymentConnections: async () => [...mocks.connections],
  findPaymentConnection: async (_dashboardId: string, id: string) =>
    mocks.connections.find((connection) => connection.id === id) ?? null,
  createPaymentConnection: async (data: PaymentConnectionCreate) => {
    const connection = {
      ...data,
      id: `connection-${mocks.connections.length + 1}`,
      productIds: [],
      status: 'ok',
      problem: null,
      missingPermissions: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mocks.connections.push(connection);
    return connection;
  },
  updatePaymentConnection: async (id: string, update: PaymentConnectionUpdate) => {
    Object.assign(
      mocks.connections.find((connection) => connection.id === id)!,
      update,
    );
    return true;
  },
  deletePaymentConnection: vi.fn(),
}));
vi.mock('@/repositories/clickhouse/revenue.repository', () => ({
  findLatestPaymentId: async () => mocks.latestPaymentId,
  getMatchingByConnection: mocks.getMatchingByConnection,
  getPaidProducts: async () => [],
  getRevenueCurrencies: async () => ['EUR', 'USD'],
}));
vi.mock('@/repositories/postgres/dashboardSettings.repository', () => ({ updateSettings: mocks.updateSettings }));
vi.mock('@/services/dashboard/dashboardSettings.service', () => ({
  getDashboardSettings: async () => ({
    dataRetentionDays: mocks.dataRetentionDays,
    revenueCurrency: 'EUR',
    revenueVisibleToMembers: false,
  }),
}));
vi.mock('@/lib/billing/capabilityAccess', () => ({ canDashboardUseRevenue: async () => true }));
vi.mock('@/services/payments/credentials', () => ({
  encryptCredentials: (credentials: object) => ({ encrypted: `sealed(${Object.keys(credentials)})` }),
}));
vi.mock('@/services/payments/importSchedule.service', () => ({
  queuePaymentImport: (id: string) => mocks.enqueueJob('payment-import', id),
}));
vi.mock('@/worker/queue', () => ({ enqueueJob: mocks.enqueueJob }));

import {
  choosePaymentProducts,
  connectPaymentProvider,
  getRevenueSettings,
  replacePaymentCredentials,
} from './connections.service';

const NOW = new Date('2026-12-26T12:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;

const STRIPE = { apiKey: 'rk_live_1' };
const POLAR = { accessToken: 'polar_oat_1' };

let refuse: (url: URL) => Response | undefined;

const connect = (provider: 'stripe' | 'polar', credentials: Record<string, string>) =>
  connectPaymentProvider('dash-1', provider, credentials);

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.clearAllMocks();
  mocks.connections = [];
  mocks.dataRetentionDays = 365;
  mocks.latestPaymentId = null;
  refuse = () => undefined;
  vi.stubGlobal('fetch', async (url: URL) => {
    const server = url.hostname.includes('stripe') ? stripeServer : polarServer;
    const body = server(url.pathname, url.searchParams);
    return refuse(url) ?? Response.json(body ?? {}, { status: body ? 200 : 404 });
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('connecting a provider', () => {
  it('tests the key, saves it sealed and starts the import', async () => {
    const result = await connect('stripe', { apiKey: ' rk_live_1 ' });

    expect(result).toMatchObject({ ok: true, connection: { provider: 'stripe', mode: 'live', status: 'ok' } });
    expect(mocks.connections).toMatchObject([{ credentials: { encrypted: 'sealed(apiKey)' } }]);
    expect(mocks.enqueueJob).toHaveBeenCalledWith('payment-import', 'connection-1');
    expect(mocks.enqueueJob).toHaveBeenCalledWith('exchange-rates');
  });

  it('never sends a key back', async () => {
    await connect('stripe', STRIPE);
    const settings = await getRevenueSettings({ dashboardId: 'dash-1', siteId: 'site-1' });

    expect(settings.connections).toHaveLength(1);
    expect(JSON.stringify(settings.connections)).not.toMatch(/credentials|sealed|rk_live/);
  });

  it.each([
    { keeps: 180, reads: 180 },
    { keeps: 10 * 365, reads: 5 * 365 },
    { keeps: -1, reads: 5 * 365 },
  ])('reads $reads days back when the dashboard keeps $keeps', async ({ keeps, reads }) => {
    mocks.dataRetentionDays = keeps;
    await connect('stripe', STRIPE);
    expect(mocks.connections).toMatchObject([{ importedUntil: new Date(NOW.getTime() - reads * DAY_MS) }]);
  });

  it('finds out by itself whether a Polar token belongs to the sandbox', async () => {
    refuse = (url) => (url.hostname === 'api.polar.sh' ? new Response(null, { status: 401 }) : undefined);
    expect(await connect('polar', POLAR)).toMatchObject({ ok: true, connection: { mode: 'test' } });
  });

  it('takes one connection per provider for live payments, and one for test payments', async () => {
    await connect('stripe', STRIPE);
    expect(await connect('stripe', { apiKey: 'rk_live_2' })).toMatchObject({ problem: 'already_connected' });
    expect(await connect('stripe', { apiKey: 'rk_test_1' })).toMatchObject({ ok: true });
    expect(await connect('polar', POLAR)).toMatchObject({ ok: true });
    expect(mocks.connections).toHaveLength(3);
  });

  it('lets real payments choose the currency again, after test payments had done so', async () => {
    await connect('stripe', { apiKey: 'rk_test_1' });
    expect(mocks.updateSettings).not.toHaveBeenCalled();

    await connect('stripe', STRIPE);
    expect(mocks.updateSettings).toHaveBeenCalledWith('dash-1', { revenueCurrency: null });

    mocks.updateSettings.mockClear();
    await connect('polar', POLAR);
    expect(mocks.updateSettings).not.toHaveBeenCalled();
  });

  it.each([
    ['a full key, without sending it anywhere', { apiKey: 'sk_live_1' }, undefined, 'invalid_credentials', []],
    ['a key that is refused', STRIPE, 401, 'invalid_credentials', []],
    ['a key that may not read disputes', STRIPE, 403, 'missing_permission', ['Disputes']],
    ['any key while the provider is down', STRIPE, 503, 'unavailable', []],
  ])('does not save %s', async (_name, credentials, status, problem, missingPermissions) => {
    const requests: string[] = [];
    refuse = (url) => {
      requests.push(url.pathname);
      if (!status || (status === 403 && !url.pathname.includes('disputes'))) return undefined;
      return new Response("Having the 'rak_dispute_read' permission would allow this. Ann Smith", { status });
    };

    expect(await connect('stripe', credentials)).toEqual({ ok: false, problem, missingPermissions });
    expect(mocks.connections).toEqual([]);
    if (credentials.apiKey.startsWith('sk_')) expect(requests).toEqual([]);
  });
});

describe('a connection that is there', () => {
  const site = { dashboardId: 'dash-1', siteId: 'site-1' };

  beforeEach(async () => {
    await connect('stripe', STRIPE);
    Object.assign(mocks.connections[0], { status: 'needs_attention', problem: 'invalid_credentials' });
    mocks.enqueueJob.mockClear();
  });

  it('works again after its key is replaced, and goes on where it was', async () => {
    const { importedUntil } = mocks.connections[0];
    mocks.latestPaymentId = 'ch_ann1';
    expect(await replacePaymentCredentials(site, 'connection-1', { apiKey: 'rk_live_2' })).toMatchObject({
      ok: true,
      connection: { status: 'ok', problem: null },
    });
    expect(mocks.connections).toMatchObject([{ status: 'ok', problem: null, importedUntil }]);
    expect(mocks.enqueueJob).toHaveBeenCalledWith('payment-import', 'connection-1');
  });

  it.each([
    ['test payments', { apiKey: 'rk_test_1' }, 'ch_ann1', 'other_mode'],
    ['the payments of another account', { apiKey: 'rk_live_2' }, 'ch_elsewhere', 'other_account'],
  ])('keeps %s out of a live connection', async (_what, credentials, latestPaymentId, problem) => {
    mocks.latestPaymentId = latestPaymentId;
    expect(await replacePaymentCredentials(site, 'connection-1', credentials)).toMatchObject({
      ok: false,
      problem,
    });
    expect(mocks.connections).toMatchObject([{ status: 'needs_attention' }]);
  });

  it('counts only the products that were picked', async () => {
    await choosePaymentProducts('dash-1', 'connection-1', ['book']);
    expect(mocks.connections).toMatchObject([{ productIds: ['book'] }]);

    await getRevenueSettings(site);
    const ofThisSite = [expect.objectContaining({ id: 'connection-1', productIds: ['book'] })];
    expect(mocks.getMatchingByConnection).toHaveBeenCalledWith('site-1', ofThisSite, expect.any(String));

    await expect(choosePaymentProducts('dash-1', 'connection-9', [])).rejects.toThrow('not found');
  });
});
