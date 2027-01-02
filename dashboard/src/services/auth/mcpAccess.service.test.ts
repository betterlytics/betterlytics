import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  findUserById: vi.fn(),
  findMcpConsentGrant: vi.fn(),
  touchMcpGrantLastUsed: vi.fn(),
  findUserMemberships: vi.fn(),
  updateMcpTokenLastUsed: vi.fn(),
}));

vi.mock('next-intl/server', () => ({ getTranslations: vi.fn(async () => (key: string) => key) }));
vi.mock('@/repositories/postgres/user.repository', () => ({ findUserById: mocks.findUserById }));
vi.mock('@/repositories/postgres/mcpGrant.repository', () => ({
  findMcpConsentGrant: mocks.findMcpConsentGrant,
  touchMcpGrantLastUsed: mocks.touchMcpGrantLastUsed,
}));
vi.mock('@/repositories/postgres/mcpToken.repository', () => ({
  updateMcpTokenLastUsed: mocks.updateMcpTokenLastUsed,
}));
vi.mock('@/repositories/postgres/dashboard.repository', () => ({
  findUserMemberships: mocks.findUserMemberships,
}));

import {
  assertPickedDashboardsAvailable,
  grantedDashboards,
  selectionKeepingExclusions,
  resolveOAuthMcpContext,
  resolveTokenMcpContext,
} from '@/services/auth/mcpAccess.service';

const MEMBERSHIPS = [
  {
    dashboardId: 'dash-new',
    siteId: 'site-new',
    domain: 'new.example.com',
    role: 'owner' as const,
    aiAccessEnabled: true,
  },
  {
    dashboardId: 'dash-a',
    siteId: 'site-a',
    domain: 'a.example.com',
    role: 'viewer' as const,
    aiAccessEnabled: true,
  },
];
// the dashboard as a call reads it
const NEW = { dashboardId: 'dash-new', siteId: 'site-new', domain: 'new.example.com', role: 'owner' };
const A = { dashboardId: 'dash-a', siteId: 'site-a', domain: 'a.example.com', role: 'viewer' };
const withAiAccessOff = (dashboardId: string) =>
  MEMBERSHIPS.map((m) => (m.dashboardId === dashboardId ? { ...m, aiAccessEnabled: false } : m));

const ISSUED_AT = 1_795_000_000;
// what every connection consented to before write scopes, and what its access tokens carry
const READ = ['dashboards:read', 'offline_access'];

// registered through open DCR, so settings mark it unverified
const CLIENT = {
  clientId: 'client-1',
  name: 'Claude Code',
  redirectUris: ['http://localhost:33418/callback'],
  discovered: false,
};

const connectionContext = (rest: object) => ({
  userId: 'user-1',
  credentialKind: 'oauth',
  credentialId: 'oauth-consent:consent-1',
  credentialName: 'Claude Code',
  clientTrust: 'selfRegistered',
  writeScopes: [],
  ...rest,
});
const tokenContext = (rest: object) => ({
  userId: 'user-1',
  credentialKind: 'token',
  credentialId: 'mcp-token:token-1',
  credentialName: 'Laptop',
  clientTrust: null,
  writeScopes: [],
  ...rest,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.findUserById.mockResolvedValue({ id: 'user-1', deletedAt: null, disabledAt: null });
  mocks.findUserMemberships.mockResolvedValue(MEMBERSHIPS);
  mocks.touchMcpGrantLastUsed.mockResolvedValue(undefined);
  mocks.updateMcpTokenLastUsed.mockResolvedValue(undefined);
});

describe('grantedDashboards', () => {
  it('reads every membership, joined later or not, under All dashboards', () => {
    expect(
      grantedDashboards({ allDashboards: true, dashboardIds: [] }, MEMBERSHIPS).map((d) => d.dashboardId),
    ).toEqual(['dash-new', 'dash-a']);
  });

  it('reads only the picked dashboards the user is still a member of, with the current role', () => {
    expect(
      grantedDashboards({ allDashboards: false, dashboardIds: ['dash-a', 'dash-left'] }, MEMBERSHIPS),
    ).toEqual([MEMBERSHIPS[1]]);
  });

  it('reads nothing for a consent without a grant', () => {
    expect(grantedDashboards(null, MEMBERSHIPS)).toEqual([]);
  });

  it('leaves out a dashboard removed from All dashboards and keeps the others, joined later or not', () => {
    expect(
      grantedDashboards(
        { allDashboards: true, dashboardIds: [], excludedDashboardIds: ['dash-a'] },
        MEMBERSHIPS,
      ).map((d) => d.dashboardId),
    ).toEqual(['dash-new']);
  });

  it('keeps a granted dashboard whose AI access is off, so turning it back on restores it', () => {
    expect(
      grantedDashboards({ allDashboards: false, dashboardIds: ['dash-a'] }, withAiAccessOff('dash-a')),
    ).toEqual([{ ...MEMBERSHIPS[1], aiAccessEnabled: false }]);
  });
});

