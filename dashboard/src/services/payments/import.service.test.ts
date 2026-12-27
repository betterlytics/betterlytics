import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PaymentConnectionUpdate } from '@/entities/payments/paymentConnection.entities';
import type { PaymentChange, PaymentReceived } from '@/entities/payments/payments.entities';
import { ProviderError, type ReadWindow } from './provider';
import { createConnection, createMemoryStore } from './providers/testing/memoryStore';

const mocks = vi.hoisted(() => ({
  store: {} as Record<string, unknown>,
  find: vi.fn(),
  update: vi.fn(),
  updateSettings: vi.fn(),
  scopes: vi.fn(),
  read: vi.fn(),
  notify: vi.fn(),
}));

vi.mock('@/repositories/clickhouse/payments.repository', () => mocks.store);
vi.mock('@/repositories/postgres/paymentConnection.repository', () => ({
  findPaymentConnectionForImport: mocks.find,
  findPaymentScopes: mocks.scopes,
  updatePaymentConnection: mocks.update,
}));
vi.mock('@/repositories/postgres/dashboardSettings.repository', () => ({ updateSettings: mocks.updateSettings }));
vi.mock('@/services/payments/credentials', () => ({ decryptCredentials: () => ({}) }));
vi.mock('@/services/payments/provider-api', () => ({ createProviderApi: () => ({}) }));
vi.mock('@/services/payments/notifyConnectionProblem', () => ({ notifyConnectionProblem: mocks.notify }));
// One provider, which reads what the test says
vi.mock('@/services/payments/providers', () => ({
  PAYMENT_PROVIDERS: { stripe: { checkoutHosts: [], read: mocks.read } },
}));

import { register } from 'prom-client';
import { importPayments } from './import.service';

// What every provider's import goes through is tested in providers/provider-contract.test.ts.

const NOW = new Date('2026-12-26T12:00:00Z');
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const REF = 'bl_0b9f6c1e-4a51-4c0e-9d53-6f1f0a9e2b77';

const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY_MS);
const payment: PaymentReceived = {
  type: 'payment',
  entryId: 'p1',
  at: new Date('2026-12-26T11:59:00Z'),
  amount: '29.00',
  currency: 'EUR',
  billing: 'one_time',
  visitRef: REF,
  customerId: null,
  subscriptionId: null,
  products: [],
};

let connection: ReturnType<typeof createConnection>;
let store: ReturnType<typeof createMemoryStore>;

/** Lets the next window have these changes. */
const readOnce = (...changes: PaymentChange[]) =>
  mocks.read.mockImplementationOnce(async function* () {
    yield* changes;
  });

/** The windows that were read so far, in days ago. */
const windows = () =>
  (mocks.read.mock.calls as [unknown, ReadWindow][]).map(([, { from, to }]) =>
    [from, to].map((date) => (NOW.getTime() - date.getTime()) / DAY_MS),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW });
  store = createMemoryStore();
  Object.assign(mocks.store, store.repository);

  connection = createConnection({ importedUntil: daysAgo(65), createdAt: daysAgo(65) });
  mocks.find.mockImplementation(async () => connection);
  mocks.update.mockImplementation(async (_id: string, update: PaymentConnectionUpdate) => {
    connection = { ...connection, ...update };
    return true;
  });
  mocks.read.mockImplementation(async function* () {});
});
afterEach(() => {
  vi.useRealTimers();
});

