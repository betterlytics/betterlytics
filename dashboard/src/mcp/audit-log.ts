import 'server-only';

import { CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { Prisma } from '@prisma/client';
import {
  MAX_AUDIT_JSON_LENGTH,
  type McpAuditRecord,
  type TruncatedJson,
} from '@/entities/dashboard/mcpAuditLog.entities';
import type { McpWriteScope } from '@/mcp/auth/scopes';
import { connectionMissingScopesMessage } from '@/mcp/auth/write-access';
import { resolveDashboard, type McpContext } from '@/mcp/context';
import { mcpAuditLogFailuresTotal } from '@/mcp/metrics';
import type { ToolCall, ToolCallOutcome } from '@/mcp/run-tool';
import { createMcpAuditLogEntries, findMcpCredentialName } from '@/repositories/postgres/mcpAuditLog.repository';

const MAX_AUDIT_ERROR_LENGTH = 1_000;

/** The value as stored: whole, or the start of its JSON when that is too long. */
export function cappedJson(value: unknown): Prisma.InputJsonValue | null {
  const json = JSON.stringify(value);
  if (json === undefined) return null;
  if (json.length > MAX_AUDIT_JSON_LENGTH) {
    return { truncated: true, json: json.slice(0, MAX_AUDIT_JSON_LENGTH) } satisfies TruncatedJson;
  }
  return JSON.parse(json) as Prisma.InputJsonValue;
}

// The credential's own id follows its kind, as in "mcp-token:<id>" or "oauth-consent:<id>"
function credentialRowId(credentialId: string): string {
  return credentialId.slice(credentialId.indexOf(':') + 1);
}

/** The dashboard as the tool resolves it, or the id the agent gave when it doesn't resolve. */
function auditedDashboard(call: ToolCall): { dashboardId: string | null; domain: string | null } {
  if (call.dashboardId === null) return { dashboardId: null, domain: null };
  try {
    const { dashboardId, domain } = resolveDashboard(call.context, call.dashboardId);
    return { dashboardId, domain };
  } catch {
    return { dashboardId: call.dashboardId ?? null, domain: null };
  }
}

async function writeRecords(context: McpContext, calls: ToolCall[], outcome: ToolCallOutcome): Promise<void> {
  if (calls.length === 0) return;
  const credentialName = await findMcpCredentialName(
    context.credentialKind,
    credentialRowId(context.credentialId),
  );

  await createMcpAuditLogEntries(
    calls.map((call): McpAuditRecord => ({
      userId: context.userId,
      credentialKind: context.credentialKind,
      credentialId: context.credentialId,
      credentialName,
      ...auditedDashboard(call),
      tool: call.tool,
      access: call.access,
      outcome: outcome.outcome,
      refusalReason: outcome.outcome === 'refused' ? outcome.reason : null,
      error: outcome.outcome === 'success' ? null : outcome.error.slice(0, MAX_AUDIT_ERROR_LENGTH),
      durationMs: outcome.durationMs,
      args: cappedJson(call.args ?? {}) ?? {},
      result: call.access === 'write' && outcome.outcome === 'success' ? cappedJson(outcome.result) : null,
    })),
  );
}

function countFailure(error: unknown): void {
  mcpAuditLogFailuresTotal.inc();
  console.error('Failed to record MCP tool calls in the audit log:', error);
}

/** Keeps a finished tool call in the audit log. Never rejects, so the call's answer never depends on it. */
export async function recordToolCall(call: ToolCall, outcome: ToolCallOutcome): Promise<void> {
  try {
    await writeRecords(call.context, [call], outcome);
  } catch (error) {
    countFailure(error);
  }
}

/**
 * Keeps the write calls of a connection's request that the route refused for missing scopes, before any tool ran.
 * The body is read before the first await, so this may finish after the answer is sent. Never rejects.
 */
export async function recordScopeRefusals(
  context: McpContext,
  toolScopes: ReadonlyMap<string, McpWriteScope>,
  missing: readonly McpWriteScope[],
  req: Request,
): Promise<void> {
  try {
    const body: unknown = await req
      .clone()
      .json()
      .catch(() => null);
    const messages: unknown[] = Array.isArray(body) ? body : [body];
    const calls = messages.flatMap((message): ToolCall[] => {
      const parsed = CallToolRequestSchema.safeParse(message);
      if (!parsed.success) return [];
      const { name, arguments: args = {} } = parsed.data.params;
      const scope = toolScopes.get(name);
      if (!scope || !missing.includes(scope)) return [];
      const dashboardId = typeof args.dashboardId === 'string' ? args.dashboardId : undefined;
      return [{ context, tool: name, access: 'write', dashboardId, args }];
    });

    await writeRecords(context, calls, {
      outcome: 'refused',
      reason: 'missing_scope',
      error: connectionMissingScopesMessage(missing),
      durationMs: null,
    });
  } catch (error) {
    countFailure(error);
  }
}
