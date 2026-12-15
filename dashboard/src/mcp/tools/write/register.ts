import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { McpRefusalReason } from '@prisma/client';
import { requireDashboardWrite, requireScope } from '@/mcp/auth/write-access';
import { resolveDashboard, WriteDashboardIdInputSchema, type McpContext } from '@/mcp/context';
import { runTool, ToolRefusal, type RecordToolCall } from '@/mcp/run-tool';
import type { WriteTarget, WriteTool } from '@/mcp/tools/write/types';

function refusingAs<T>(reason: McpRefusalReason, check: () => T): T {
  try {
    return check();
  } catch (error) {
    throw error instanceof Error ? new ToolRefusal(error.message, reason) : error;
  }
}

/**
 * The guard's checks one at a time, in its order, so the audit log can tell its refusals (the scope, then the role)
 * from a dashboard it can't use. The messages are the guard's own.
 */
function writeTarget(context: McpContext, dashboardId: string | undefined, tool: WriteTool): WriteTarget {
  refusingAs('missing_scope', () => requireScope(context, tool.scope));
  const dashboard = resolveDashboard(context, dashboardId);
  return refusingAs('role', () => requireDashboardWrite(context, dashboard.dashboardId, tool.scope, tool.roles));
}

/** How createMcpServer registers each write tool: the guard decides the target before the tool runs. */
export function registerWriteTool(
  server: McpServer,
  context: McpContext,
  tool: WriteTool,
  record?: RecordToolCall,
): void {
  server.registerTool(
    tool.name,
    {
      title: tool.title,
      description: tool.description,
      inputSchema: { ...tool.inputSchema.shape, dashboardId: WriteDashboardIdInputSchema },
      annotations: tool.annotations,
    },
    (args: { dashboardId?: string }, extra) => {
      const { dashboardId, ...params } = args;
      return runTool(
        { context, tool: tool.name, access: 'write', dashboardId, args, requestId: extra.requestId },
        () => tool.execute(params, writeTarget(context, dashboardId, tool)),
        record,
      );
    },
  );
}
