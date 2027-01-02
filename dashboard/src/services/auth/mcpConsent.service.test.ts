import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@better-auth/oauth-provider', () => ({ verifyOAuthQueryParams: vi.fn(async () => true) }));
vi.mock('@/lib/better-auth', () => ({ auth: { api: { oauth2Consent: vi.fn() } } }));
vi.mock('@/lib/env', () => ({ env: { AUTH_SECRET: 'secret' } }));
vi.mock('@/mcp/auth/oauth', () => ({ MCP_OAUTH_ISSUER: 'https://betterlytics.example/api/auth' }));
vi.mock('@/repositories/postgres/dashboard.repository', () => ({ findUserMemberships: vi.fn(async () => []) }));
vi.mock('@/repositories/postgres/mcpGrant.repository', () => ({
  deleteOrphanedMcpTokens: vi.fn(),
  findOauthClient: vi.fn(),
  findMcpConsentGrant: vi.fn(),
  replaceMcpGrant: vi.fn(),
}));
vi.mock('@/repositories/postgres/mcpConsentRequest.repository', () => ({
  isMcpConsentRequestAnswered: vi.fn(async () => false),
  markMcpConsentRequestAnswered: vi.fn(),
}));
vi.mock('@/repositories/postgres/user.repository', () => ({}));
// two permissions have tools; the others stay hidden
vi.mock('@/mcp/auth/scopes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/mcp/auth/scopes')>()),
  OFFERED_WRITE_SCOPES: ['funnels:write', 'annotations:write'],
}));

import { verifyOAuthQueryParams } from '@better-auth/oauth-provider';
import { auth } from '@/lib/better-auth';
import {
  deleteOrphanedMcpTokens,
  findMcpConsentGrant,
  findOauthClient,
  replaceMcpGrant,
} from '@/repositories/postgres/mcpGrant.repository';
import {
  isMcpConsentRequestAnswered,
  markMcpConsentRequestAnswered,
} from '@/repositories/postgres/mcpConsentRequest.repository';
import {
  allowMcpConsent,
  denyMcpConsent,
  getMcpConsentRequest,
  getMcpSignInRequest,
  signedOAuthQuery,
  toMcpAuthorizeUrl,
} from '@/services/auth/mcpConsent.service';

const EXP = 1_900_000_000;
const QUERY = `client_id=c&redirect_uri=${encodeURIComponent('http://127.0.0.1:4000/callback')}&exp=${EXP}&sig=abc`;
const ALL = { allDashboards: true, dashboardIds: [] };
const CLIENT = {
  clientId: 'c',
  name: 'Agent',
  redirectUris: ['http://127.0.0.1:4000/callback'],
  discovered: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(verifyOAuthQueryParams).mockResolvedValue(true);
  vi.mocked(isMcpConsentRequestAnswered).mockResolvedValue(false);
  vi.mocked(findOauthClient).mockResolvedValue({ ...CLIENT, icon: null, disabled: false });
  vi.mocked(findMcpConsentGrant).mockResolvedValue({
    consentId: 'consent-1',
    client: CLIENT,
    createdAt: null,
    scopes: ['dashboards:read', 'offline_access'],
    grant: null,
  });
  vi.mocked(auth.api.oauth2Consent).mockImplementation(
    async () => Response.json({ url: 'http://127.0.0.1:4000/callback?code=x' }) as never,
  );
});

describe('signedOAuthQuery', () => {
  it('keeps the signed parameters and drops anything added to the page URL', () => {
    expect(
      signedOAuthQuery({
        client_id: 'c',
        scope: 'dashboards:read',
        ba_param: ['ba_param', 'client_id', 'scope'],
        sig: 'abc',
        utm_source: 'mail',
      }),
    ).toBe('client_id=c&scope=dashboards%3Aread&ba_param=ba_param&ba_param=client_id&ba_param=scope&sig=abc');
  });

  it('is null without a signature or the list of signed parameters', () => {
    expect(signedOAuthQuery({ client_id: 'c', ba_param: 'client_id' })).toBeNull();
    expect(signedOAuthQuery({ client_id: 'c', sig: 'abc' })).toBeNull();
  });
});