describe('resolveOAuthMcpContext', () => {
  it("keys the context on the consent and lists the grant's dashboards", async () => {
    mocks.findMcpConsentGrant.mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      scopes: READ,
      grant: { allDashboards: false, dashboardIds: ['dash-a'] },
    });

    expect(await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ)).toEqual(
      connectionContext({ dashboards: [A], aiAccessDisabledDashboardIds: [] }),
    );
    expect(mocks.findMcpConsentGrant).toHaveBeenCalledWith('user-1', 'client-1');
  });

  it('names the connection by its client as settings do, with how far we vouch for that client', async () => {
    const credentialOf = async (client: object) => {
      mocks.findMcpConsentGrant.mockResolvedValue({ consentId: 'consent-1', client, scopes: READ, grant: null });
      const context = await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ);
      return { name: context?.credentialName, trust: context?.clientTrust };
    };

    expect(
      await credentialOf({
        clientId: 'https://claude.ai/oauth/claude-code-client-metadata',
        name: 'Claude Code',
        redirectUris: [],
        discovered: true,
      }),
    ).toEqual({ name: 'Claude Code', trust: 'verified' });
    expect(
      await credentialOf({ ...CLIENT, clientId: 'https://agent.example/client.json', discovered: true }),
    ).toEqual({ name: 'Claude Code', trust: 'identified' });
    expect(await credentialOf({ ...CLIENT, name: '✅ Claude' })).toEqual({
      name: 'Claude',
      trust: 'selfRegistered',
    });
    expect(await credentialOf({ ...CLIENT, name: null })).toEqual({
      name: 'localhost:33418',
      trust: 'selfRegistered',
    });
  });

  it('writes only with a scope on both the access token and the current consent', async () => {
    mocks.findMcpConsentGrant.mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      // reconnected without annotations, and with errors the token was issued before
      scopes: [...READ, 'funnels:write', 'errors:write'],
      grant: { allDashboards: false, dashboardIds: ['dash-a'], writeScopes: ['funnels:write', 'errors:write'] },
    });
    const tokenScopes = ['dashboards:read', 'annotations:write', 'funnels:write', 'offline_access'];

    expect((await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, tokenScopes))?.writeScopes).toEqual([
      'funnels:write',
    ]);
  });

  it('grants no write the consent holds but the grant lacks, as after a rollback or a consent posted to the provider', async () => {
    // the pre-write consent page, or a consent posted straight to the provider, stores every scope it is sent
    const everyScope = [...READ, 'dashboards:create', 'funnels:write', 'annotations:write', 'errors:write'];
    const writeScopesWith = async (grant: { writeScopes: string[] } | null) => {
      mocks.findMcpConsentGrant.mockResolvedValue({
        consentId: 'consent-1',
        client: CLIENT,
        scopes: everyScope,
        grant: grant && { allDashboards: true, dashboardIds: [], ...grant },
      });
      return (await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, everyScope))?.writeScopes;
    };

    expect(await writeScopesWith({ writeScopes: [] })).toEqual([]);
    expect(await writeScopesWith(null)).toEqual([]);
    expect(await writeScopesWith({ writeScopes: ['annotations:write'] })).toEqual(['annotations:write']);
  });

  it('stays valid with an empty list when the user left every picked dashboard', async () => {
    mocks.findMcpConsentGrant.mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      scopes: READ,
      grant: { allDashboards: false, dashboardIds: ['dash-left'] },
    });

    expect(await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ)).toEqual(
      connectionContext({ dashboards: [], aiAccessDisabledDashboardIds: [] }),
    );
  });

  it.each([
    ['the consent was revoked', null, { deletedAt: null, disabledAt: null }],
    ['the user is disabled', { consentId: 'c', grant: null }, { deletedAt: null, disabledAt: new Date() }],
    ['the user is deleted', { consentId: 'c', grant: null }, { deletedAt: new Date(), disabledAt: null }],
  ])('authorizes nothing once %s', async (_case, consent, user) => {
    mocks.findMcpConsentGrant.mockResolvedValue(consent);
    mocks.findUserById.mockResolvedValue({ id: 'user-1', ...user });

    expect(await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ)).toBeNull();
    expect(mocks.touchMcpGrantLastUsed).not.toHaveBeenCalled();
  });

  it('refuses a token issued before the consent: revoked, then the client connected again', async () => {
    mocks.findMcpConsentGrant.mockResolvedValue({
      consentId: 'consent-2',
      client: CLIENT,
      createdAt: new Date((ISSUED_AT + 1) * 1000),
      scopes: READ,
      grant: { allDashboards: true, dashboardIds: [] },
    });

    expect(await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ)).toBeNull();
    expect(mocks.touchMcpGrantLastUsed).not.toHaveBeenCalled();
  });

  it('accepts a token issued in the second the consent was created', async () => {
    mocks.findMcpConsentGrant.mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      createdAt: new Date(ISSUED_AT * 1000),
      scopes: READ,
      grant: { allDashboards: true, dashboardIds: [] },
    });

    expect(await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ)).toEqual(
      connectionContext({ dashboards: [NEW, A], aiAccessDisabledDashboardIds: [] }),
    );
  });

  it('stays valid and names the dashboard whose AI access is off instead of reading it', async () => {
    mocks.findMcpConsentGrant.mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      scopes: READ,
      grant: { allDashboards: true, dashboardIds: [], excludedDashboardIds: [] },
    });
    mocks.findUserMemberships.mockResolvedValue(withAiAccessOff('dash-a'));

    expect(await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ)).toEqual(
      connectionContext({ dashboards: [NEW], aiAccessDisabledDashboardIds: ['dash-a'] }),
    );
  });

  it('reads the dashboard again on the next call once AI access is back on', async () => {
    mocks.findMcpConsentGrant.mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      scopes: READ,
      grant: { allDashboards: false, dashboardIds: ['dash-a'], excludedDashboardIds: [] },
    });
    mocks.findUserMemberships.mockResolvedValueOnce(withAiAccessOff('dash-a'));

    expect((await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ))?.dashboards).toEqual([]);
    expect((await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ))?.dashboards).toEqual([A]);
  });

  it('reads no dashboard an owner removed from an All dashboards connection, and keeps the others', async () => {
    mocks.findMcpConsentGrant.mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      scopes: READ,
      grant: { allDashboards: true, dashboardIds: [], excludedDashboardIds: ['dash-a'] },
    });

    expect(await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ)).toEqual(
      connectionContext({ dashboards: [NEW], aiAccessDisabledDashboardIds: [] }),
    );
  });

  it('records the use on the consent it authorized', async () => {
    mocks.findMcpConsentGrant.mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      scopes: READ,
      grant: null,
    });

    await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ);

    expect(mocks.touchMcpGrantLastUsed).toHaveBeenCalledWith('consent-1');
  });

  it('still authorizes the call when recording the use fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.findMcpConsentGrant.mockResolvedValue({
      consentId: 'consent-1',
      client: CLIENT,
      scopes: READ,
      grant: { allDashboards: true, dashboardIds: [] },
    });
    mocks.touchMcpGrantLastUsed.mockRejectedValue(new Error('database down'));

    expect(await resolveOAuthMcpContext('user-1', 'client-1', ISSUED_AT, READ)).toEqual(
      connectionContext({ dashboards: [NEW, A], aiAccessDisabledDashboardIds: [] }),
    );
  });
});

