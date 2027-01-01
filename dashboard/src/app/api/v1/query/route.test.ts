import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const RESPONSE = vi.hoisted(() => ({
  results: [{ visitors: 42 }],
  meta: {
    range: { start: '2026-12-11T00:00:00+00:00', end: '2026-12-17T23:59:59+00:00' },
    timezone: 'UTC',
    granularity: null,
    limit: 100,
    offset: 0,
    hasMore: false,
  },
}));

const mocks = vi.hoisted(() => ({
  findDashboardApiKeyByHash: vi.fn(),
  touchDashboardApiKeyLastUsed: vi.fn(async () => {}),
  queryAnalytics: vi.fn(async () => RESPONSE),
  getDashboardCapabilities: vi.fn(),
}));

vi.mock('next-intl/server', () => ({ getTranslations: vi.fn(async () => (key: string) => key) }));
vi.mock('@/repositories/postgres/dashboardApiKey.repository', () => ({
  findDashboardApiKeyByHash: mocks.findDashboardApiKeyByHash,
  touchDashboardApiKeyLastUsed: mocks.touchDashboardApiKeyLastUsed,
}));
vi.mock('@/services/analytics/query.service', () => ({ queryAnalytics: mocks.queryAnalytics }));

vi.mock('@/lib/billing/capabilityAccess', () => ({ getDashboardCapabilities: mocks.getDashboardCapabilities }));

import { GET, POST, DELETE } from '@/app/api/v1/query/route';
import { hashToken } from '@/lib/access-tokens';
import { QueryMemoryLimitError, QueryTimeoutError, TooManyQueriesError } from '@/lib/exceptions';
import { getPlan } from '@/lib/billing/catalog';
import { checkMcpRateLimit } from '@/mcp/rate-limit';

const LIMIT = 60;
const QUERY = { time_range: '7d', timezone: 'UTC', metrics: ['visitors'] };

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
  mocks.getDashboardCapabilities.mockResolvedValue(getPlan('plus').capabilities);
});

describe('POST /api/v1/query', () => {
  it('answers a query with its rows and meta in snake_case, for the key dashboard site', async () => {
    const key = keyFor();

    const response = await post({ ...QUERY, dimensions: ['device_type'], order_by: 'device_type' });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      results: [{ visitors: 42 }],
      meta: {
        range: { start: '2026-12-11T00:00:00+00:00', end: '2026-12-17T23:59:59+00:00' },
        timezone: 'UTC',
        granularity: null,
        limit: 100,
        offset: 0,
        has_more: false,
      },
    });
    expect(mocks.queryAnalytics).toHaveBeenCalledWith(
      expect.objectContaining({
        timeRange: '7d',
        metrics: ['visitors'],
        dimensions: ['device_type'],
        orderBy: 'device_type',
      }),
      key.siteId,
    );
  });

  it('answers event and session metrics in one query', async () => {
    const key = keyFor();

    const response = await post({
      ...QUERY,
      metrics: ['visitors', 'pageviews', 'bounce_rate', 'avg_session_duration'],
    });

    expect(response.status).toBe(200);
    expect(mocks.queryAnalytics).toHaveBeenCalledTimes(1);
    expect(mocks.queryAnalytics).toHaveBeenCalledWith(
      expect.objectContaining({ metrics: ['visitors', 'pageviews', 'bounce_rate', 'avg_session_duration'] }),
      key.siteId,
    );
  });

  it('looks the key up by its hash and records its use', async () => {
    const key = keyFor();

    await post(QUERY, 'Bearer bla_secret');

    expect(mocks.findDashboardApiKeyByHash).toHaveBeenCalledWith(hashToken('bla_secret'));
    expect(mocks.touchDashboardApiKeyLastUsed).toHaveBeenCalledWith(key.id);
  });

  it('still answers when recording the use fails', async () => {
    keyFor();
    mocks.touchDashboardApiKeyLastUsed.mockRejectedValueOnce(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});

    expect((await post(QUERY)).status).toBe(200);
  });

  it.each(['bearer bla_test', 'BEARER bla_test', '  Bearer   bla_test  '])(
    'accepts the scheme as %j',
    async (auth) => {
      keyFor();
      expect((await post(QUERY, auth)).status).toBe(200);
    },
  );
});

