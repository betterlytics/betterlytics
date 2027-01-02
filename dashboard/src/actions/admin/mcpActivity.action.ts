'use server';

import { withAdminQuery, type AdminCtx } from '@/middlewares/withAdminAction';
import { McpActivityQuerySchema, type McpActivityQuery } from '@/entities/dashboard/mcpAuditLog.entities';
import { getMcpActivity } from '@/services/admin/mcpActivity.service';

export const getMcpActivityAction = withAdminQuery(
  'mcp-activity',
  async (_ctx: AdminCtx, query: Partial<McpActivityQuery>) => {
    return getMcpActivity(McpActivityQuerySchema.parse(query));
  },
);