describe('resolveTokenMcpContext', () => {
  const TOKEN = {
    id: 'token-1',
    name: 'Laptop',
    createdBy: 'user-1',
    expiresAt: null,
    dashboardIds: ['dash-a', 'dash-left'],
    scopes: [],
  };

  it("reads the picked dashboards the creator is still a member of, with the creator's current role", async () => {
    expect(await resolveTokenMcpContext(TOKEN)).toEqual(
      tokenContext({ dashboards: [A], aiAccessDisabledDashboardIds: [] }),
    );
    expect(mocks.findUserMemberships).toHaveBeenCalledWith('user-1');
    expect(mocks.updateMcpTokenLastUsed).toHaveBeenCalledWith('token-1');
  });

  it('writes only with the scopes it was created with, never one only connections can hold', async () => {
    const context = await resolveTokenMcpContext({
      ...TOKEN,
      scopes: ['annotations:write', 'dashboards:create', 'funnels:write', 'unknown:write'],
    });

    expect(context.writeScopes).toEqual(['funnels:write', 'annotations:write']);
  });

  it('still authorizes the call when recording the use fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.updateMcpTokenLastUsed.mockRejectedValue(new Error('database down'));

    expect(await resolveTokenMcpContext(TOKEN)).toEqual(
      tokenContext({ dashboards: [A], aiAccessDisabledDashboardIds: [] }),
    );
  });

  it("follows the creator's role on the next call", async () => {
    mocks.findUserMemberships.mockResolvedValueOnce([{ ...MEMBERSHIPS[1]!, role: 'admin' }]);
    expect((await resolveTokenMcpContext(TOKEN)).dashboards[0]?.role).toBe('admin');

    expect((await resolveTokenMcpContext(TOKEN)).dashboards[0]?.role).toBe('viewer');
  });

  it('never reads a dashboard that was not picked, even one the creator owns', async () => {
    const context = await resolveTokenMcpContext(TOKEN);
    expect(context.dashboards.map((d) => d.dashboardId)).not.toContain('dash-new');
  });

  it('reads nothing once the creator has left every picked dashboard', async () => {
    mocks.findUserMemberships.mockResolvedValue([MEMBERSHIPS[0]]);
    expect((await resolveTokenMcpContext(TOKEN)).dashboards).toEqual([]);
  });

  it('names a picked dashboard whose AI access is off instead of reading it, until it is back on', async () => {
    mocks.findUserMemberships.mockResolvedValueOnce(withAiAccessOff('dash-a'));
    expect(await resolveTokenMcpContext(TOKEN)).toEqual(
      tokenContext({ dashboards: [], aiAccessDisabledDashboardIds: ['dash-a'] }),
    );

    expect((await resolveTokenMcpContext(TOKEN)).dashboards).toEqual([A]);
  });
});

