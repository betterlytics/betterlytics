import { describe, it, expect, vi, beforeAll } from 'vitest';
import { createHash, randomBytes } from 'node:crypto';

// The real auth config and handler on an in-memory database: which scopes a connection asks for, is offered and gets
// on its tokens. A call also needs each write scope on the grant our consent page stores, which these requests skip.
const BASE = 'http://localhost:3000';
const REDIRECT_URI = 'http://127.0.0.1:33418/callback';
const CIMD_CLIENT_ID = 'https://client.example/oauth/metadata.json';

vi.mock('@/lib/env', () => ({
  env: {
    AUTH_URL: 'http://localhost:3000',
    AUTH_SECRET: 'test-auth-secret-that-is-long-enough-for-better-auth',
    AUTH_TRUSTED_PROXIES: [],
    PUBLIC_BASE_URL: 'http://localhost:3000',
    IS_CLOUD: true,
  },
}));
const memory = vi.hoisted(() => {
  const db: Record<string, Record<string, unknown>[]> = {};
  const client = (clientId: string) => db.oauthClient?.find((row) => row.clientId === clientId);
  const scopesOf = (clientId: string): string[] => {
    const stored = client(clientId)?.scopes;
    return typeof stored === 'string' ? JSON.parse(stored) : ((stored as string[] | undefined) ?? []);
  };
  const setScopes = (clientId: string, scopes: readonly string[]) => {
    const row = client(clientId)!;
    row.scopes = typeof row.scopes === 'string' ? JSON.stringify(scopes) : [...scopes];
  };
  return { db, client, scopesOf, setScopes, widen: true };
});

vi.mock('@/lib/feature-flags', () => ({ isFeatureEnabled: () => true }));
vi.mock('@/lib/postgres', () => ({ default: {} }));
vi.mock('@/lib/better-auth-prisma', () => ({ authPrisma: {} }));
vi.mock('better-auth/adapters/prisma', async () => {
  const { memoryAdapter } = await import('better-auth/adapters/memory');
  const { getAuthTables } = await import('better-auth/db');
  return {
    prismaAdapter:
      () =>
      (options: Parameters<typeof getAuthTables>[0]): ReturnType<ReturnType<typeof memoryAdapter>> => {
        for (const table of Object.values(getAuthTables(options))) memory.db[table.modelName] ??= [];
        return memoryAdapter(memory.db)(options);
      },
  };
});
// the rows the repository's update picks, on the in-memory clients
vi.mock('@/repositories/postgres/mcpGrant.repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/repositories/postgres/mcpGrant.repository')>()),
  widenMcpClientScopes: async (clientId: string, scopes: readonly string[]) => {
    const held = memory.scopesOf(clientId);
    const selfRegistered = memory.client(clientId) && !memory.client(clientId)!.clientDiscoveryId;
    if (
      memory.widen &&
      selfRegistered &&
      held.includes('dashboards:read') &&
      !scopes.every((s) => held.includes(s))
    ) {
      memory.setScopes(clientId, scopes);
    }
  },
}));
vi.mock('better-auth/next-js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('better-auth/next-js')>()),
  nextCookies: () => ({ id: 'next-cookies' }),
}));
vi.mock('@better-auth/cimd/node', () => ({
  fetchClientMetadataResource: async () =>
    Response.json({
      client_id: CIMD_CLIENT_ID,
      client_name: 'CIMD agent',
      redirect_uris: [REDIRECT_URI],
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    }),
}));
vi.mock('@/repositories/postgres/user.repository', () => ({
  findUserById: vi.fn(async () => null),
  findUserByEmail: vi.fn(async () => null),
  findCredentialAccount: vi.fn(async () => null),
  touchUserLastActive: vi.fn(),
}));
vi.mock('@/repositories/postgres/resetToken.repository', () => ({
  RESET_TOKEN_PREFIX: 'reset-password:',
  findResetTokenUserId: vi.fn(),
  deleteUserResetTokens: vi.fn(),
}));
vi.mock('@/services/auth/signupGate.service', () => ({ getSignupAllowance: async () => 'registration_enabled' }));
vi.mock('@/services/account/userSettings.service', () => ({
  createDefaultUserSettings: vi.fn(),
  getUserSettings: vi.fn(),
}));
vi.mock('@/services/billing/subscription.service', () => ({ createFreeSubscriptionForUser: vi.fn() }));
vi.mock('@/services/account/verification.service', () => ({
  sendVerificationEmail: vi.fn(),
  VERIFICATION_LINK_EXPIRY_SECONDS: 86400,
}));
vi.mock('@/services/auth/twoFactorNotification.service', () => ({ sendTwoFactorChangedNotification: vi.fn() }));
vi.mock('@/constants/cookies', () => ({ setLocaleCookie: vi.fn() }));

