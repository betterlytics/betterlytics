'use client';

import { Fragment, useEffect, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { McpActivityEntry } from '@/entities/dashboard/mcpAuditLog.entities';
import { groupByDay } from '@/app/(app)/(protected)/admin/mcp-activity/_lib/dayGroups';
import { McpCallDialog } from './McpCallDialog';
import { ACCESS_LABELS, OutcomeText, UnverifiedBadge } from './McpCallLabels';

const TIME = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' });

type McpActivityTableProps = {
  entries: McpActivityEntry[];
  emptyMessage: string;
};

export function McpActivityTable({ entries, emptyMessage }: McpActivityTableProps) {
  const [mounted, setMounted] = useState(false);
  const [selected, setSelected] = useState<McpActivityEntry | null>(null);
  const [open, setOpen] = useState(false);
  // days and times are the browser's own, so the rows render after mount, like LocalDate
  useEffect(() => setMounted(true), []);

  const show = (entry: McpActivityEntry) => {
    setSelected(entry);
    setOpen(true);
  };

  return (
    <div className='bg-card rounded-md border'>
      <Table>
        <TableHeader>
          <TableRow className='hover:bg-transparent'>
            <TableHead className='w-24 pl-4'>Time</TableHead>
            <TableHead>Tool</TableHead>
            <TableHead className='hidden lg:table-cell'>Dashboard</TableHead>
            <TableHead className='hidden sm:table-cell'>User</TableHead>
            <TableHead className='hidden xl:table-cell'>Credential</TableHead>
            <TableHead className='pr-4 text-right'>Outcome</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className='text-muted-foreground py-10 text-center'>
                {emptyMessage}
              </TableCell>
            </TableRow>
          )}
          {!mounted &&
            entries.map((entry) => (
              <TableRow key={entry.id} className='hover:bg-transparent'>
                <TableCell colSpan={6} className='px-4'>
                  <Skeleton className='h-5' />
                </TableCell>
              </TableRow>
            ))}
          {mounted &&
            groupByDay(entries).map((day) => (
              <Fragment key={day.key}>
                <TableRow className='bg-muted/40 hover:bg-muted/40'>
                  <TableCell colSpan={6} className='py-1.5 pl-4 font-medium'>
                    {day.label}
                  </TableCell>
                </TableRow>
                {day.items.map((entry) => (
                  <TableRow key={entry.id} onClick={() => show(entry)} className='cursor-pointer'>
                    <TableCell className='text-muted-foreground pl-4 tabular-nums'>
                      {TIME.format(entry.createdAt)}
                    </TableCell>
                    {/* takes the width the other columns leave, so a long name never pushes them out of view */}
                    <TableCell className='w-full max-w-0'>
                      <div className='flex items-center gap-2'>
                        {/* its click reaches the row, so the keyboard opens the call too */}
                        <button
                          type='button'
                          aria-haspopup='dialog'
                          className='focus-visible:ring-ring/50 cursor-pointer truncate rounded-sm font-mono font-medium outline-none focus-visible:ring-2'
                        >
                          {entry.tool}
                        </button>
                        {entry.access !== 'read' && (
                          <span className='text-muted-foreground hidden shrink-0 text-xs sm:inline'>
                            {ACCESS_LABELS[entry.access]}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className='text-muted-foreground hidden max-w-44 truncate lg:table-cell'>
                      {entry.domain ?? entry.dashboardId ?? '-'}
                    </TableCell>
                    <TableCell className='hidden max-w-56 truncate sm:table-cell'>{entry.userEmail}</TableCell>
                    <TableCell className='text-muted-foreground hidden max-w-56 xl:table-cell'>
                      <div className='flex min-w-0 items-center gap-2'>
                        <span className='truncate'>{entry.credentialName ?? 'Unnamed'}</span>
                        <UnverifiedBadge entry={entry} />
                      </div>
                    </TableCell>
                    {/* a long refusal reason wraps where space is short, so the tool name keeps it */}
                    <TableCell className='max-w-24 pr-4 text-right whitespace-normal lg:max-w-none lg:whitespace-nowrap'>
                      <OutcomeText entry={entry} />
                    </TableCell>
                  </TableRow>
                ))}
              </Fragment>
            ))}
        </TableBody>
      </Table>
      <McpCallDialog entry={selected} open={open} onOpenChange={setOpen} />
    </div>
  );
}
