import { z } from 'zod';
import { McpTokenNameSchema } from '@/entities/dashboard/mcpToken.entities';

export const DASHBOARD_API_KEY_PREFIX = 'bla_';

export const DashboardApiKeySchema = z.object({
  id: z.string(),
  name: z.string(),
  lastFour: z.string(),
  createdAt: z.date(),
  lastUsedAt: z.date().nullable(),
  expiresAt: z.date().nullable(),
  // null only when the creator's user row is gone; a deleted account keeps its row with deletedAt set
  creator: z
    .object({
      name: z.string().nullable(),
      email: z.string(),
      deletedAt: z.date().nullable(),
      /** Whether the creator can still open the dashboard: an enabled account that is still a member, in any role. */
      hasAccess: z.boolean(),
    })
    .nullable(),
});

export const CreateDashboardApiKeySchema = z.object({
  dashboardId: z.string().min(1),
  name: McpTokenNameSchema,
  lastFour: z.string().length(4),
  createdBy: z.string().min(1),
  expiresAt: z.date().nullable(),
});

/** What authenticates a stats API request: the key and the site of its dashboard. */
export const DashboardApiKeyCredentialSchema = z.object({
  id: z.string(),
  dashboardId: z.string(),
  siteId: z.string(),
  expiresAt: z.date().nullable(),
});

/** A key to remind about, with the members who can replace it. */
export const ExpiringDashboardApiKeySchema = z.object({
  id: z.string(),
  name: z.string(),
  lastFour: z.string(),
  expiresAt: z.date(),
  dashboardId: z.string(),
  domain: z.string(),
  recipients: z.array(z.object({ userId: z.string(), email: z.string(), name: z.string().nullable() })),
});

export type DashboardApiKey = z.infer<typeof DashboardApiKeySchema>;
export type CreateDashboardApiKeyData = z.infer<typeof CreateDashboardApiKeySchema>;
export type DashboardApiKeyCredential = z.infer<typeof DashboardApiKeyCredentialSchema>;
export type ExpiringDashboardApiKey = z.infer<typeof ExpiringDashboardApiKeySchema>;
