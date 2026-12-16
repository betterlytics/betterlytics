import 'server-only';

import {
  CallToolRequestSchema,
  CallToolResultSchema,
  isJSONRPCErrorResponse,
  isJSONRPCResultResponse,
  type JSONRPCMessage,
} from '@modelcontextprotocol/sdk/types.js';
import type { McpToolAccess, Prisma } from '@prisma/client';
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
// a dashboard's own id is 25 characters and a tool's name is short, but the agent may send any string for either
const MAX_AUDIT_DASHBOARD_ID_LENGTH = 64;
const MAX_AUDIT_TOOL_LENGTH = 64;

const CUT_MARK = ' … ';

/** A long error keeps its start and its end: a database error names its cause last, after the failing call. */
function cappedError(text: string): string {
  if (text.length <= MAX_AUDIT_ERROR_LENGTH) return text;
  const kept = Math.floor((MAX_AUDIT_ERROR_LENGTH - CUT_MARK.length) / 2);
  return `${text.slice(0, kept)}${CUT_MARK}${text.slice(-kept)}`;
}

/** Postgres stores no NUL character, and no half of a surrogate pair in JSON, so either fails the whole insert. */
function storableText(text: string): string {
  return text.toWellFormed().replaceAll('\u0000', '�');
}

function storableJson(_key: string, value: unknown): unknown {
  if (typeof value === 'string') return storableText(value);
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [storableText(key), item]));
  }
  return value;
}

/** The value as stored: whole, or the start of its JSON when that is too long. */
export function cappedJson(value: unknown): Prisma.InputJsonValue | null {
  const json = JSON.stringify(value, storableJson);
  if (json === undefined) return null;
  if (json.length > MAX_AUDIT_JSON_LENGTH) {
    return { truncated: true, json: storableText(json.slice(0, MAX_AUDIT_JSON_LENGTH)) } satisfies TruncatedJson;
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
    const asked = call.dashboardId?.slice(0, MAX_AUDIT_DASHBOARD_ID_LENGTH);
    return { dashboardId: asked === undefined ? null : storableText(asked), domain: null };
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
      tool: storableText(call.tool.slice(0, MAX_AUDIT_TOOL_LENGTH)),
      access: call.access,
      outcome: outcome.outcome,
      refusalReason: outcome.outcome === 'refused' ? outcome.reason : null,
      error: outcome.outcome === 'success' ? null : storableText(cappedError(outcome.error)),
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

/** What the agent was told: a tool error's text, or a JSON-RPC error's message. */
function answerText(answer: JSONRPCMessage): string {
  if (isJSONRPCErrorResponse(answer)) return answer.error.message;
  const result = isJSONRPCResultResponse(answer) ? CallToolResultSchema.safeParse(answer.result) : null;
  if (!result?.success) return 'Unknown error';
  return result.data.content.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n');
}

/**
 * Keeps a call the SDK answered without running a tool, such as an unknown tool or arguments the tool's schema
 * rejects, as an error with the answer the agent got. A dashboard tool's call without a dashboardId keeps the
 * credential's only dashboard, as it would had the tool run. Never rejects.
 */
export async function recordRejectedCall(
  context: McpContext,
  dashboardTools: ReadonlySet<string>,
  call: { tool: string; access: McpToolAccess; args: Record<string, unknown> },
  answer: JSONRPCMessage,
): Promise<void> {
  try {
    const given = call.args.dashboardId;
    const dashboardId = typeof given === 'string' ? given : dashboardTools.has(call.tool) ? undefined : null;
    await writeRecords(context, [{ context, ...call, dashboardId }], {
      outcome: 'error',
      error: answerText(answer),
      durationMs: null,
    });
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
