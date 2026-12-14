import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { requireDashboardWrite } from '@/mcp/auth/write-access';
import { WriteDashboardIdInputSchema, type McpContext } from '@/mcp/context';
import { runTool } from '@/mcp/run-tool';
import type { WriteTool } from '@/mcp/tools/write/types';

/** How createMcpServer registers each write tool: the guard decides the target before the tool runs. */
export function registerWriteTool(server: McpServer, context: McpContext, tool: WriteTool): void {
  server.registerTool(
    tool.name,
    {
      title: tool.title,
      description: tool.description,
      inputSchema: { ...tool.inputSchema.shape, dashboardId: WriteDashboardIdInputSchema },
      annotations: tool.annotations,
    },
    ({ dashboardId, ...params }: { dashboardId?: string }) =>
      runTool(tool.name, () =>
        tool.execute(params, requireDashboardWrite(context, dashboardId, tool.scope, tool.roles)),
      ),
  );
}