describe('POST /api/v1/query authentication', () => {
  it('answers a request without a key with 401', async () => {
    const response = await post(QUERY, null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Missing Authorization header', code: 'missing_api_key' });
    expect(response.headers.get('WWW-Authenticate')).toBe('Bearer realm="betterlytics-api"');
  });

  it.each(['bla_test', 'Basic dXNlcjpwYXNz', 'Bearer', 'Bearer bla_a bla_b'])(
    'refuses %j without looking it up',
    async (auth) => {
      const response = await post(QUERY, auth);

      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({
        error: 'Authorization header must use the Bearer scheme',
        code: 'missing_api_key',
      });
      expect(response.headers.get('WWW-Authenticate')).toBe('Bearer realm="betterlytics-api"');
      expect(mocks.findDashboardApiKeyByHash).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['a personal MCP token', 'Bearer btl_0123456789abcdef'],
    ['an MCP OAuth access token', 'Bearer eyJhbGciOiJSUzI1NiJ9.payload.signature'],
  ])('refuses %s without looking it up', async (_label, auth) => {
    const response = await post(QUERY, auth);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: 'Only dashboard API keys work with the stats API',
      code: 'invalid_api_key',
    });
    expect(mocks.findDashboardApiKeyByHash).not.toHaveBeenCalled();
  });

  it('refuses a key the lookup does not return: unknown, revoked or of a deleted dashboard', async () => {
    mocks.findDashboardApiKeyByHash.mockResolvedValue(null);

    const response = await post(QUERY);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Invalid API key', code: 'invalid_api_key' });
    expect(response.headers.get('WWW-Authenticate')).toBe(
      'Bearer realm="betterlytics-api", error="invalid_token", error_description="Invalid API key"',
    );
    expect(mocks.queryAnalytics).not.toHaveBeenCalled();
  });

  it('refuses an expired key without recording its use', async () => {
    keyFor({ expiresAt: new Date(Date.now() - 1000) });

    const response = await post(QUERY);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'API key has expired', code: 'api_key_expired' });
    expect(response.headers.get('WWW-Authenticate')).toBe(
      'Bearer realm="betterlytics-api", error="invalid_token", error_description="API key has expired"',
    );
    expect(mocks.touchDashboardApiKeyLastUsed).not.toHaveBeenCalled();
  });

  it('accepts a key that expires later', async () => {
    keyFor({ expiresAt: new Date(Date.now() + 60_000) });
    expect((await post(QUERY)).status).toBe(200);
  });

  it('does not count refused keys toward the limit', async () => {
    mocks.findDashboardApiKeyByHash.mockResolvedValue(null);
    for (let i = 0; i <= LIMIT; i++) await post(QUERY);

    keyFor();
    expect((await post(QUERY)).status).toBe(200);
  });
});

describe('POST /api/v1/query plan', () => {
  it.each(['free', 'growth'] as const)('refuses the dashboard of an owner on %s with 403', async (planId) => {
    const key = keyFor();
    mocks.getDashboardCapabilities.mockResolvedValue(getPlan(planId).capabilities);

    const response = await post(QUERY);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: "The stats API isn't included in this dashboard's plan",
      code: 'plan_required',
    });
    expect(mocks.getDashboardCapabilities).toHaveBeenCalledWith(key.dashboardId);
    expect(mocks.queryAnalytics).not.toHaveBeenCalled();
  });

  it.each(['plus', 'business', 'enterprise'] as const)(
    'answers the dashboard of an owner on %s',
    async (planId) => {
      keyFor();
      mocks.getDashboardCapabilities.mockResolvedValue(getPlan(planId).capabilities);

      expect((await post(QUERY)).status).toBe(200);
    },
  );

  it('answers a failed plan lookup with 500, not as a missing plan', async () => {
    keyFor();
    mocks.getDashboardCapabilities.mockRejectedValue(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});

    const response = await post(QUERY);

    expect(response.status).toBe(500);
    expect(mocks.queryAnalytics).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/query rate limit', () => {
  async function exhaust() {
    for (let i = 0; i < LIMIT; i++) {
      expect((await post(QUERY)).status).toBe(200);
    }
  }

  it('answers the 61st request in a minute with 429 and Retry-After, apart from MCP', async () => {
    const key = keyFor();
    await exhaust();

    const limited = await post(QUERY);
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: 'Rate limit exceeded', code: 'rate_limited' });
    const retryAfter = Number(limited.headers.get('Retry-After'));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60);
    expect(mocks.queryAnalytics).toHaveBeenCalledTimes(LIMIT);

    expect(checkMcpRateLimit([key.siteId]).allowed).toBe(true);
    expect(checkMcpRateLimit([key.dashboardId]).allowed).toBe(true);
  });

  it('answers the 601st request in an hour with 429, and says when the hour has room', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z') });
    try {
      keyFor();
      for (let minute = 0; minute < 10; minute++) {
        await exhaust();
        vi.advanceTimersByTime(60_000);
      }

      const limited = await post(QUERY);
      expect(limited.status).toBe(429);
      expect(limited.headers.get('Retry-After')).toBe(String(50 * 60));

      vi.advanceTimersByTime(50 * 60_000);
      expect((await post(QUERY)).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shares one allowance between the keys of a dashboard', async () => {
    const key = keyFor();
    await exhaust();

    mocks.findDashboardApiKeyByHash.mockResolvedValue({ ...key, id: 'another-key' });
    expect((await post(QUERY, 'Bearer bla_another')).status).toBe(429);
  });

  it('keeps other dashboards apart', async () => {
    keyFor();
    await exhaust();

    keyFor();
    expect((await post(QUERY)).status).toBe(200);
  });

  it('counts invalid queries too', async () => {
    keyFor();
    for (let i = 0; i < LIMIT; i++) await post({ ...QUERY, metrics: [] });

    expect((await post(QUERY)).status).toBe(429);
  });
});

