import { z } from 'zod';
import {
  McpClientTrust,
  McpCredentialKind,
  McpRefusalReason,
  McpToolAccess,
  McpToolOutcome,
  type Prisma,
} from '@prisma/client';

export const MCP_AUDIT_RETENTION = {
  readDays: 90,
  writeMonths: 12,
} as const;

// Arguments and results whose JSON is longer are stored as its start
export const MAX_AUDIT_JSON_LENGTH = 4_000;

export const MAX_AUDIT_USER_AGENT_LENGTH = 256;

/**
 * What an agent reads for an error no tool raised on purpose. The audit log keeps the raw text, and the admin
 * dialog quotes this for every stored internal error, older ones too.
 */
export const UNEXPECTED_ERROR_MESSAGE = 'Betterlytics ran into an unexpected error. Try again later.';

export type TruncatedJson = { truncated: true; json: string };

export function isTruncatedJson(value: unknown): value is TruncatedJson {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as TruncatedJson).truncated === true &&
    typeof (value as TruncatedJson).json === 'string'
  );
}

export type McpAuditRecord = {
  userId: string;
  credentialKind: McpCredentialKind;
  credentialId: string;
  credentialName: string | null;
  clientTrust: McpClientTrust | null;
  dashboardId: string | null;
  domain: string | null;
  tool: string;
  access: McpToolAccess;
  outcome: McpToolOutcome;
  refusalReason: McpRefusalReason | null;
  error: string | null;
  internalError: boolean;
  durationMs: number | null;
  args: Prisma.InputJsonValue;
  result: Prisma.InputJsonValue | null;
  userAgent: string | null;
  traceId: string | null;
};

export const MCP_ACTIVITY_FILTERS = ['all', 'reads', 'writes', 'unknown', 'refusals'] as const;

export const McpActivityFilterSchema = z.enum(MCP_ACTIVITY_FILTERS);

export type McpActivityFilter = z.infer<typeof McpActivityFilterSchema>;

export const McpActivityQuerySchema = z.object({
  search: z.string().trim().max(254).optional(),
  filter: McpActivityFilterSchema.default('all'),
  page: z.number().int().min(1).default(1),
});

export type McpActivityQuery = z.infer<typeof McpActivityQuerySchema>;

export const McpActivityEntrySchema = z.object({
  id: z.string(),
  createdAt: z.date(),
  userId: z.string(),
  userEmail: z.string(),
  credentialKind: z.nativeEnum(McpCredentialKind),
  credentialName: z.string().nullable(),
  clientTrust: z.nativeEnum(McpClientTrust).nullable(),
  dashboardId: z.string().nullable(),
  domain: z.string().nullable(),
  tool: z.string(),
  access: z.nativeEnum(McpToolAccess),
  outcome: z.nativeEnum(McpToolOutcome),
  refusalReason: z.nativeEnum(McpRefusalReason).nullable(),
  error: z.string().nullable(),
  internalError: z.boolean(),
  durationMs: z.number().int().nullable(),
  args: z.unknown(),
  result: z.unknown(),
  userAgent: z.string().nullable(),
  traceId: z.string().nullable(),
});

export type McpActivityEntry = z.infer<typeof McpActivityEntrySchema>;
