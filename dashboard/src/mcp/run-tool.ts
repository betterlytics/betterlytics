import { z } from 'zod';
import type { RequestId } from '@modelcontextprotocol/sdk/types.js';
import type { McpRefusalReason, McpToolAccess } from '@prisma/client';
import { UserException } from '@/lib/exceptions';
import type { McpContext } from '@/mcp/context';
import { mcpAuditLogFailuresTotal, mcpToolCallsTotal, mcpToolDurationSeconds } from '@/mcp/metrics';

export type ToolResult = {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
};

/** A refusal the audit log keeps apart from errors: the credential lacks the scope, or the role can't make the change. */
export class ToolRefusal extends Error {
  readonly reason: McpRefusalReason;

  constructor(message: string, reason: McpRefusalReason) {
    super(message);
    this.reason = reason;
  }
}

export type ToolCall = {
  context: McpContext;
  tool: string;
  access: McpToolAccess;
  // a dashboard tool's dashboardId as given, undefined for the credential's only dashboard; null for a tool on none
  dashboardId: string | undefined | null;
  args?: Record<string, unknown>;
  // the call's JSON-RPC id, which tells the route the calls that reached a tool from those the SDK answered itself
  requestId?: RequestId;
};

export type ToolCallOutcome = { durationMs: number | null } & (
  | { outcome: 'success'; result: unknown }
  | { outcome: 'error'; error: string }
  | { outcome: 'refused'; reason: McpRefusalReason; error: string }
);

/** Takes a finished call to the audit log. Never rejects: a failed write is the recorder's to count. */
export type RecordToolCall = (call: ToolCall, outcome: ToolCallOutcome) => Promise<void>;

/** Hands the call to the recorder. A recorder that throws loses the row, never the call's answer. */
function keep(record: RecordToolCall | undefined, call: ToolCall, outcome: ToolCallOutcome): void {
  try {
    void record?.(call, outcome);
  } catch (error) {
    mcpAuditLogFailuresTotal.inc();
    console.error('Failed to record an MCP tool call in the audit log:', error);
  }
}

/** What an agent reads for an error no tool raised on purpose. The audit log keeps the raw text. */
export const UNEXPECTED_ERROR_MESSAGE = 'Betterlytics ran into an unexpected error. Try again later.';

function errorMessage(error: unknown): string {
  if (error instanceof z.ZodError) return error.issues.map((issue) => issue.message).join('; ');
  return error instanceof Error ? error.message : 'Unknown error';
}

/**
 * Refusals, things not found and invalid input, which tools raise on purpose for the agent to read. A bare ZodError
 * is a failed check on our own data, so it stays hidden like any other bug.
 */
function isMeantForAgent(error: unknown): boolean {
  return error instanceof ToolRefusal || error instanceof UserException;
}

/** Runs a tool call with metrics and the audit log, and answers anything it throws as a tool error. */
export async function runTool(
  call: ToolCall,
  fn: () => Promise<unknown> | unknown,
  record?: RecordToolCall,
): Promise<ToolResult> {
  const startedAt = performance.now();
  const endTimer = mcpToolDurationSeconds.startTimer({ tool: call.tool });
  const durationMs = () => Math.round(performance.now() - startedAt);
  try {
    const result = await fn();
    const text = JSON.stringify(result, null, 2);
    endTimer({ status: 'ok' });
    mcpToolCallsTotal.inc({ tool: call.tool, status: 'ok' });
    keep(record, call, { outcome: 'success', result, durationMs: durationMs() });
    return { content: [{ type: 'text', text }] };
  } catch (error) {
    endTimer({ status: 'error' });
    mcpToolCallsTotal.inc({ tool: call.tool, status: 'error' });
    const message = errorMessage(error);
    const meantForAgent = isMeantForAgent(error);
    if (!meantForAgent) console.error(`MCP tool ${call.tool} failed:`, error);
    keep(
      record,
      call,
      error instanceof ToolRefusal
        ? { outcome: 'refused', reason: error.reason, error: message, durationMs: durationMs() }
        : { outcome: 'error', error: message, durationMs: durationMs() },
    );
    const shown = meantForAgent ? message : UNEXPECTED_ERROR_MESSAGE;
    return { content: [{ type: 'text', text: `Error: ${shown}` }], isError: true };
  }
}