describe('POST /api/v1/query validation', () => {
  beforeEach(() => {
    keyFor();
  });

  async function rejected(body: unknown, raw = false) {
    const response = await post(body, 'Bearer bla_test', raw);
    expect(response.status).toBe(400);
    expect(mocks.queryAnalytics).not.toHaveBeenCalled();
    return response.json();
  }

  it('refuses a body that is not JSON', async () => {
    expect(await rejected('{"metrics":', true)).toEqual({
      error: 'Request body must be valid JSON',
      code: 'invalid_json',
    });
  });

  it('names each unknown field at its path, kind and a filter column included', async () => {
    const body = await rejected({
      ...QUERY,
      kind: 'events',
      dashboardId: 'dash-other',
      siteId: 'site-other',
      filters: [{ dimension: 'page', operator: 'is', values: ['/'], negate: true }],
    });

    expect(body).toMatchObject({ error: 'Invalid query', code: 'invalid_query' });
    expect(body.issues).toEqual(
      expect.arrayContaining([
        { code: 'unknown_field', path: 'kind', message: 'Unknown field "kind"' },
        { code: 'unknown_field', path: 'dashboardId', message: 'Unknown field "dashboardId"' },
        { code: 'unknown_field', path: 'siteId', message: 'Unknown field "siteId"' },
        { code: 'unknown_field', path: 'filters.0.negate', message: 'Unknown field "negate"' },
      ]),
    );
  });

  it('lists at most 100 problems, so a long bad list gets a short answer', async () => {
    keyFor();

    const response = await post({
      ...QUERY,
      ...Object.fromEntries(Array.from({ length: 5_000 }, (_, i) => [`extra_${i}`, 1])),
    });

    expect(response.status).toBe(400);
    expect((await response.json()).issues).toHaveLength(100);
  });

  it('names both fields of a breakdown that only one table can answer', async () => {
    expect(
      (await rejected({ ...QUERY, metrics: ['pageviews', 'bounce_rate'], dimensions: ['entry_page'] })).issues,
    ).toEqual([
      {
        code: 'incompatible_fields',
        path: 'metrics.0',
        message:
          "pageviews can't be broken down by entry_page: pageviews counts events, and entry_page belongs to the whole session. Use pages_per_session for the pages viewed per session by entry_page.",
      },
    ]);
  });

  it('marks a per-page metric without page as fields that do not combine', async () => {
    expect((await rejected({ ...QUERY, metrics: ['avg_time_on_page'] })).issues).toEqual([
      expect.objectContaining({ code: 'incompatible_fields', path: 'metrics.0' }),
    ]);
  });

  it('points a name MCP used before at the current one', async () => {
    expect((await rejected({ ...QUERY, dimensions: ['custom_event_name'] })).issues).toEqual([
      {
        code: 'invalid_value',
        path: 'dimensions.0',
        message: 'Unknown dimension "custom_event_name". Use "event_name".',
      },
    ]);
  });

  it.each([
    ['an unknown sort key', { ...QUERY, order_by: 'nope' }],
    ['an unrequested sort key', { ...QUERY, order_by: 'pageviews' }],
    ['an unrequested sort key in a time series', { ...QUERY, granularity: 'day', order_by: 'pageviews' }],
    ['date on an aggregate', { ...QUERY, order_by: 'date' }],
  ])('answers %s with 400, not a builder error', async (_label, query) => {
    const body = await rejected(query);
    expect(body.issues).toEqual([expect.objectContaining({ path: 'order_by' })]);
  });

  it('refuses a time series sorted other than by date, oldest first, instead of ignoring the sort', async () => {
    const body = await rejected({ ...QUERY, granularity: 'day', order_by: 'visitors', order: 'desc' });

    expect(body.issues).toEqual([
      {
        code: 'invalid_value',
        path: 'order_by',
        message: 'A time series is sorted by date, oldest first. Leave out order_by, or send "date".',
      },
      {
        code: 'invalid_value',
        path: 'order',
        message: 'A time series is sorted by date, oldest first. Leave out order, or send "asc".',
      },
    ]);
  });

  it('marks dates with a preset, a custom range over 5 years and a granularity too fine as invalid values', async () => {
    const issues = async (query: object) =>
      ((await rejected({ ...QUERY, ...query })).issues as { code: string; path: string }[]).map(
        ({ code, path }) => ({ code, path }),
      );

    expect(await issues({ time_range: '7d', start_date: '2026-01-01', end_date: '2026-01-31' })).toEqual([
      { code: 'invalid_value', path: 'start_date' },
      { code: 'invalid_value', path: 'end_date' },
    ]);
    expect(await issues({ time_range: 'custom', start_date: '2019-01-01', end_date: '2026-12-19' })).toEqual([
      { code: 'invalid_value', path: 'end_date' },
    ]);
    expect(await issues({ time_range: '7d', granularity: 'minute' })).toEqual([
      { code: 'invalid_value', path: 'granularity' },
    ]);
  });

  it('requires a timezone', async () => {
    expect((await rejected({ time_range: '7d', metrics: ['visitors'] })).issues).toEqual([
      {
        code: 'invalid_value',
        path: 'timezone',
        message: 'timezone is required. Use an IANA time zone identifier such as "Europe/Berlin" or "UTC".',
      },
    ]);
  });

  it('refuses a JSON body that is not an object', async () => {
    expect((await rejected([QUERY])).error).toBe('Invalid query');
  });

  it('refuses a filter with 5,000 values before querying', async () => {
    const values = Array.from({ length: 5_000 }, (_, i) => `/page-${i}`);

    const body = await rejected({ ...QUERY, filters: [{ dimension: 'page', operator: 'is', values }] });

    expect(body.issues).toEqual([
      { code: 'invalid_value', path: 'filters.0.values', message: 'A filter can have at most 100 values' },
    ]);
  });

  it('refuses an empty filter value instead of dropping the filter', async () => {
    const filters = [{ dimension: 'page', operator: 'is', values: ['/pricing', ''] }];

    const body = await rejected({ ...QUERY, metrics: ['avg_time_on_page'], filters });

    expect(body.issues).toEqual([
      {
        code: 'invalid_value',
        path: 'filters.0.values.1',
        message: 'A filter value can\'t be empty. To match rows without a value, use is_not with "*".',
      },
    ]);
  });
});

