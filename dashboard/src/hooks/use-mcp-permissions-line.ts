'use client';

import { useTranslations } from 'next-intl';
import { groupWriteScopes, MCP_READ_SCOPE, writeScopesIn, type McpScope } from '@/mcp/auth/scopes';

/** A connection's or token's permissions as one line: reading, then the changes in the order consent lists them. */
export function useMcpPermissionsLine(scopes: McpScope[]): string {
  const t = useTranslations('components.userSettings.aiAccess');
  const changes = groupWriteScopes(writeScopesIn(scopes)).flatMap((entry) =>
    entry.kind === 'scope' ? [entry.scope] : entry.scopes,
  );
  return [
    ...(scopes.includes(MCP_READ_SCOPE) ? [t('scopes.readAnalytics')] : []),
    ...changes.map((scope) => t(`writeScopes.${scope}.label`)),
  ].join(', ');
}
