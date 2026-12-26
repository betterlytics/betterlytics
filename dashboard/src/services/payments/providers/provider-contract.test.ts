import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { register } from 'prom-client';
import type { PaymentConnectionUpdate, ProviderErrorCode } from '@/entities/payments/paymentConnection.entities';
import {
  PAYMENT_PROVIDER_IDS,
  PaymentChangeSchema,
  type PaymentChange,
  type PaymentProviderId,
} from '@/entities/payments/payments.entities';
import type { PaymentRow } from '@/entities/payments/paymentRows.entities';
import { createConnection, createMemoryStore } from './testing/memoryStore';
import { polarServer } from './testing/polar.fixture';
import { CONNECTED_AT, NOW, PERSON, REFS, T, type FakeServer } from './testing/story';
import { stripeServer } from './testing/stripe.fixture';

const mocks = vi.hoisted(() => ({
  payments: {} as Record<string, unknown>,
  connection: { find: vi.fn(), update: vi.fn() },
  credentials: {} as Record<string, string>,
  updateSettings: vi.fn(),
  notify: vi.fn(),
}));

vi.mock('@/repositories/clickhouse/payments.repository', () => mocks.payments);
vi.mock('@/repositories/postgres/paymentConnection.repository', () => ({
  findPaymentConnectionForImport: mocks.connection.find,
  updatePaymentConnection: mocks.connection.update,
}));
vi.mock('@/repositories/postgres/dashboardSettings.repository', () => ({ updateSettings: mocks.updateSettings }));
vi.mock('@/lib/billing/capabilityAccess', () => ({ canDashboardUseRevenue: async () => true }));
vi.mock('@/services/payments/credentials', () => ({ decryptCredentials: () => mocks.credentials }));
vi.mock('@/services/payments/notifyConnectionProblem', () => ({ notifyConnectionProblem: mocks.notify }));

/** What a provider brings to the tests: a key, a server that answers like the real one, and its own ids. */
type Setup = { credentials: Record<string, string>; server: FakeServer; ids: Record<string, string> };

const SETUPS: Record<PaymentProviderId, Setup> = {
  stripe: {
    credentials: { apiKey: 'rk_live_1' },
    server: stripeServer,
    ids: {
      ann1: 'ch_ann1',
      ben: 'ch_ben',
      dan: 'ch_dan',
      ann2: 'ch_ann2',
      annRefund: 're_ann',
      annUpgrade: 'ch_ann3',
      cleo: 'ch_cleo',
      benDispute: 'dp_ben',
    },
  },
  polar: {
    credentials: { accessToken: 'polar_oat_1' },
    server: polarServer,
    ids: {
      ann1: 'ord_ann1',
      ben: 'ord_ben',
      dan: 'ord_dan',
      ann2: 'ord_ann2',
      annRefund: 'ref_ann',
      annUpgrade: 'ord_ann3',
      cleo: 'ord_cleo1',
      benDispute: 'dis_ben',
    },
  },
};

const STORY = [
  'ann1 | 2026-12-01 | payment | subscription_start plan | first | 29.00 | EUR | paying_visit | Google',
  'ben | 2026-12-03 | payment | one_time book | first | 49.00 | USD | paying_visit | Reddit',
  'dan | 2026-12-05 | payment | one_time book | first | 3000 | JPY | none | no_reference',
  'ann2 | 2026-12-08 | payment | renewal plan | - | 29.00 | EUR | subscription | Google',
  'annRefund | 2026-12-09 | refund | renewal plan | - | -10.00 | EUR | original_payment | Google',
  'annUpgrade | 2026-12-10 | payment | plan_change pro | - | 15.00 | EUR | subscription | Google',
  'cleo | 2026-12-11 | payment | renewal plan | first | 29.00 | EUR | subscription | Newsletter',
  'benDispute | 2026-12-12 | dispute | one_time book | first | -49.00 | USD | original_payment | Reddit',
];