import { GET as authGet, POST as authPost } from '@/app/api/auth/[...all]/route';
import { GET as getProtectedResourceMetadata } from '@/app/.well-known/oauth-protected-resource/[[...path]]/route';
import { GET as getAuthorizationServerMetadata } from '@/app/.well-known/oauth-authorization-server/[[...path]]/route';

const READ = ['dashboards:read', 'offline_access'];
const WRITES = ['dashboards:create', 'funnels:write', 'annotations:write', 'errors:write'];

const b64url = (data: Buffer) => data.toString('base64url');

function authRequest(path: string, init: RequestInit = {}) {
  const request = new Request(`${BASE}/api/auth${path}`, init);
  return request.method === 'POST' ? authPost(request) : authGet(request);
}

let cookie = '';

beforeAll(async () => {
  const signUp = await authRequest('/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      email: 'scope-owner@example.com',
      password: 'Correct-horse-1',
      name: 'Owner',
      acceptedTerms: true,
    }),
  });
  expect(signUp.status).toBe(200);
  cookie = signUp.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
});

async function registerClient(scope?: string): Promise<string> {
  const response = await authRequest('/oauth2/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: 'DCR agent',
      redirect_uris: [REDIRECT_URI],
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      ...(scope ? { scope } : {}),
    }),
  });
  expect(response.status).toBe(201);
  return (await response.json()).client_id;
}

/** Authorize as the client would, and return the consent page's signed query. */
async function toConsent(clientId: string, scope?: string) {
  const verifier = b64url(randomBytes(32));
  const authorize = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    state: 'state-1',
    code_challenge: b64url(createHash('sha256').update(verifier).digest()),
    code_challenge_method: 'S256',
    ...(scope === undefined ? {} : { scope }),
  });
  const response = await authRequest(`/oauth2/authorize?${authorize}`, { headers: { cookie } });
  const consentPage = new URL(response.headers.get('location') ?? '', BASE);
  expect(consentPage.pathname, response.headers.get('location') ?? `${response.status}`).toBe('/consent');
  return { clientId, verifier, query: consentPage.searchParams };
}

async function tokenRequest(clientId: string, body: Record<string, string>) {
  return authRequest('/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, ...body }),
  });
}

/** Accept the consent with the scope the consent page submits, and redeem the code. */
async function allow(request: Awaited<ReturnType<typeof toConsent>>, scope: string) {
  const consent = await authRequest('/oauth2/consent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ accept: true, scope, oauth_query: request.query.toString() }),
  });
  const { url } = await consent.json();
  const code = new URL(url).searchParams.get('code');
  expect(code).toBeTruthy();

  const response = await tokenRequest(request.clientId, {
    grant_type: 'authorization_code',
    code: code!,
    redirect_uri: REDIRECT_URI,
    code_verifier: request.verifier,
  });
  const tokens = await response.json();
  expect(response.status, JSON.stringify(tokens)).toBe(200);
  return tokens as { access_token: string; refresh_token: string; scope: string };
}

function claimedScopes(accessToken: string): string[] {
  const claims = JSON.parse(Buffer.from(accessToken.split('.')[1]!, 'base64url').toString());
  return (claims.scope as string).split(' ').sort();
}