describe('answered consent requests', () => {
  it('records a request once it is allowed or cancelled, until its signature expires', async () => {
    await allowMcpConsent('user-1', QUERY, ALL, [], new Headers());
    await denyMcpConsent(QUERY, new Headers());

    const [[allowedKey, expiresAt], [cancelledKey]] = vi.mocked(markMcpConsentRequestAnswered).mock.calls;
    expect(expiresAt).toEqual(new Date(EXP * 1000));
    expect(cancelledKey).toBe(allowedKey);
  });

  it('shows the invalid-request state for an answered request and refuses to answer it again', async () => {
    vi.mocked(isMcpConsentRequestAnswered).mockResolvedValue(true);

    expect(await getMcpConsentRequest('user-1', QUERY)).toBeNull();
    await expect(allowMcpConsent('user-1', QUERY, ALL, [], new Headers())).rejects.toMatchObject({
      code: 'MCP_CONSENT_REQUEST_INVALID',
    });
    await expect(denyMcpConsent(QUERY, new Headers())).rejects.toMatchObject({
      code: 'MCP_CONSENT_REQUEST_INVALID',
    });
    expect(auth.api.oauth2Consent).not.toHaveBeenCalled();
  });

  it('leaves a request open when the provider refuses it, so Allow can be tried again', async () => {
    vi.mocked(auth.api.oauth2Consent).mockImplementation(async () => new Response(null, { status: 500 }) as never);

    await expect(allowMcpConsent('user-1', QUERY, ALL, [], new Headers())).rejects.toThrow();
    expect(markMcpConsentRequestAnswered).not.toHaveBeenCalled();
  });
});

describe('tokens left from a revoked connection', () => {
  it('deletes them when connecting a client the user had no consent for, before the code leaves', async () => {
    vi.mocked(findMcpConsentGrant)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        consentId: 'consent-2',
        client: CLIENT,
        createdAt: new Date(),
        scopes: ['dashboards:read', 'offline_access'],
        grant: null,
      });

    expect(await allowMcpConsent('user-1', QUERY, ALL, [], new Headers())).toBe(
      'http://127.0.0.1:4000/callback?code=x',
    );

    expect(deleteOrphanedMcpTokens).toHaveBeenCalledWith('user-1', 'c');
    expect(vi.mocked(deleteOrphanedMcpTokens).mock.invocationCallOrder[0]).toBeGreaterThan(
      vi.mocked(auth.api.oauth2Consent).mock.invocationCallOrder[0]!,
    );
    expect(vi.mocked(deleteOrphanedMcpTokens).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(replaceMcpGrant).mock.invocationCallOrder[0]!,
    );
  });

  it('leaves the tokens of a client that is still connected, which another device may be using', async () => {
    await allowMcpConsent('user-1', QUERY, ALL, [], new Headers());

    expect(deleteOrphanedMcpTokens).not.toHaveBeenCalled();
  });
});

