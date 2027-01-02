import type { McpCredentialKind, McpRefusalReason, McpToolAccess } from '@prisma/client';
import { Badge } from '@/components/ui/badge';
import type { McpActivityEntry } from '@/entities/dashboard/mcpAuditLog.entities';

export const CREDENTIAL_KIND_LABELS: Record<McpCredentialKind, string> = {
  oauth: 'Connection',
  token: 'Token',
};

export const ACCESS_LABELS: Record<McpToolAccess, string> = {
  read: 'Read',
  write: 'Write',
  unknown: 'Unknown',
};

export const REFUSAL_LABELS: Record<McpRefusalReason, string> = {
  missing_scope: 'Missing permission',
  role: 'Role not allowed',
};

export function UnverifiedBadge({ entry }: { entry: McpActivityEntry }) {
  if (entry.clientTrust !== 'selfRegistered') return null;
  return (
    <Badge variant='outline' className='text-muted-foreground shrink-0'>
      Unverified
    </Badge>
  );
}

export function OutcomeText({ entry, showSuccess = false }: { entry: McpActivityEntry; showSuccess?: boolean }) {
  switch (entry.outcome) {
    case 'refused':
      return (
        <span className='text-amber-600 dark:text-amber-400'>
          {entry.refusalReason ? REFUSAL_LABELS[entry.refusalReason] : 'Refused'}
        </span>
      );
    case 'error':
      return <span className='text-destructive'>{entry.internalError ? 'Internal error' : 'Error'}</span>;
    case 'success':
      return showSuccess ? <span>Success</span> : null;
    default:
      entry.outcome satisfies never;
      return null;
  }
}