describe('assertPickedDashboardsAvailable', () => {
  it('accepts All dashboards and dashboards the user is a member of', async () => {
    await expect(
      assertPickedDashboardsAvailable('user-1', { allDashboards: true, dashboardIds: [] }),
    ).resolves.toBeUndefined();
    await expect(
      assertPickedDashboardsAvailable('user-1', { allDashboards: false, dashboardIds: ['dash-a'] }),
    ).resolves.toBeUndefined();
  });

  it('refuses a dashboard the user is not a member of', async () => {
    await expect(
      assertPickedDashboardsAvailable('user-1', { allDashboards: false, dashboardIds: ['dash-a', 'dash-other'] }),
    ).rejects.toThrow('dashboardUnavailable');
  });

  it('refuses a new pick of a dashboard whose AI access is off', async () => {
    mocks.findUserMemberships.mockResolvedValue(withAiAccessOff('dash-a'));
    await expect(
      assertPickedDashboardsAvailable('user-1', { allDashboards: false, dashboardIds: ['dash-a'] }),
    ).rejects.toThrow('aiAccessDisabled');
    await expect(
      assertPickedDashboardsAvailable(
        'user-1',
        { allDashboards: false, dashboardIds: ['dash-new', 'dash-a'] },
        { allDashboards: false, dashboardIds: ['dash-new'] },
      ),
    ).rejects.toThrow('aiAccessDisabled');
  });

  it('keeps a dashboard with AI access off that the credential already grants', async () => {
    mocks.findUserMemberships.mockResolvedValue(withAiAccessOff('dash-a'));
    await expect(
      assertPickedDashboardsAvailable(
        'user-1',
        { allDashboards: false, dashboardIds: ['dash-new', 'dash-a'] },
        { allDashboards: false, dashboardIds: ['dash-a'] },
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertPickedDashboardsAvailable(
        'user-1',
        { allDashboards: false, dashboardIds: ['dash-a'] },
        { allDashboards: true, dashboardIds: [], excludedDashboardIds: [] },
      ),
    ).resolves.toBeUndefined();
  });
});

describe('selectionKeepingExclusions', () => {
  const removedA = { allDashboards: true, dashboardIds: [], excludedDashboardIds: ['dash-a'] };

  it('keeps a removed dashboard the member left out, and drops one they ticked again', () => {
    expect(
      selectionKeepingExclusions(
        { allDashboards: true, dashboardIds: [], excludedDashboardIds: ['dash-a'] },
        removedA,
      ),
    ).toEqual(removedA);
    expect(
      selectionKeepingExclusions({ allDashboards: true, dashboardIds: [], excludedDashboardIds: [] }, removedA)
        .excludedDashboardIds,
    ).toEqual([]);
  });

  it('removes nothing that owners or admins did not, nor on a first consent', () => {
    expect(
      selectionKeepingExclusions(
        { allDashboards: true, dashboardIds: [], excludedDashboardIds: ['dash-a', 'dash-new'] },
        removedA,
      ).excludedDashboardIds,
    ).toEqual(['dash-a']);
    expect(
      selectionKeepingExclusions({ allDashboards: true, dashboardIds: [], excludedDashboardIds: ['dash-a'] }, null)
        .excludedDashboardIds,
    ).toEqual([]);
  });

  it('has no excluded dashboards for picked dashboards', () => {
    expect(
      selectionKeepingExclusions(
        { allDashboards: false, dashboardIds: ['dash-new'], excludedDashboardIds: ['dash-a'] },
        removedA,
      ),
    ).toEqual({ allDashboards: false, dashboardIds: ['dash-new'], excludedDashboardIds: [] });
  });
});
