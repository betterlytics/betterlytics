import 'server-only';

import { createHash } from 'crypto';
import { MCP_TOKEN_LIFETIME_DAYS, McpTokenLifetime } from '@/entities/dashboard/mcpToken.entities';

/** An Authorization header value with the Bearer scheme in any case; the first group is the credential. */
export const BEARER_CREDENTIALS = /^bearer\s+(\S+)\s*$/i;

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function expiresAtFromLifetime(lifetime: McpTokenLifetime): Date | null {
  if (lifetime === 'never') return null;
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + MCP_TOKEN_LIFETIME_DAYS[lifetime]);
  return expiresAt;
}
