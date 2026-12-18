import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  findDashboardApiKeyByHash: vi.fn(),
  touchDashboardApiKeyLastUsed: vi.fn(async () => {}),
  queryEvents: vi.fn(async () => [{ visitors: 42 }]),
  querySessions: vi.fn(async () => [{ sessions: 7 }]),
}));

vi.mock('next-intl/server', () => ({ getTranslations: vi.fn(async () => (key: string) => key) }));
vi.mock('@/repositories/postgres/dashboardApiKey.repository', () => ({
  findDashboardApiKeyByHash: mocks.findDashboardApiKeyByHash,
  touchDashboardApiKeyLastUsed: mocks.touchDashboardApiKeyLastUsed,
}));
vi.mock('@/services/analytics/query.service', () => ({
  queryEvents: mocks.queryEvents,
  querySessions: mocks.querySessions,
}));

import { GET, POST, DELETE } from '@/app/api/v1/query/route';
import { hashToken } from '@/lib/access-tokens';
import { QueryTimeoutError } from '@/lib/exceptions';
import { checkMcpRateLimit } from '@/mcp/rate-limit';

const LIMIT = 60;
const EVENTS = { kind: 'events', timeRange: '7d', timezone: 'UTC', metrics: ['visitors'] };
const SESSIONS = { kind: 'sessions', timeRange: '7d', timezone: 'UTC', metrics: ['sessions'] };

// The limiter is per process, so each test gets its own dashboard.
let dashboardCount = 0;
function keyFor(overrides: Partial<{ id: string; dashboardId: string; expiresAt: Date | null }> = {}) {
  dashboardCount += 1;
  const key = {
    id: `key-${dashboardCount}`,
    dashboardId: `dash-${dashboardCount}`,
    siteId: `site-${dashboardCount}`,
    expiresAt: null,
    ...overrides,
  };
  mocks.findDashboardApiKeyByHash.mockResolvedValue(key);
  return key;
}

function post(body: unknown, authorization: string | null = 'Bearer bla_test', raw = false) {
  return POST(
    new NextRequest('http://localhost/api/v1/query', {
      method: 'POST',
      headers: { ...(authorization ? { authorization } : {}), 'content-type': 'application/json' },
      body: raw ? (body as string) : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('POST /api/v1/query', () => {
  it('answers an events query with its kind and rows, for the key dashboard site', async () => {
    const key = keyFor();

    const response = await post({ ...EVENTS, dimensions: ['device_type'] });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ kind: 'events', results: [{ visitors: 42 }] });
    expect(mocks.queryEvents).toHaveBeenCalledWith(
      expect.objectContaining({ metrics: ['visitors'], dimensions: ['device_type'], order: 'desc' }),
      key.siteId,
    );
    expect(mocks.querySessions).not.toHaveBeenCalled();
  });

  it('answers a sessions query with its kind and rows', async () => {
    const key = keyFor();

    const response = await post(SESSIONS);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ kind: 'sessions', results: [{ sessions: 7 }] });
    expect(mocks.querySessions).toHaveBeenCalledWith(
      expect.objectContaining({ metrics: ['sessions'] }),
      key.siteId,
    );
  });

  it('looks the key up by its hash and records its use', async () => {
    const key = keyFor();

    await post(EVENTS, 'Bearer bla_secret');

    expect(mocks.findDashboardApiKeyByHash).toHaveBeenCalledWith(hashToken('bla_secret'));
    expect(mocks.touchDashboardApiKeyLastUsed).toHaveBeenCalledWith(key.id);
  });

  it('still answers when recording the use fails', async () => {
    keyFor();
    mocks.touchDashboardApiKeyLastUsed.mockRejectedValueOnce(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});

    expect((await post(EVENTS)).status).toBe(200);
  });

  it.each(['bearer bla_test', 'BEARER bla_test', '  Bearer   bla_test  '])(
    'accepts the scheme as %j',
    async (auth) => {
      keyFor();
      expect((await post(EVENTS, auth)).status).toBe(200);
    },
  );
});

