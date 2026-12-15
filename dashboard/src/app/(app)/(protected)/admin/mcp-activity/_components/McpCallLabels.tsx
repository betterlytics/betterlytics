import type { McpCredentialKind, McpRefusalReason } from '@prisma/client';
import type { McpActivityEntry } from '@/entities/dashboard/mcpAuditLog.entities';

export const CREDENTIAL_KIND_LABELS: Record<McpCredentialKind, string> = {
  oauth: 'Connection',
  token: 'Token',
};

export const REFUSAL_LABELS: Record<McpRefusalReason, string> = {
  missing_scope: 'Missing permission',
  role: 'Role not allowed',
};

/** A refusal as its reason in amber, an error in red. Success is the normal case, so it shows only when asked. */
export function OutcomeText({ entry, showSuccess = false }: { entry: McpActivityEntry; showSuccess?: boolean }) {
  switch (entry.outcome) {
    case 'refused':
      return (
        <span className='text-amber-600 dark:text-amber-400'>
          {entry.refusalReason ? REFUSAL_LABELS[entry.refusalReason] : 'Refused'}
        </span>
      );
    case 'error':
      return <span className='text-destructive'>Error</span>;
    case 'success':
      return showSuccess ? <span>Success</span> : null;
    default:
      entry.outcome satisfies never;
      return null;
  }
}
