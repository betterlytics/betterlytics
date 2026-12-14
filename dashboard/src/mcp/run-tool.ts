import { z } from 'zod';
import { mcpToolCallsTotal, mcpToolDurationSeconds } from '@/mcp/metrics';

export type ToolResult = {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
};

function errorMessage(error: unknown): string {
  if (error instanceof z.ZodError) return error.issues.map((issue) => issue.message).join('; ');
  return error instanceof Error ? error.message : 'Unknown error';
}

/** Runs a tool call with metrics, and answers anything it throws as a tool error the agent can read. */
export async function runTool(toolName: string, fn: () => Promise<unknown> | unknown): Promise<ToolResult> {
  const endTimer = mcpToolDurationSeconds.startTimer({ tool: toolName });
  try {
    const result = await fn();
    endTimer({ status: 'ok' });
    mcpToolCallsTotal.inc({ tool: toolName, status: 'ok' });
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  } catch (error) {
    endTimer({ status: 'error' });
    mcpToolCallsTotal.inc({ tool: toolName, status: 'error' });
    return { content: [{ type: 'text', text: `Error: ${errorMessage(error)}` }], isError: true };
  }
}
