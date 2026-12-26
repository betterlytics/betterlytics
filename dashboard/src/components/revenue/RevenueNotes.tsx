'use client';

import type { ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { FilterPreservingLink } from '@/components/ui/FilterPreservingLink';
import { useDashboardAuth } from '@/contexts/DashboardAuthProvider';
import type { BARouterOutputs } from '@/trpc/client';
import { formatMoney } from '@/utils/formatters';

type RevenueNotesProps = {
  notes: Pick<
    BARouterOutputs['revenue']['summary'],
    'currency' | 'isTest' | 'isFiltered' | 'importState' | 'unmatchedRevenue' | 'unmatchedPayments'
  >;
  /** What this report says about its own numbers. */
  children?: ReactNode;
};

/** Goes with every report that shows revenue: which part of the money it leaves out, and whether it is complete. */
export function RevenueNotes({ notes, children }: RevenueNotesProps) {
  const t = useTranslations('revenue.notes');
  const locale = useLocale();
  const canManage = useDashboardAuth().hasPermission('canManageSettings');
  const settingsLink = (text: string) => (
    <FilterPreservingLink href='settings/revenue' className='underline underline-offset-2'>
      {text}
    </FilterPreservingLink>
  );

  return (
    <div className='text-muted-foreground space-y-1 text-xs'>
      {(notes.importState === 'needs_attention' || notes.importState === 'delayed') && (
        <p className='flex items-center gap-1.5 font-medium text-amber-600 dark:text-amber-500'>
          <TriangleAlert className='size-3.5 shrink-0' aria-hidden />
          <span>
            {notes.importState === 'delayed' ? t('delayed') : t('needsAttention')}{' '}
            {canManage && settingsLink(t('openSettings'))}
          </span>
        </p>
      )}
      {notes.importState === 'importing' && <p>{t('importing')}</p>}
      {notes.isTest && <p className='font-medium'>{t('test')}</p>}
      {notes.isFiltered && <p>{t('filtered')}</p>}
      <p>
        {children}{' '}
        {notes.unmatchedPayments > 0 && (
          <>
            {t('unmatched', {
              amount: formatMoney(notes.unmatchedRevenue, notes.currency, locale),
              count: notes.unmatchedPayments,
            })}{' '}
            {canManage && settingsLink(t('why'))}
          </>
        )}
      </p>
    </div>
  );
}