describe('POST /api/v1/query authentication', () => {
  it('answers a request without a key with 401', async () => {
    const response = await post(EVENTS, null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Missing Authorization header' });
    expect(response.headers.get('WWW-Authenticate')).toBe('Bearer realm="betterlytics-api"');
  });

  it.each(['bla_test', 'Basic dXNlcjpwYXNz', 'Bearer', 'Bearer bla_a bla_b'])(
    'refuses %j without looking it up',
    async (auth) => {
      const response = await post(EVENTS, auth);

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: 'Authorization header must use the Bearer scheme' });
      expect(mocks.findDashboardApiKeyByHash).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['a personal MCP token', 'Bearer btl_0123456789abcdef'],
    ['an MCP OAuth access token', 'Bearer eyJhbGciOiJSUzI1NiJ9.payload.signature'],
  ])('refuses %s without looking it up', async (_label, auth) => {
    const response = await post(EVENTS, auth);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Only dashboard API keys work with the stats API' });
    expect(mocks.findDashboardApiKeyByHash).not.toHaveBeenCalled();
  });

  it('refuses a key the lookup does not return: unknown, revoked or of a deleted dashboard', async () => {
    mocks.findDashboardApiKeyByHash.mockResolvedValue(null);

    const response = await post(EVENTS);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Invalid API key' });
    expect(response.headers.get('WWW-Authenticate')).toBe(
      'Bearer realm="betterlytics-api", error="invalid_token", error_description="Invalid API key"',
    );
    expect(mocks.queryEvents).not.toHaveBeenCalled();
  });

  it('refuses an expired key without recording its use', async () => {
    keyFor({ expiresAt: new Date(Date.now() - 1000) });

    const response = await post(EVENTS);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'API key has expired' });
    expect(mocks.touchDashboardApiKeyLastUsed).not.toHaveBeenCalled();
  });

  it('accepts a key that expires later', async () => {
    keyFor({ expiresAt: new Date(Date.now() + 60_000) });
    expect((await post(EVENTS)).status).toBe(200);
  });

  it('does not count refused keys toward the limit', async () => {
    mocks.findDashboardApiKeyByHash.mockResolvedValue(null);
    for (let i = 0; i <= LIMIT; i++) await post(EVENTS);

    keyFor();
    expect((await post(EVENTS)).status).toBe(200);
  });
});

describe('POST /api/v1/query rate limit', () => {
  async function exhaust() {
    for (let i = 0; i < LIMIT; i++) {
      expect((await post(EVENTS)).status).toBe(200);
    }
  }

  it('answers the 61st request in a minute with 429 and Retry-After, apart from MCP', async () => {
    const key = keyFor();
    await exhaust();

    const limited = await post(EVENTS);
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: 'Rate limit exceeded' });
    const retryAfter = Number(limited.headers.get('Retry-After'));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60);
    expect(mocks.queryEvents).toHaveBeenCalledTimes(LIMIT);

    expect(checkMcpRateLimit([key.siteId]).allowed).toBe(true);
    expect(checkMcpRateLimit([key.dashboardId]).allowed).toBe(true);
  });

  it('shares one allowance between the keys of a dashboard', async () => {
    const key = keyFor();
    await exhaust();

    mocks.findDashboardApiKeyByHash.mockResolvedValue({ ...key, id: 'another-key' });
    expect((await post(EVENTS, 'Bearer bla_another')).status).toBe(429);
  });

  it('keeps other dashboards apart', async () => {
    keyFor();
    await exhaust();

    keyFor();
    expect((await post(EVENTS)).status).toBe(200);
  });

  it('counts invalid queries too', async () => {
    keyFor();
    for (let i = 0; i < LIMIT; i++) await post({ ...EVENTS, metrics: [] });

    expect((await post(EVENTS)).status).toBe(429);
  });
});

