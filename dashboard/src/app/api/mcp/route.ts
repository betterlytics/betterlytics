import { NextRequest } from 'next/server';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import {
  CallToolRequestSchema,
  isJSONRPCRequest,
  type CallToolRequest,
  type RequestId,
} from '@modelcontextprotocol/sdk/types.js';
import { validateToken } from '@/mcp/auth/token';
import { validateOAuthToken } from '@/mcp/auth/oauth-token';
import { isMcpOAuthEnabled, MCP_RESOURCE_METADATA_URL } from '@/mcp/auth/oauth';
import { MCP_READ_SCOPE, MCP_WRITE_SCOPES, type McpWriteScope } from '@/mcp/auth/scopes';
import { connectionMissingScopesMessage, missingWriteScopes } from '@/mcp/auth/write-access';
import type { McpContext } from '@/mcp/context';
import { createMcpServer, dashboardToolNames, writeToolScopes } from '@/mcp/server';
import { checkMcpRateLimit, rateLimitKeys } from '@/mcp/rate-limit';
import { mcpRateLimitHitsTotal } from '@/mcp/metrics';
import { recordRejectedCall, recordScopeRefusals, recordToolCall } from '@/mcp/audit-log';
import type { RecordToolCall } from '@/mcp/run-tool';

export const runtime = 'nodejs';

const MCP_REALM = 'betterlytics-mcp';
const PERSONAL_TOKEN_PREFIX = 'btl_';

const BEARER_CREDENTIALS = /^bearer\s+(\S+)\s*$/i;

/**
 * The `Bearer` scheme in any case, as HTTP and the MCP SDKs allow. A personal token may also come bare, since some
 * clients send the header value exactly as the user typed it; an OAuth access token always needs the scheme.
 */
function extractToken(req: NextRequest): string | null {
  const auth = req.headers.get('authorization')?.trim();
  if (!auth) return null;
  const bearer = BEARER_CREDENTIALS.exec(auth);
  if (bearer) return bearer[1]!;
  return auth.startsWith(PERSONAL_TOKEN_PREFIX) && !/\s/.test(auth) ? auth : null;
}

// A connection starts with reading only; write scopes come through consent or a 403 step-up
function challenge(error?: string) {
  const params = [`realm="${MCP_REALM}"`];
  if (isMcpOAuthEnabled()) {
    params.push(`resource_metadata="${MCP_RESOURCE_METADATA_URL}"`, `scope="${MCP_READ_SCOPE}"`);
  }
  if (error) params.push('error="invalid_token"', `error_description="${error}"`);
  return `Bearer ${params.join(', ')}`;
}

function unauthorized(message: string, error?: string) {
  return Response.json(
    { jsonrpc: '2.0', error: { code: -32001, message }, id: null },
    { status: 401, headers: { 'WWW-Authenticate': challenge(error) } },
  );
}

/**
 * A connection calling a write tool without its scope. The challenge names the scopes it has plus the missing ones,
 * so a client that steps up asks the user for all of them at once.
 */
function insufficientScope(context: McpContext, missing: McpWriteScope[]) {
  const message = connectionMissingScopesMessage(missing);
  const scopes = MCP_WRITE_SCOPES.filter(
    (scope) => context.writeScopes.includes(scope) || missing.includes(scope),
  );
  const params = [
    `realm="${MCP_REALM}"`,
    'error="insufficient_scope"',
    `scope="${[MCP_READ_SCOPE, ...scopes].join(' ')}"`,
    `resource_metadata="${MCP_RESOURCE_METADATA_URL}"`,
    `error_description="${message}"`,
  ];
  return Response.json(
    { jsonrpc: '2.0', error: { code: -32003, message }, id: null },
    { status: 403, headers: { 'WWW-Authenticate': `Bearer ${params.join(', ')}` } },
  );
}

/**
 * The recorder for one request's tool calls. It also keeps the calls the SDK answers without running a tool, such as
 * an unknown tool or arguments the tool's schema rejects, by watching the transport: every message goes on unchanged.
 */
function auditRecorder(
  context: McpContext,
  transport: Transport,
  writeTools: ReadonlySet<string>,
  dashboardTools: ReadonlySet<string>,
): RecordToolCall {
  const asked = new Map<RequestId, CallToolRequest['params']>();
  const ran = new Set<RequestId>();

  const receive = transport.onmessage;
  transport.onmessage = (message, extra) => {
    const call = CallToolRequestSchema.safeParse(message);
    if (call.success && isJSONRPCRequest(message)) asked.set(message.id, call.data.params);
    receive?.(message, extra);
  };

  const send = transport.send.bind(transport);
  transport.send = (message, options) => {
    const answerId = 'result' in message || 'error' in message ? message.id : undefined;
    const call = answerId === undefined || ran.has(answerId) ? undefined : asked.get(answerId);
    if (call) {
      const access = writeTools.has(call.name) ? 'write' : 'read';
      void recordRejectedCall(
        context,
        dashboardTools,
        { tool: call.name, access, args: call.arguments ?? {} },
        message,
      );
    }
    return send(message, options);
  };

  return (call, outcome) => {
    if (call.requestId !== undefined) ran.add(call.requestId);
    return recordToolCall(call, outcome);
  };
}

export async function POST(req: NextRequest) {
  const token = extractToken(req);
  if (!token) {
    return unauthorized(
      req.headers.has('authorization')
        ? 'Authorization header must use the Bearer scheme'
        : 'Missing Authorization header',
    );
  }

  const result =
    token.startsWith(PERSONAL_TOKEN_PREFIX) || !isMcpOAuthEnabled()
      ? await validateToken(token)
      : await validateOAuthToken(token);
  if (!result.valid) {
    return unauthorized(result.reason, result.reason);
  }

  const { context } = result;
  const dashboardTools = dashboardToolNames();

  const { allowed, retryAfterMs } = checkMcpRateLimit(await rateLimitKeys(context, dashboardTools, req));
  if (!allowed) {
    mcpRateLimitHitsTotal.inc();
    return Response.json(
      { jsonrpc: '2.0', error: { code: -32005, message: 'Rate limit exceeded' }, id: null },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) } },
    );
  }

  // A tool can only answer 200, so the route refuses the whole request. A personal token can't step up: its call
  // reaches the tool, whose guard explains how to get a token with the scope.
  const toolScopes = writeToolScopes();
  if (context.credentialKind === 'oauth') {
    const missing = await missingWriteScopes(context, toolScopes, req);
    if (missing.length > 0) {
      void recordScopeRefusals(context, toolScopes, missing, req);
      return insufficientScope(context, missing);
    }
  }

  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  const server = createMcpServer(
    context,
    auditRecorder(context, transport, new Set(toolScopes.keys()), dashboardTools),
  );

  try {
    await server.connect(transport);
    return await transport.handleRequest(req);
  } finally {
    await transport.close();
    await server.close();
  }
}

export async function GET() {
  return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
}

export async function DELETE() {
  return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
}
