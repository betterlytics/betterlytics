import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { requireDashboardWrite } from '@/mcp/auth/write-access';
import { WriteDashboardIdInputSchema, type McpContext } from '@/mcp/context';
import { runTool, type RecordToolCall } from '@/mcp/run-tool';
import type { WriteTool } from '@/mcp/tools/write/types';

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
        () => tool.execute(params, requireDashboardWrite(context, dashboardId, tool.scope, tool.roles)),
        record,
      );
    },
  );
}
