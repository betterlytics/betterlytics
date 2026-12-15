'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { withUserAuth } from '@/auth/auth-actions';
import { DASHBOARD_MCP_PAGE_ROUTE } from '@/constants/mcp';
import type { User } from '@/entities/auth/session.entities';
import {
  McpTokenDashboardIdsSchema,
  McpTokenLifetime,
  McpTokenLifetimeSchema,
  McpTokenNameSchema,
  McpTokenWriteScopesSchema,
} from '@/entities/dashboard/mcpToken.entities';
import type { McpWriteScope } from '@/mcp/auth/scopes';
import {
  createPersonalMcpToken,
  listPersonalMcpTokens,
  revokePersonalMcpToken,
  updatePersonalMcpTokenDashboards,
  type PersonalMcpTokensOverview,
} from '@/services/dashboard/mcpToken.service';

const TokenIdSchema = z.string().min(1).max(64);

export const listPersonalMcpTokensAction = withUserAuth(async (user: User): Promise<PersonalMcpTokensOverview> =>
  listPersonalMcpTokens(user.id),
);

export const createPersonalMcpTokenAction = withUserAuth(
  async (
    user: User,
    name: string,
    dashboardIds: string[],
    scopes: McpWriteScope[],
    lifetime: McpTokenLifetime,
  ) => {
    const created = await createPersonalMcpToken(
      user.id,
      McpTokenNameSchema.parse(name),
      McpTokenDashboardIdsSchema.parse(dashboardIds),
      McpTokenWriteScopesSchema.parse(scopes),
      McpTokenLifetimeSchema.parse(lifetime),
    );
    revalidatePath(DASHBOARD_MCP_PAGE_ROUTE, 'page');
    return created;
  },
);

export const updatePersonalMcpTokenDashboardsAction = withUserAuth(
  async (user: User, tokenId: string, dashboardIds: string[]): Promise<void> => {
    await updatePersonalMcpTokenDashboards(
      user.id,
      TokenIdSchema.parse(tokenId),
      McpTokenDashboardIdsSchema.parse(dashboardIds),
    );
    revalidatePath(DASHBOARD_MCP_PAGE_ROUTE, 'page');
  },
);

export const revokePersonalMcpTokenAction = withUserAuth(async (user: User, tokenId: string): Promise<void> => {
  await revokePersonalMcpToken(user.id, TokenIdSchema.parse(tokenId));
  revalidatePath(DASHBOARD_MCP_PAGE_ROUTE, 'page');
});