describe('MCP OAuth scopes', () => {
  it('advertises reading only, so a first connect asks for nothing more', async () => {
    const resource = await getProtectedResourceMetadata(
      new Request(`${BASE}/.well-known/oauth-protected-resource/api/mcp`),
      { params: Promise.resolve({ path: ['api', 'mcp'] }) },
    );
    const server = await getAuthorizationServerMetadata(
      new Request(`${BASE}/.well-known/oauth-authorization-server/api/auth`),
      { params: Promise.resolve({ path: ['api', 'auth'] }) },
    );

    expect((await resource.json()).scopes_supported).toEqual(['dashboards:read']);
    expect((await server.json()).scopes_supported).toEqual(READ);
  });

  it("sends consent every write permission to offer, with the client's own request signed beside it", async () => {
    const { query } = await toConsent(await registerClient(), 'dashboards:read');

    expect(query.get('scope')?.split(' ').sort()).toEqual([...READ, ...WRITES].sort());
    expect(query.get('requested_scope')).toBe('dashboards:read offline_access');
    expect(query.getAll('ba_param')).toContain('requested_scope');
  });

  it('reads only for a client that names no scope, instead of every scope it registered', async () => {
    const request = await toConsent(await registerClient());

    expect(request.query.get('requested_scope')).toBe('dashboards:read offline_access');
  });

  it('puts exactly the ticked scopes on the token, not the widened request, and a refresh keeps them', async () => {
    const request = await toConsent(await registerClient(), 'dashboards:read');
    const tokens = await allow(request, 'dashboards:read offline_access funnels:write');

    expect(claimedScopes(tokens.access_token)).toEqual(['dashboards:read', 'funnels:write', 'offline_access']);

    const refreshed = await tokenRequest(request.clientId, {
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
    });
    expect(claimedScopes((await refreshed.json()).access_token)).toEqual([
      'dashboards:read',
      'funnels:write',
      'offline_access',
    ]);
  });

  it('reads only when nothing is ticked', async () => {
    const tokens = await allow(await toConsent(await registerClient(), 'dashboards:read'), READ.join(' '));

    expect(claimedScopes(tokens.access_token)).toEqual(READ);
  });

  it('adds a permission only through a new consent, never through a refresh', async () => {
    const request = await toConsent(await registerClient(), 'dashboards:read');
    const tokens = await allow(request, READ.join(' '));

    const refreshed = await tokenRequest(request.clientId, {
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
      scope: 'dashboards:read offline_access funnels:write',
    });
    expect(refreshed.status).toBe(400);
    expect((await refreshed.json()).error).toBe('invalid_scope');

    // the step-up after a 403: the client authorizes again with the challenged scope
    const stepUp = await toConsent(request.clientId, 'dashboards:read funnels:write');
    expect(stepUp.query.get('requested_scope')).toBe('dashboards:read funnels:write offline_access');
    const upgraded = await allow(stepUp, 'dashboards:read offline_access funnels:write');
    expect(claimedScopes(upgraded.access_token)).toEqual(['dashboards:read', 'funnels:write', 'offline_access']);
  });

  it('lets a client that registered asking for reading only be offered writes and get them on its token', async () => {
    const request = await toConsent(await registerClient('dashboards:read offline_access'), 'dashboards:read');
    const tokens = await allow(request, 'dashboards:read offline_access annotations:write');

    expect(claimedScopes(tokens.access_token)).toContain('annotations:write');
  });

  it('lets a client that registered when fewer scopes existed connect again, holding every scope', async () => {
    const clientId = await registerClient();
    const stale = () => memory.setScopes(clientId, READ);
    const authorize = (scope: string) =>
      authRequest(
        `/oauth2/authorize?${new URLSearchParams({
          response_type: 'code',
          client_id: clientId,
          redirect_uri: REDIRECT_URI,
          state: 'state-1',
          code_challenge: b64url(createHash('sha256').update('verifier').digest()),
          code_challenge_method: 'S256',
          scope,
        })}`,
        { headers: { cookie } },
      );

    // as registered during a rollback to before the write scopes, without the hook's update
    stale();
    memory.widen = false;
    const refused = new URL((await authorize('dashboards:read')).headers.get('location') ?? '', BASE);
    memory.widen = true;
    expect(refused.searchParams.get('error')).toBe('invalid_scope');

    stale();
    const { query } = await toConsent(clientId, 'dashboards:read');

    expect(query.get('scope')?.split(' ').sort()).toEqual([...READ, ...WRITES].sort());
    expect(memory.scopesOf(clientId).sort()).toEqual([...READ, ...WRITES].sort());
  });

  it('offers a CIMD client the same permissions', async () => {
    const tokens = await allow(
      await toConsent(CIMD_CLIENT_ID, 'dashboards:read'),
      'dashboards:read offline_access errors:write',
    );

    expect(claimedScopes(tokens.access_token)).toEqual(['dashboards:read', 'errors:write', 'offline_access']);
  });
});