describe('POST /api/v1/query validation', () => {
  beforeEach(() => {
    keyFor();
  });

  async function rejected(body: unknown, raw = false) {
    const response = await post(body, 'Bearer bla_test', raw);
    expect(response.status).toBe(400);
    expect(mocks.queryEvents).not.toHaveBeenCalled();
    expect(mocks.querySessions).not.toHaveBeenCalled();
    return response.json();
  }

  it('refuses a body that is not JSON', async () => {
    expect(await rejected('{"kind":', true)).toEqual({ error: 'Request body must be valid JSON' });
  });

  it.each([
    ['missing', { timeRange: '7d', timezone: 'UTC', metrics: ['visitors'] }],
    ['unknown', { ...EVENTS, kind: 'pages' }],
  ])('asks for a kind when it is %s', async (_label, body) => {
    expect(await rejected(body)).toEqual({
      error: 'Invalid query',
      issues: [{ path: 'kind', message: 'kind is required and must be one of: events, sessions' }],
    });
  });

  it('names each unknown field at its path', async () => {
    const body = await rejected({
      ...EVENTS,
      dashboardId: 'dash-other',
      siteId: 'site-other',
      filters: [{ column: 'url', operator: '=', values: ['/'], negate: true }],
    });

    expect(body.issues).toEqual(
      expect.arrayContaining([
        { path: 'dashboardId', message: 'Unknown field "dashboardId"' },
        { path: 'siteId', message: 'Unknown field "siteId"' },
        { path: 'filters.0.negate', message: 'Unknown field "negate"' },
      ]),
    );
  });

  it('names the kind of a metric or dimension sent under the other kind', async () => {
    expect((await rejected({ ...EVENTS, metrics: ['bounce_rate'] })).issues).toEqual([
      { path: 'metrics.0', message: 'bounce_rate is a sessions metric; use "kind": "sessions"' },
    ]);
    expect((await rejected({ ...SESSIONS, dimensions: ['custom_event_name'] })).issues).toEqual([
      { path: 'dimensions.0', message: 'custom_event_name is an events dimension; use "kind": "events"' },
    ]);
  });

  it.each([
    ['an unknown sort key', { ...EVENTS, orderBy: 'nope' }],
    ['an unrequested sort key', { ...EVENTS, orderBy: 'pageviews' }],
    ['an unrequested sessions sort key', { ...SESSIONS, orderBy: 'bounce_rate' }],
    ['an unrequested sort key in an events time series', { ...EVENTS, granularity: 'day', orderBy: 'pageviews' }],
    ['date on an aggregate', { ...SESSIONS, orderBy: 'date' }],
  ])('answers %s with 400, not a builder error', async (_label, query) => {
    const body = await rejected(query);
    expect(body.issues).toEqual([expect.objectContaining({ path: 'orderBy' })]);
  });

  it('requires a timezone', async () => {
    expect((await rejected({ kind: 'events', timeRange: '7d', metrics: ['visitors'] })).issues).toEqual([
      {
        path: 'timezone',
        message: 'timezone is required. Use an IANA time zone identifier such as "Europe/Berlin" or "UTC".',
      },
    ]);
  });

  it('refuses a JSON body that is not an object', async () => {
    expect((await rejected([EVENTS])).error).toBe('Invalid query');
  });

  it('refuses a filter with 5,000 values before querying', async () => {
    const values = Array.from({ length: 5_000 }, (_, i) => `/page-${i}`);

    const body = await rejected({ ...EVENTS, filters: [{ column: 'url', operator: '=', values }] });

    expect(body.issues).toEqual([{ path: 'filters.0.values', message: 'A filter can have at most 100 values' }]);
  });
});

describe('POST /api/v1/query failures', () => {
  it('answers a failed query with a plain 500', async () => {
    keyFor();
    mocks.queryEvents.mockRejectedValueOnce(new Error('ClickHouse said: secret internals'));
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});

    const response = await post(EVENTS);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Query failed' });
  });

  it('answers a query stopped at the time limit with 504 and a plain message', async () => {
    keyFor();
    mocks.querySessions.mockRejectedValueOnce(new QueryTimeoutError(10));
    vi.spyOn(console, 'warn').mockImplementationOnce(() => {});

    const response = await post(SESSIONS);

    expect(response.status).toBe(504);
    expect(await response.json()).toEqual({
      error: 'The query took longer than 10 seconds and was stopped. Try a shorter time range or fewer filters.',
    });
  });

  it('answers a failed key lookup with the same JSON 500, before querying', async () => {
    mocks.findDashboardApiKeyByHash.mockRejectedValueOnce(new Error('Postgres is down'));
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});

    const response = await post(EVENTS);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Query failed' });
    expect(mocks.queryEvents).not.toHaveBeenCalled();
  });
});

describe('other methods', () => {
  it.each([
    ['GET', GET],
    ['DELETE', DELETE],
  ])('answers %s with 405 and Allow: POST', async (_label, handler) => {
    const response = await handler();

    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('POST');
  });
});
