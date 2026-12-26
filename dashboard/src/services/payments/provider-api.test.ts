import { beforeEach, describe, expect, it, vi } from 'vitest';
import { register } from 'prom-client';
import { z } from 'zod';
import { definePaymentProvider } from './provider';
import { createProviderApi } from './provider-api';

const provider = definePaymentProvider({
  id: 'stripe',
  name: 'Test',
  credentials: { apiKey: { pattern: /^key_\w+$/, placeholder: 'key_…' } },
  createKey: { url: 'https://example.com', isPrefilled: false },
  checkoutCode: '',
  linkParameter: 'ref',
  permissions: {},
  checkoutHosts: [],
  modeOf: () => 'live',
  request: ({ apiKey }) => ({
    baseUrl: 'https://api.example.com',
    headers: { Authorization: `Bearer ${apiKey}` },
  }),
  permissionsIn: (refusal) => refusal.match(/perm_\w+/g) ?? [],
  check: async () => ({ ok: true }),
  hasPayment: async () => true,
  async *read() {},
});

const fetchMock = vi.fn<typeof fetch>();
const sleep = vi.fn(async () => {});
const api = createProviderApi(provider, { apiKey: 'key_1' }, 'live', { fetch: fetchMock, sleep });
const Schema = z.object({ id: z.string() });

const answer = (status: number, body: unknown = {}, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers });

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockReset();
  register.resetMetrics();
});

describe('createProviderApi', () => {
  it('signs the request, sends lists as repeated parameters and never follows a redirect', async () => {
    fetchMock.mockResolvedValue(answer(200, { id: '1' }));
    await api.get('read', '/things', Schema, { limit: '1', name: ['a', 'b'] });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('https://api.example.com/things?limit=1&name=a&name=b');
    expect(init).toMatchObject({ headers: { Authorization: 'Bearer key_1' }, redirect: 'error' });
  });

  it('drops every field the schema does not list', async () => {
    fetchMock.mockResolvedValue(answer(200, { id: '1', email: 'ann@example.com' }));
    expect(await api.get('read', '/things/1', Schema)).toEqual({ id: '1' });
  });

  it('asks nothing more once its job was given up', async () => {
    const job = new AbortController();
    const ofJob = createProviderApi(provider, { apiKey: 'key_1' }, 'live', {
      fetch: fetchMock,
      sleep: async () => job.abort(),
      signal: job.signal,
    });
    fetchMock.mockResolvedValue(answer(503));

    await expect(ofJob.get('read', '/things', Schema)).rejects.toThrow('aborted');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('waits as long as the provider asks before it tries again', async () => {
    fetchMock
      .mockResolvedValueOnce(answer(429, {}, { 'retry-after': '7' }))
      .mockResolvedValueOnce(answer(503))
      .mockResolvedValueOnce(answer(200, { id: '1' }));

    expect(await api.get('read', '/things/1', Schema)).toEqual({ id: '1' });
    expect(sleep.mock.calls).toEqual([[7000], [2000]]);
  });

  it('gives up after three attempts, and at once when trying again is no use', async () => {
    fetchMock.mockImplementation(async () => {
      throw new TypeError('fetch failed');
    });
    await expect(api.get('read', '/things/1', Schema)).rejects.toMatchObject({ code: 'unavailable' });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    fetchMock.mockReset().mockResolvedValue(answer(401));
    await expect(api.get('read', '/things/1', Schema)).rejects.toMatchObject({ code: 'invalid_credentials' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('tells an object that is gone from a missing address', async () => {
    fetchMock.mockImplementation(async () => answer(404));

    expect(await api.find('read', '/things/1', Schema)).toBeNull();
    await expect(api.get('list', '/things', Schema)).rejects.toMatchObject({ code: 'unexpected_response' });

    const metrics = await register.metrics();
    expect(metrics).toContain('operation="read",outcome="not_found"} 1');
    expect(metrics).toContain('operation="list",outcome="unexpected_response"} 1');
  });

  it('passes on the permission a refusal names, and nothing else of it', async () => {
    fetchMock.mockResolvedValue(answer(403, { message: 'ann@example.com lacks perm_read' }));

    const error = await api.get('read', '/things', Schema).catch((e) => e);
    expect(error).toMatchObject({ code: 'missing_permission', permissions: ['perm_read'] });
    expect(JSON.stringify(error) + String(error)).not.toContain('ann@example.com');
  });

  it('counts an answer it cannot read as one, so that a change at the provider shows', async () => {
    fetchMock.mockResolvedValue(new Response('<html>', { status: 200 }));
    await expect(api.get('read', '/things', Schema)).rejects.toMatchObject({ code: 'unexpected_response' });

    expect(await register.metrics()).toContain(
      'payment_provider_requests_total{provider="stripe",operation="read",outcome="unexpected_response"} 1',
    );
  });
});