describe('POST /api/v1/query failures', () => {
  it('answers a failed query with a plain 500', async () => {
    keyFor();
    mocks.queryAnalytics.mockRejectedValueOnce(new Error('ClickHouse said: secret internals'));
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});

    const response = await post(QUERY);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Internal server error', code: 'internal_error' });
  });

  it('answers a query stopped at the time limit with 504 and a plain message', async () => {
    keyFor();
    mocks.queryAnalytics.mockRejectedValueOnce(new QueryTimeoutError(10));
    vi.spyOn(console, 'warn').mockImplementationOnce(() => {});

    const response = await post({ ...QUERY, metrics: ['sessions'] });

    expect(response.status).toBe(504);
    expect(await response.json()).toEqual({
      error:
        "The query took longer than 10 seconds and was stopped. Don't retry it automatically. Shorten the range or use fewer filters first.",
      code: 'query_timeout',
    });
  });

  it('answers a query stopped at the memory limit with 400 and a plain message', async () => {
    keyFor();
    mocks.queryAnalytics.mockRejectedValueOnce(new QueryMemoryLimitError(1));
    vi.spyOn(console, 'warn').mockImplementationOnce(() => {});

    const response = await post(QUERY);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error:
        'The query needed more than 1 GB of memory and was stopped. Shorten the range, or use fewer dimensions or metrics.',
      code: 'query_memory_limit',
    });
  });

  it('answers a query that found no free slot with 429 and a Retry-After of 5 seconds', async () => {
    keyFor();
    mocks.queryAnalytics.mockRejectedValueOnce(new TooManyQueriesError());

    const response = await post(QUERY);

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('5');
    expect(await response.json()).toEqual({
      error: 'Too many queries are running at once. Try again in a few seconds.',
      code: 'rate_limited',
    });
  });

  it('answers a failed key lookup with the same JSON 500, before querying', async () => {
    mocks.findDashboardApiKeyByHash.mockRejectedValueOnce(new Error('Postgres is down'));
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});

    const response = await post(QUERY);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Internal server error', code: 'internal_error' });
    expect(mocks.queryAnalytics).not.toHaveBeenCalled();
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
    expect(await response.json()).toEqual({ error: 'Method not allowed', code: 'method_not_allowed' });
  });
});
