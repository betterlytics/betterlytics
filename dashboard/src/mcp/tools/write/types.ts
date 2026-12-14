import type { z } from 'zod';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import type { DashboardRole } from '@prisma/client';
import type { RoleRequirement } from '@/lib/permissions';
import type { McpWriteScope } from '@/mcp/auth/scopes';
import type { ToolInput } from '@/mcp/tools/describe';

/** The dashboard a write tool changes, and the user it acts as there. */
export type WriteTarget = {
  userId: string;
  dashboardId: string;
  siteId: string;
  domain: string;
  role: DashboardRole;
};

/**
 * A tool that changes one dashboard. It is listed for every credential and takes an optional dashboardId like the
 * read tools, but runs only when the credential has its scope and the user's role on the dashboard allows the change.
 */
export type WriteTool = {
  name: string;
  title: string;
  description: string;
  // published without its refinements, so execute parses the params again
  inputSchema: z.ZodObject;
  scope: McpWriteScope;
  // without one, every role but viewer
  roles?: RoleRequirement;
  annotations: ToolAnnotations;
  // its entry in describe, which adds the dashboardId input
  describe: { description: string; inputs: ToolInput[] };
  execute: (params: unknown, target: WriteTarget) => Promise<unknown>;
};

/** For a tool that only adds something new to the caller's own Betterlytics data. */
export const CREATE_ONLY: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};