describe('importPayments', () => {
  it('reads a month at a time, each time from a little before where it stopped', async () => {
    await importPayments(connection.id);

    const overlap = 10 / (24 * 60);
    expect(windows()).toEqual([
      [65 + overlap, 35],
      [35 + overlap, 5],
      [5 + overlap, 0],
    ]);
    expect(connection.importedUntil).toEqual(NOW);
  });

  it('leaves the rest to the next run once its time is up', async () => {
    mocks.read.mockImplementation(async function* () {
      vi.advanceTimersByTime(3 * MINUTE_MS);
    });
    await importPayments(connection.id);

    expect(windows()).toHaveLength(2);
    expect(connection.importedUntil).toEqual(daysAgo(5));
    expect(mocks.updateSettings).not.toHaveBeenCalled();
  });

  it('stops when the provider was disconnected in the meantime', async () => {
    mocks.update.mockResolvedValue(false);
    await importPayments(connection.id);

    expect(windows()).toHaveLength(1);
    expect(mocks.updateSettings).not.toHaveBeenCalled();
  });

  it('finds the visit of a payment whose reference arrives after it', async () => {
    connection = { ...connection, importedUntil: daysAgo(0.01) };
    readOnce(payment);
    await importPayments(connection.id);
    expect(store.payments.get('p1')).toMatchObject({ unmatched_reason: 'unknown_reference', session_id: '0' });

    store.addVisit('7', REF, '2026-12-26 11:50:00', { utm_campaign: 'launch' });
    await importPayments(connection.id);
    expect(store.payments.get('p1')).toMatchObject({
      matched_by: 'paying_visit',
      session_id: '7',
      utm_campaign: 'launch',
    });
  });

  it('also finds the visit of a free trial whose reference arrives after it, before anything is paid', async () => {
    connection = { ...connection, importedUntil: daysAgo(0.01) };
    const links = { customerId: 'cleo', subscriptionId: 'sub_cleo' };
    readOnce({ type: 'checkout', at: payment.at, visitRef: REF, ...links });
    await importPayments(connection.id);

    store.addVisit('7', REF, '2026-12-26 11:50:00', { utm_campaign: 'launch' });
    connection = { ...connection, importedUntil: daysAgo(0.01) };
    readOnce({ ...payment, ...links, at: NOW, billing: 'renewal', visitRef: null });
    await importPayments(connection.id);
    expect(store.payments.get('p1')).toMatchObject({
      matched_by: 'subscription',
      session_id: '7',
      is_first: true,
    });
  });

  it('counts every payment once, although the windows overlap', async () => {
    register.resetMetrics();
    connection = { ...connection, importedUntil: daysAgo(0.01) };
    for (let run = 0; run < 3; run++) {
      readOnce(payment);
      await importPayments(connection.id);
      connection = { ...connection, importedUntil: daysAgo(0.01) };
    }
    expect(await register.getSingleMetricAsString('payment_changes_total')).toContain('type="payment"');
    expect(await register.getSingleMetricAsString('payment_changes_total')).toMatch(/matched_by="none"} 1$/m);
  });

  it('leaves a connection alone whose key was replaced while the old one was still in use', async () => {
    mocks.read.mockImplementation(async function* () {
      connection = { ...connection, credentials: { encrypted: 'the new key' } };
      throw new ProviderError('invalid_credentials', 'list_charges');
    });
    await importPayments(connection.id);

    expect(connection.status).toBe('ok');
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it('starts reports in the currency most payments are in, unless one was picked', async () => {
    await importPayments(connection.id);
    expect(mocks.updateSettings).toHaveBeenCalledWith(connection.dashboardId, { revenueCurrency: 'EUR' });

    mocks.updateSettings.mockClear();
    connection = { ...connection, revenueCurrency: 'USD' };
    await importPayments(connection.id);
    expect(mocks.updateSettings).not.toHaveBeenCalled();
  });

  it.each([
    ['chooses it while there is nothing else', [{ mode: 'test' }], 1],
    ['leaves it to a live connection', [{ mode: 'test' }, { mode: 'live' }], 0],
  ])('with test payments, %s', async (_what, scopes, times) => {
    connection = { ...connection, mode: 'test' };
    mocks.scopes.mockResolvedValue(scopes);
    readOnce(payment);
    await importPayments(connection.id);
    expect(mocks.updateSettings).toHaveBeenCalledTimes(times);
  });
});
