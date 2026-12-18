import prisma from '@/lib/postgres';
import {
  DashboardMcpConnectionRecord,
  DashboardMcpConnectionRecordSchema,
  McpConnectionRecord,
  McpConnectionRecordSchema,
  McpConsentGrant,
  McpConsentGrantSchema,
  McpGrantSelection,
  McpGrantSelectionSchema,
  OauthClientDetails,
  OauthClientDetailsSchema,
} from '@/entities/dashboard/mcpOAuth.entities';
import { MCP_READ_SCOPE, McpWriteScopesSchema, type McpWriteScope } from '@/mcp/auth/scopes';

/**
 * Gives a self-registered MCP client every scope in `scopes` when it misses one. better-auth keeps the scopes a DCR
 * client registered with and refuses any other at authorize, and such a client never registers again by itself; a
 * CIMD client's row follows its metadata document instead.
 */
export async function widenMcpClientScopes(clientId: string, scopes: readonly string[]): Promise<void> {
  await prisma.oauthClient.updateMany({
    where: {
      clientId,
      clientDiscoveryId: null,
      scopes: { array_contains: [MCP_READ_SCOPE] },
      NOT: { scopes: { array_contains: [...scopes] } },
    },
    data: { scopes: [...scopes] },
  });
}

export async function findOauthClient(clientId: string): Promise<OauthClientDetails | null> {
  const row = await prisma.oauthClient.findUnique({
    where: { clientId },
    select: {
      clientId: true,
      name: true,
      icon: true,
      redirectUris: true,
      clientDiscoveryId: true,
      disabled: true,
    },
  });
  if (!row) return null;

  return OauthClientDetailsSchema.parse({
    clientId: row.clientId,
    name: row.name,
    icon: row.icon,
    redirectUris: row.redirectUris,
    discovered: row.clientDiscoveryId !== null,
    disabled: row.disabled === true,
  });
}

const ENABLED_CLIENT = { OR: [{ disabled: false }, { disabled: null }] };

const GRANT_FIELDS = {
  allDashboards: true,
  writeScopes: true,
  dashboards: { select: { dashboardId: true } },
  excludedDashboards: { select: { dashboardId: true } },
} as const;

function grantRecord(grant: {
  allDashboards: boolean;
  writeScopes: string[];
  dashboards: { dashboardId: string }[];
  excludedDashboards: { dashboardId: string }[];
}) {
  return {
    allDashboards: grant.allDashboards,
    dashboardIds: grant.dashboards.map((row) => row.dashboardId),
    excludedDashboardIds: grant.excludedDashboards.map((row) => row.dashboardId),
    writeScopes: grant.writeScopes,
  };
}

export async function findMcpConsentGrant(userId: string, clientId: string): Promise<McpConsentGrant | null> {
  const consent = await prisma.oauthConsent.findFirst({
    where: { userId, clientId, client: ENABLED_CLIENT },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      createdAt: true,
      scopes: true,
      client: { select: { clientId: true, name: true, redirectUris: true, clientDiscoveryId: true } },
      grant: { select: GRANT_FIELDS },
    },
  });
  if (!consent) return null;

  const { clientDiscoveryId, ...client } = consent.client;
  return McpConsentGrantSchema.parse({
    consentId: consent.id,
    client: { ...client, discovered: clientDiscoveryId !== null },
    createdAt: consent.createdAt,
    scopes: consent.scopes,
    grant: consent.grant && grantRecord(consent.grant),
  });
}

/**
 * Under All dashboards, the selection's excluded dashboards replace the stored ones; otherwise there are none. The
 * write scopes ticked on consent replace the stored ones; left out, as when settings change the dashboards, they stay.
 */
export async function replaceMcpGrant(
  consentId: string,
  selection: McpGrantSelection,
  writeScopes?: readonly McpWriteScope[],
): Promise<void> {
  const { allDashboards, dashboardIds, excludedDashboardIds = [] } = McpGrantSelectionSchema.parse(selection);
  const picked = allDashboards ? [] : [...new Set(dashboardIds)];
  const excluded = allDashboards ? [...new Set(excludedDashboardIds)] : [];
  const scopes = writeScopes && { writeScopes: [...new Set(McpWriteScopesSchema.parse(writeScopes))] };

  await prisma.$transaction(async (tx) => {
    const grant = await tx.mcpGrant.upsert({
      where: { consentId },
      create: { consentId, allDashboards, ...scopes },
      update: { allDashboards, ...scopes },
      select: { id: true },
    });
    await tx.mcpGrantDashboard.deleteMany({ where: { grantId: grant.id } });
    await tx.mcpGrantExcludedDashboard.deleteMany({ where: { grantId: grant.id } });
    if (picked.length > 0) {
      await tx.mcpGrantDashboard.createMany({
        data: picked.map((dashboardId) => ({ grantId: grant.id, dashboardId })),
      });
    }
    if (excluded.length > 0) {
      await tx.mcpGrantExcludedDashboard.createMany({
        data: excluded.map((dashboardId) => ({ grantId: grant.id, dashboardId })),
      });
    }
  });
}

