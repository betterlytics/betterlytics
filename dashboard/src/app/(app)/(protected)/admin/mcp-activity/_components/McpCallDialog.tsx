'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  isTruncatedJson,
  MAX_AUDIT_JSON_LENGTH,
  UNEXPECTED_ERROR_MESSAGE,
  type McpActivityEntry,
} from '@/entities/dashboard/mcpAuditLog.entities';
import { cn } from '@/lib/utils';
import { LocalDate } from '@/app/(app)/(protected)/admin/_components/LocalDate';
import { ACCESS_LABELS, CREDENTIAL_KIND_LABELS, OutcomeText, UnverifiedBadge } from './McpCallLabels';

const CODE_BLOCK = 'bg-muted max-h-64 overflow-auto rounded-md p-3 font-mono text-xs whitespace-pre-wrap';
// The shared destructive red measures 3.4:1 on bg-muted in light mode, under AA for this small text
const ERROR_TEXT = 'text-red-700 dark:text-destructive';

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='flex items-center justify-between gap-4'>
      <dt className='text-sm font-medium'>{label}</dt>
      <dd className='text-muted-foreground flex min-w-0 items-center gap-2 text-right text-sm break-words'>
        {children}
      </dd>
    </div>
  );
}

function JsonBlock({ label, value }: { label: string; value: unknown }) {
  const truncated = isTruncatedJson(value);
  return (
    <div className='space-y-2'>
      <h3 className='text-sm font-medium'>{label}</h3>
      <pre className={cn(CODE_BLOCK, 'break-all')}>{truncated ? value.json : JSON.stringify(value, null, 2)}</pre>
      {truncated && (
        <p className='text-muted-foreground text-xs'>
          Cut at {MAX_AUDIT_JSON_LENGTH.toLocaleString('en-US')} characters.
        </p>
      )}
    </div>
  );
}

function AgentSaw({ message }: { message: string }) {
  return <p className='text-muted-foreground text-sm break-words'>The agent saw “{message}”</p>;
}

type McpCallDialogProps = {
  // kept while the dialog closes, so its content stays through the closing animation
  entry: McpActivityEntry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function McpCallDialog({ entry, open, onOpenChange }: McpCallDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {entry && (
        <DialogContent className='sm:max-w-2xl'>
          <DialogHeader>
            <DialogTitle className='font-mono break-all'>{entry.tool}</DialogTitle>
            <DialogDescription>
              <LocalDate date={entry.createdAt} includeTime />
            </DialogDescription>
          </DialogHeader>
          <div className='max-h-[60vh] space-y-6 overflow-y-auto'>
            <dl className='space-y-2'>
              <Detail label='User'>
                <Link href={`/admin/users/${entry.userId}`} className='hover:underline'>
                  {entry.userEmail}
                </Link>
              </Detail>
              <Detail label='Credential'>
                <span>
                  {entry.credentialName ?? 'Unnamed'} ({CREDENTIAL_KIND_LABELS[entry.credentialKind]})
                </span>
                <UnverifiedBadge entry={entry} />
              </Detail>
              <Detail label='Dashboard'>{entry.domain ?? entry.dashboardId ?? '-'}</Detail>
              <Detail label='Access'>{ACCESS_LABELS[entry.access]}</Detail>
              <Detail label='Outcome'>
                <OutcomeText entry={entry} showSuccess />
              </Detail>
              <Detail label='Duration'>{entry.durationMs === null ? '-' : `${entry.durationMs} ms`}</Detail>
              {entry.userAgent && <Detail label='User agent'>{entry.userAgent}</Detail>}
              {entry.traceId && (
                <Detail label='Trace ID'>
                  <span className='font-mono break-all'>{entry.traceId}</span>
                </Detail>
              )}
            </dl>

            {entry.error && (
              <div className='space-y-2'>
                <h3 className='text-sm font-medium'>{entry.outcome === 'refused' ? 'Refusal' : 'Error'}</h3>
                {entry.outcome === 'refused' ? (
                  <AgentSaw message={entry.error} />
                ) : (
                  <pre className={cn(CODE_BLOCK, ERROR_TEXT, 'break-words')}>{entry.error}</pre>
                )}
                {entry.internalError && <AgentSaw message={UNEXPECTED_ERROR_MESSAGE} />}
              </div>
            )}

            <JsonBlock label='Arguments' value={entry.args} />
            {entry.result !== null && <JsonBlock label='Result' value={entry.result} />}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
