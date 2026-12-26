'use client';

import type { ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { FilterPreservingLink } from '@/components/ui/FilterPreservingLink';
import { useDashboardAuth } from '@/contexts/DashboardAuthProvider';
import type { BARouterOutputs } from '@/trpc/client';
import { formatMoney } from '@/utils/formatters';

type Notes = BARouterOutputs['revenue']['summary'];

/** For whoever can change something there. */
function SettingsLink({ children }: { children: ReactNode }) {
  if (!useDashboardAuth().hasPermission('canManageSettings')) return null;
  return (
    <FilterPreservingLink href='settings/revenue' className='underline underline-offset-2'>
      {children}
    </FilterPreservingLink>
  );
}

type RevenueNotesProps = {
  notes: Pick<Notes, 'isTest' | 'isFiltered' | 'importState'>;
  /** What this report says about its own numbers. */
  children?: ReactNode;
};

/** Goes with every report that shows revenue, to say when the numbers are not the whole story. */
export function RevenueNotes({ notes, children }: RevenueNotesProps) {
  const t = useTranslations('revenue.notes');

  return (
    <div className='text-muted-foreground space-y-1 text-xs empty:hidden'>
      {(notes.importState === 'needs_attention' || notes.importState === 'delayed') && (
        <p className='flex items-start gap-1.5 font-medium text-amber-700 dark:text-amber-400'>
          <TriangleAlert className='mt-px size-3.5 shrink-0' aria-hidden />
          <span>
            {notes.importState === 'delayed' ? t('delayed') : t('needsAttention')}{' '}
            <SettingsLink>{t('openSettings')}</SettingsLink>
          </span>
        </p>
      )}
      {notes.importState === 'importing' && <p>{t('importing')}</p>}
      {notes.isTest && <p className='font-medium'>{t('test')}</p>}
      {notes.isFiltered && <p>{t('filtered')}</p>}
      {children}
    </div>
  );
}

/** For reports by source or campaign: the money that is in the total but in none of their rows. */
export function UnmatchedRevenue({
  notes: { unmatchedRevenue, unmatchedPayments, currency },
}: {
  notes: Pick<Notes, 'currency' | 'unmatchedRevenue' | 'unmatchedPayments'>;
}) {
  const t = useTranslations('revenue.notes');
  const locale = useLocale();
  if (unmatchedPayments === 0) return null;

  return (
    <p>
      {t('unmatched', { amount: formatMoney(unmatchedRevenue, currency, locale), count: unmatchedPayments })}{' '}
      <SettingsLink>{t('why')}</SettingsLink>
    </p>
  );
}