/** The user's connections, newest first, one per client: its latest consent, the one MCP calls are checked against. */
export async function findMcpConnections(userId: string): Promise<McpConnectionRecord[]> {
  const consents = await prisma.oauthConsent.findMany({
    where: { userId, client: ENABLED_CLIENT },
    // as findMcpConsentGrant orders them, so each row is the consent calls are checked against
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      scopes: true,
      createdAt: true,
      updatedAt: true,
      client: { select: { clientId: true, name: true, redirectUris: true, clientDiscoveryId: true } },
      grant: { select: { ...GRANT_FIELDS, lastUsedAt: true } },
    },
  });

  const seen = new Set<string>();
  return consents.flatMap((consent) => {
    if (seen.has(consent.client.clientId)) return [];
    seen.add(consent.client.clientId);

    return McpConnectionRecordSchema.parse({
      consentId: consent.id,
      client: {
        clientId: consent.client.clientId,
        name: consent.client.name,
        redirectUris: consent.client.redirectUris,
        discovered: consent.client.clientDiscoveryId !== null,
      },
      scopes: consent.scopes,
      connectedAt: consent.updatedAt ?? consent.createdAt,
      lastUsedAt: consent.grant?.lastUsedAt ?? null,
      grant: consent.grant && grantRecord(consent.grant),
    });
  });
}

/**
 * The OAuth connections of the dashboard's enabled members: the latest consent per member and client, as calls are
 * checked against. Only the grant's links to this dashboard are read, never the member's others; whether it covers
 * the dashboard is the service's call (`grantCovers`).
 */
export async function findDashboardMcpConnections(dashboardId: string): Promise<DashboardMcpConnectionRecord[]> {
  const consents = await prisma.oauthConsent.findMany({
    where: {
      client: ENABLED_CLIENT,
      user: { deletedAt: null, disabledAt: null, dashboardAccess: { some: { dashboardId, deletedAt: null } } },
    },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      userId: true,
      createdAt: true,
      updatedAt: true,
      user: { select: { name: true, email: true } },
      client: { select: { clientId: true, name: true, redirectUris: true, clientDiscoveryId: true } },
      grant: {
        select: {
          allDashboards: true,
          writeScopes: true,
          lastUsedAt: true,
          dashboards: { where: { dashboardId }, select: { dashboardId: true } },
          excludedDashboards: { where: { dashboardId }, select: { dashboardId: true } },
        },
      },
    },
  });

  const seen = new Set<string>();
  return consents.flatMap((consent) => {
    const key = `${consent.userId}:${consent.client.clientId}`;
    if (seen.has(key)) return [];
    seen.add(key);

    return DashboardMcpConnectionRecordSchema.parse({
      consentId: consent.id,
      client: {
        clientId: consent.client.clientId,
        name: consent.client.name,
        redirectUris: consent.client.redirectUris,
        discovered: consent.client.clientDiscoveryId !== null,
      },
      member: consent.user,
      connectedAt: consent.updatedAt ?? consent.createdAt,
      lastUsedAt: consent.grant?.lastUsedAt ?? null,
      grant: consent.grant && grantRecord(consent.grant),
    });
  });
}

/**
 * Takes the dashboard out of the connection's grant, leaving the consent and its other dashboards: an All
 * dashboards grant excludes it and keeps covering the rest, a picked one drops it. Only for a consent of a member
 * of the dashboard. Returns how many grants no longer cover the dashboard: 0 when the consent has none, or a picked
 * one that didn't name it. An All dashboards grant that already excluded it counts, so a second remove succeeds.
 */
export async function removeDashboardFromMcpGrant(consentId: string, dashboardId: string): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const grant = await tx.mcpGrant.findFirst({
      where: {
        consentId,
        consent: { user: { dashboardAccess: { some: { dashboardId, deletedAt: null } } } },
      },
      select: { id: true, allDashboards: true },
    });
    if (!grant) return 0;

    if (!grant.allDashboards) {
      const { count } = await tx.mcpGrantDashboard.deleteMany({ where: { grantId: grant.id, dashboardId } });
      return count;
    }
    await tx.mcpGrantExcludedDashboard.createMany({
      data: [{ grantId: grant.id, dashboardId }],
      skipDuplicates: true,
    });
    return 1;
  });
}

export async function touchMcpGrantLastUsed(consentId: string): Promise<void> {
  await prisma.mcpGrant.updateMany({ where: { consentId }, data: { lastUsedAt: new Date() } });
}

/**
 * Deletes the user's consents for the client with their stored tokens, and returns how many consents went. MCP access
 * tokens are JWTs that are never stored: resolveOAuthMcpContext refuses those against the consent instead.
 */
export async function deleteMcpConnection(userId: string, clientId: string): Promise<number> {
  return deleteConsentsWithTokens({ userId, clientId });
}

export async function deleteAllMcpConnections(userId: string): Promise<number> {
  return deleteConsentsWithTokens({ userId });
}

/**
 * Deletes the user's stored tokens for the client, leaving its consents. Only for a client the user has no consent
 * for: every such token then belongs to a revoked connection. The provider doesn't check consent when it redeems a
 * code or rotates a refresh token, so a code redeemed after the revoke, or a refresh that was mid-rotation, stores a
 * refresh token the revoke never saw. Its access tokens are issued after any later consent, so nothing else refuses
 * them once the user connects the client again.
 */
export async function deleteOrphanedMcpTokens(userId: string, clientId: string): Promise<void> {
  const where = { userId, clientId };
  await prisma.$transaction(async (tx) => {
    await tx.oauthAccessToken.deleteMany({ where });
    await tx.oauthRefreshToken.deleteMany({ where });
  });
}

async function deleteConsentsWithTokens(where: { userId: string; clientId?: string }): Promise<number> {
  return prisma.$transaction(async (tx) => {
    await tx.oauthAccessToken.deleteMany({ where });
    await tx.oauthRefreshToken.deleteMany({ where });
    const { count } = await tx.oauthConsent.deleteMany({ where });
    return count;
  });
}