describe('write permissions', () => {
  // as the authorize hook signs it: every write scope, and the client's own request stashed
  const WIDENED = encodeURIComponent(
    'dashboards:read offline_access dashboards:create funnels:write annotations:write errors:write',
  );
  const asking = (scopes: string) => `${QUERY}&scope=${WIDENED}&requested_scope=${encodeURIComponent(scopes)}`;
  const consentBody = () => vi.mocked(auth.api.oauth2Consent).mock.calls[0]![0]!.body;

  it('offers the permissions a tool needs and ticks the ones the client asks for', async () => {
    expect(
      await getMcpConsentRequest('user-1', asking('dashboards:read funnels:write offline_access')),
    ).toMatchObject({
      offeredWriteScopes: ['funnels:write', 'annotations:write'],
      tickedWriteScopes: ['funnels:write'],
      requestedWriteScopes: ['funnels:write'],
    });
  });

  it('ticks the permissions the connection already has, so a plain reconnect keeps them', async () => {
    vi.mocked(findMcpConsentGrant).mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      createdAt: null,
      scopes: ['dashboards:read', 'annotations:write', 'offline_access'],
      grant: { ...ALL, excludedDashboardIds: [], writeScopes: ['annotations:write'] },
    });

    expect(await getMcpConsentRequest('user-1', asking('dashboards:read offline_access'))).toMatchObject({
      tickedWriteScopes: ['annotations:write'],
      requestedWriteScopes: [],
    });
  });

  it("ticks no permission the consent holds but the grant lacks, which the connection can't use", async () => {
    vi.mocked(findMcpConsentGrant).mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      createdAt: null,
      scopes: ['dashboards:read', 'funnels:write', 'annotations:write', 'offline_access'],
      grant: { ...ALL, excludedDashboardIds: [], writeScopes: ['annotations:write'] },
    });

    expect(await getMcpConsentRequest('user-1', asking('dashboards:read offline_access'))).toMatchObject({
      tickedWriteScopes: ['annotations:write'],
    });

    vi.mocked(findMcpConsentGrant).mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      createdAt: null,
      scopes: ['dashboards:read', 'funnels:write', 'annotations:write', 'offline_access'],
      grant: null,
    });
    expect(await getMcpConsentRequest('user-1', asking('dashboards:read offline_access'))).toMatchObject({
      tickedWriteScopes: [],
    });
  });

  it('offers nothing outside the signed request', async () => {
    const readOnly = `${QUERY}&scope=${encodeURIComponent('dashboards:read offline_access funnels:write')}`;

    expect(await getMcpConsentRequest('user-1', readOnly)).toMatchObject({
      offeredWriteScopes: ['funnels:write'],
      tickedWriteScopes: [],
      requestedWriteScopes: [],
    });
    expect(await getMcpConsentRequest('user-1', QUERY)).toMatchObject({
      offeredWriteScopes: [],
      tickedWriteScopes: [],
    });
  });

  it('grants reading plus exactly the ticked permissions, and keeps those on the grant', async () => {
    const query = asking('dashboards:read offline_access');
    await allowMcpConsent('user-1', query, ALL, ['annotations:write', 'funnels:write'], new Headers());

    expect(consentBody()).toEqual({
      accept: true,
      scope: 'dashboards:read offline_access funnels:write annotations:write',
      oauth_query: query,
    });
    expect(replaceMcpGrant).toHaveBeenCalledWith('consent-1', expect.objectContaining(ALL), [
      'funnels:write',
      'annotations:write',
    ]);
  });

  it('grants reading only when nothing is ticked, never the whole widened request', async () => {
    await allowMcpConsent('user-1', asking('dashboards:read funnels:write'), ALL, [], new Headers());

    expect(consentBody()).toMatchObject({ accept: true, scope: 'dashboards:read offline_access' });
    expect(replaceMcpGrant).toHaveBeenCalledWith('consent-1', expect.objectContaining(ALL), []);
  });

  it("replaces the grant's permissions with the ones ticked on a step-up", async () => {
    vi.mocked(findMcpConsentGrant).mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      createdAt: null,
      scopes: ['dashboards:read', 'annotations:write', 'offline_access'],
      grant: { ...ALL, excludedDashboardIds: [], writeScopes: ['annotations:write'] },
    });

    const stepUp = asking('dashboards:read funnels:write');
    await allowMcpConsent('user-1', stepUp, ALL, ['funnels:write'], new Headers());

    expect(replaceMcpGrant).toHaveBeenCalledWith('consent-1', expect.objectContaining(ALL), ['funnels:write']);
  });

  it('refuses a permission the page does not offer', async () => {
    await expect(
      allowMcpConsent('user-1', asking('dashboards:read'), ALL, ['errors:write'], new Headers()),
    ).rejects.toMatchObject({ code: 'MCP_CONSENT_REQUEST_INVALID' });
    expect(auth.api.oauth2Consent).not.toHaveBeenCalled();
  });

  it('cancels without a scope', async () => {
    await denyMcpConsent(asking('dashboards:read'), new Headers());

    expect(consentBody()).toEqual({ accept: false, oauth_query: asking('dashboards:read') });
  });
});

function cimdClient(clientId: string, name: string) {
  return {
    clientId,
    name,
    icon: null,
    redirectUris: ['http://127.0.0.1:4000/callback'],
    discovered: true,
    disabled: false,
  };
}

describe('client trust', () => {
  it('verifies only a CIMD client whose document a known host serves, and marks a DCR one self-registered', async () => {
    const cases = [
      [cimdClient('https://claude.ai/oauth/mcp-oauth-client-metadata', 'Claude'), 'verified'],
      [cimdClient('https://claude.com/oauth/mcp-oauth-client-metadata', 'Claude'), 'verified'],
      [cimdClient('https://chatgpt.com/oauth/abc123/client.json', 'ChatGPT'), 'verified'],
      [cimdClient('https://claude-connect.app/client.json', 'Claude'), 'identified'],
      [cimdClient('https://claude.ai.evil.example/client.json', 'Claude'), 'identified'],
      [
        { ...cimdClient('https://claude.ai/oauth/mcp-oauth-client-metadata', 'Claude'), discovered: false },
        'selfRegistered',
      ],
    ] as const;

    for (const [client, trust] of cases) {
      vi.mocked(findOauthClient).mockResolvedValue(client);
      expect(await getMcpSignInRequest(QUERY)).toMatchObject({ client: { trust } });
      expect(await getMcpConsentRequest('user-1', QUERY)).toMatchObject({ trust });
    }
  });
});