describe.each(PAYMENT_PROVIDER_IDS)('%s', (id) => {
  const { credentials, server, ids } = SETUPS[id];
  let store: ReturnType<typeof createMemoryStore>;
  let connection: ReturnType<typeof createConnection>;
  let respond: (url: URL) => Response;

  const answerLikeTheRealOne = (url: URL) => {
    const body = server(url.pathname, url.searchParams);
    return Response.json(body ?? {}, { status: body ? 200 : 404 });
  };

  const told = () =>
    [...store.payments.values()]
      .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))
      .map((row: PaymentRow) =>
        [
          Object.keys(ids).find((name) => ids[name] === row.entry_id),
          row.occurred_at.slice(0, 10),
          row.kind,
          `${row.billing} ${row.product_ids}`,
          row.is_first ? 'first' : '-',
          row.amount,
          row.currency,
          row.matched_by,
          row.unmatched_reason || row.referrer_source_name || row.utm_source,
        ].join(' | '),
      );

  async function runImport() {
    const { importPayments } = await import('@/services/payments/import.service');
    // The clock runs along, so pauses before a retry take no time
    const [result] = await Promise.allSettled([importPayments(connection.id), vi.runAllTimersAsync()]);
    if (result.status === 'rejected') throw result.reason;
  }

  async function read(from: Date, to: Date): Promise<PaymentChange[]> {
    const { PAYMENT_PROVIDERS } = await import('@/services/payments/providers');
    const { createProviderApi } = await import('@/services/payments/provider-api');
    const api = createProviderApi(PAYMENT_PROVIDERS[id], credentials, 'live');
    const changes: PaymentChange[] = [];
    for await (const change of PAYMENT_PROVIDERS[id].read(api, { from, to })) changes.push(change);
    return changes;
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    register.resetMetrics();
    vi.clearAllMocks();

    store = createMemoryStore();
    store.addVisit('1', REFS.ann, '2026-12-01 09:50:00', {
      referrer_source_name: 'Google',
      referrer_source: 'search',
    });
    store.addVisit('2', REFS.ben, '2026-12-03 09:50:00', {
      referrer_source_name: 'Reddit',
      referrer_source: 'social',
    });
    store.addVisit('3', REFS.cleo, '2026-12-04 09:50:00', { utm_source: 'Newsletter' });
    Object.assign(mocks.payments, store.repository);

    connection = createConnection({ provider: id, importedUntil: CONNECTED_AT, createdAt: CONNECTED_AT });
    mocks.credentials = credentials;
    mocks.connection.find.mockImplementation(async () => connection);
    mocks.connection.update.mockImplementation(async (_id: string, update: PaymentConnectionUpdate) => {
      connection = { ...connection, ...update };
      return true;
    });

    respond = answerLikeTheRealOne;
    vi.stubGlobal('fetch', async (url: URL) => respond(url));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('tells the same story as every other provider', async () => {
    await runImport();

    expect(told()).toEqual(STORY);
    expect(connection).toMatchObject({ importedUntil: NOW, status: 'ok', problem: null });
  });

  it('gives the same result when everything is read again', async () => {
    await runImport();
    connection = { ...connection, importedUntil: CONNECTED_AT };
    await runImport();

    expect(told()).toEqual(STORY);
  });

  it('gives the same result a day at a time, and goes on after a crash', async () => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    for (let now = CONNECTED_AT.getTime(); now <= NOW.getTime(); now += DAY_MS) {
      vi.setSystemTime(now);
      if (now === CONNECTED_AT.getTime() + 5 * DAY_MS) {
        const savePayments = mocks.payments.savePayments;
        mocks.payments.savePayments = async () => {
          throw new Error('worker restarted');
        };
        await expect(runImport()).rejects.toThrow('worker restarted');
        mocks.payments.savePayments = savePayments;
        continue;
      }
      await runImport();
    }

    expect(told()).toEqual(STORY);
  });

  it('gives the same result from history, when the events are gone', async () => {
    vi.setSystemTime('2027-06-01T00:00:00Z');
    const requested = new Set<string>();
    respond = (url) => {
      requested.add(url.pathname);
      return answerLikeTheRealOne(url);
    };

    await read(new Date(T.annSubscribes), new Date(T.annRenews));
    expect([...requested].filter((path) => path.includes('events'))).toEqual([]);

    connection = { ...connection, importedUntil: CONNECTED_AT };
    await runImport();
    // Polar's orders don't say when they were paid, only when they were made
    const story =
      id === 'polar' ? STORY.map((line) => line.replace('ann2 | 2026-12-08', 'ann2 | 2026-12-06')) : STORY;
    expect(told()).toEqual(story);
  });

  it('reads a long window in bulk, without a request for every payment', async () => {
    const requested: string[] = [];
    respond = (url) => {
      requested.push(url.pathname);
      return answerLikeTheRealOne(url);
    };
    await runImport();

    const payments = [ids.ann1, ids.ben, ids.dan, ids.ann2, ids.annUpgrade, ids.cleo];
    expect(requested.filter((path) => payments.some((payment) => path.endsWith(`/${payment}`)))).toEqual([]);
  });

  it('returns only what happened inside the window', async () => {
    const changes = await read(new Date(T.annRenews), new Date(T.cleoPays));

    // The same entry may come twice, because its row replaces itself
    expect(new Set(changes.flatMap((change) => ('entryId' in change ? [change.entryId] : [])))).toEqual(
      new Set([ids.ann2, ids.annRefund, ids.annUpgrade]),
    );
  });

  it('lets no name, email address or id of the site itself through', async () => {
    const changes = await read(CONNECTED_AT, NOW);

    expect(changes.length).toBeGreaterThan(0);
    for (const change of changes) expect(PaymentChangeSchema.safeParse(change).success).toBe(true);
    expect(JSON.stringify(changes)).not.toMatch(new RegExp(`${PERSON.name}|${PERSON.email}`));
  });

  it.each<[number, ProviderErrorCode]>([
    [401, 'invalid_credentials'],
    [403, 'missing_permission'],
    [429, 'rate_limited'],
    [503, 'unavailable'],
    [200, 'unexpected_response'],
  ])('turns a %i answer into %s, without quoting it', async (status, code) => {
    respond = () => Response.json({ error: PERSON.email }, { status });

    const reading = read(CONNECTED_AT, NOW).catch((error) => error);
    await vi.runAllTimersAsync();
    const error = await reading;

    expect(error.code).toBe(code);
    expect(String(error)).not.toContain(PERSON.email);
  });

  it('stops and tells the owner once when the key no longer works', async () => {
    respond = () => Response.json({}, { status: 401 });
    await runImport();
    await runImport();

    expect(connection).toMatchObject({
      status: 'needs_attention',
      problem: 'invalid_credentials',
      importedUntil: CONNECTED_AT,
    });
    expect(mocks.notify).toHaveBeenCalledTimes(1);

    respond = answerLikeTheRealOne;
    await runImport();
    expect(connection.status).toBe('ok');
    expect(told()).toEqual(STORY);
  });

  it('leaves an outage to the queue, and keeps the progress so far', async () => {
    respond = () => Response.json({}, { status: 503 });

    await expect(runImport()).rejects.toThrow('unavailable');
    expect(connection).toMatchObject({ status: 'ok', importedUntil: CONNECTED_AT });
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it('names the permissions a key lacks', async () => {
    const { PAYMENT_PROVIDERS } = await import('@/services/payments/providers');
    const { createProviderApi } = await import('@/services/payments/provider-api');
    const provider = PAYMENT_PROVIDERS[id];
    const api = createProviderApi(provider, credentials, 'live');

    respond = () => Response.json({}, { status: 403 });
    expect(await provider.check(api)).toEqual({
      ok: false,
      missingPermissions: Object.keys(provider.permissions),
    });

    respond = () => Response.json({});
    expect(await provider.check(api)).toEqual({ ok: true });
  });

  it('refuses keys of another kind before sending them anywhere', async () => {
    const { PAYMENT_PROVIDERS } = await import('@/services/payments/providers');
    for (const key of ['', 'sk_live_1', 'whsec_1', `${Object.values(credentials)[0]} `]) {
      const wrong = Object.fromEntries(Object.keys(credentials).map((field) => [field, key]));
      expect(() => PAYMENT_PROVIDERS[id].request(wrong, 'live')).toThrow('invalid_credentials');
    }
  });

  it('is measured without any code of its own, and no label holds an id', async () => {
    await runImport();
    const metrics = await register.metrics();

    expect(metrics).toContain(
      `payment_changes_total{provider="${id}",type="payment",matched_by="paying_visit"} 2`,
    );
    expect(metrics).toContain(
      `payment_provider_requests_total{provider="${id}",operation="list_events",outcome="success"}`,
    );
    for (const value of [...Object.values(ids), ...Object.values(REFS), '29.00', PERSON.email]) {
      expect(metrics).not.toContain(value);
    }
  });
});
