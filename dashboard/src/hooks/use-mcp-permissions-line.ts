'use client';

import { useTranslations } from 'next-intl';
import { MCP_READ_SCOPE, MCP_WRITE_SCOPE_DEFINITIONS, type McpScope } from '@/mcp/auth/scopes';

/** A connection's or token's permissions as one line, in the order given. */
export function useMcpPermissionsLine(scopes: McpScope[]): string {
  const t = useTranslations('components.userSettings.aiAccess.scopes');
  return scopes
    .map((scope) => (scope === MCP_READ_SCOPE ? t('readAnalytics') : MCP_WRITE_SCOPE_DEFINITIONS[scope].label))
    .join(', ');
}