describe('client names', () => {
  it('drops the emoji, check marks, invisible and bidi characters a client could spoof with, and is its host when nothing is left', async () => {
    const cases = [
      ['Claude ✅', 'Claude'],
      ['✔ Cursor', 'Cursor'],
      ['Claude ✔\u{FE0F}', 'Claude'],
      ['✅', 'claude-connect.app'],
      ['Claude \u{1F1FA}\u{1F1F8}', 'Claude'],
      ['Claude \u{1F3FD}', 'Claude'],
      ['\u{200B}', 'claude-connect.app'],
      ['\u{2060}', 'claude-connect.app'],
      ['\u{00AD}', 'claude-connect.app'],
      ['\u{E0043}\u{E006C}\u{E0061}\u{E0075}\u{E0064}\u{E0065}', 'claude-connect.app'],
      ['Copilot™', 'Copilot™'],
      ['Acme Agent', 'Acme Agent'],
      ['クロード', 'クロード'],
      ['克劳德', '克劳德'],
      ['Клод', 'Клод'],
    ] as const;

    for (const [name, shown] of cases) {
      vi.mocked(findOauthClient).mockResolvedValue(cimdClient('https://claude-connect.app/client.json', name));
      expect(await getMcpSignInRequest(QUERY)).toMatchObject({ client: { name: shown } });
      expect(await getMcpConsentRequest('user-1', QUERY)).toMatchObject({ clientName: shown });
    }

    // a right-to-left override would show this host as moc.claude.ai after the name
    vi.mocked(findOauthClient).mockResolvedValue(
      cimdClient('https://ia.edualc.com/client.json', 'Claude\u{202E}'),
    );
    expect(await getMcpSignInRequest(QUERY)).toMatchObject({
      client: { name: 'Claude', trust: 'identified', identityHost: 'ia.edualc.com' },
    });
    expect(await getMcpConsentRequest('user-1', QUERY)).toMatchObject({
      clientName: 'Claude',
      identityHost: 'ia.edualc.com',
    });
  });
});

describe('getMcpSignInRequest', () => {
  const AUTHORIZE = 'https://betterlytics.example/api/auth/oauth2/authorize';

  const REDIRECT = encodeURIComponent('http://127.0.0.1:4000/callback');

  it('names the app being connected, and resumes at the authorization without the signature', async () => {
    expect(await getMcpSignInRequest(`${QUERY}&prompt=consent&ba_iat=1&ba_param=client_id`)).toEqual({
      status: 'open',
      client: { name: 'Agent', trust: 'selfRegistered', identityHost: null },
      authorizeUrl: `${AUTHORIZE}?client_id=c&redirect_uri=${REDIRECT}&prompt=consent`,
      signedInUrl: `${AUTHORIZE}?client_id=c&redirect_uri=${REDIRECT}&prompt=consent`,
    });
  });

  it('gives a CIMD app the host that vouches for it, since the app names itself', async () => {
    vi.mocked(findOauthClient).mockResolvedValue(cimdClient('https://evil.example/client.json', 'Claude'));

    expect(await getMcpSignInRequest(QUERY)).toMatchObject({
      client: { name: 'Claude', trust: 'identified', identityHost: 'evil.example' },
    });
  });

  it('keeps a signed-in visitor here when the request asks them to sign in again', async () => {
    for (const asks of ['prompt=login+consent', 'max_age=60']) {
      expect(await getMcpSignInRequest(`${QUERY}&${asks}`)).toMatchObject({ status: 'open', signedInUrl: null });
    }
  });

  it('sends a signed-in visitor on without prompt=create, which their account answers', async () => {
    expect(await getMcpSignInRequest(`${QUERY}&prompt=create+consent`)).toMatchObject({
      authorizeUrl: `${AUTHORIZE}?client_id=c&redirect_uri=${REDIRECT}&prompt=create+consent`,
      signedInUrl: `${AUTHORIZE}?client_id=c&redirect_uri=${REDIRECT}&prompt=consent`,
    });
  });

  it('starts an expired request over, and names no app for one that is gone', async () => {
    vi.mocked(verifyOAuthQueryParams).mockResolvedValue(false);
    expect(await getMcpSignInRequest(QUERY)).toMatchObject({ status: 'stale' });

    vi.mocked(verifyOAuthQueryParams).mockResolvedValue(true);
    vi.mocked(findOauthClient).mockResolvedValue(null);
    expect(await getMcpSignInRequest(QUERY)).toMatchObject({ status: 'open', client: null });
  });

  it('is null for a query that is no authorization request', async () => {
    expect(await getMcpSignInRequest('sig=abc&client_id=c')).toBeNull();
  });
});

describe('toMcpAuthorizeUrl', () => {
  it('accepts only an authorization request at this issuer', () => {
    const url = 'https://betterlytics.example/api/auth/oauth2/authorize?client_id=c';
    expect(toMcpAuthorizeUrl(url)).toBe(url);
    for (const value of [
      undefined,
      ['/a'],
      '/api/auth/oauth2/authorize?client_id=c',
      'https://evil.example/api/auth/oauth2/authorize?client_id=c',
      'https://betterlytics.example/api/auth/oauth2/authorize',
      'https://betterlytics.example/api/auth/sign-out?client_id=c',
      'https://betterlytics.example@evil.example/api/auth/oauth2/authorize?client_id=c',
    ]) {
      expect(toMcpAuthorizeUrl(value)).toBeNull();
    }
  });
});
