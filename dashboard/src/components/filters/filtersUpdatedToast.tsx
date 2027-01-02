'use client';

import { useCallback, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { MinusIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { FilterDescription } from '@/components/filters/FilterDescription';
import { useQueryFiltersContext } from '@/contexts/QueryFiltersContextProvider';
import {
  diffQueryFilters,
  MAX_FILTER_ROWS,
  undoQueryFilterDiff,
  type QueryFilter,
} from '@/entities/analytics/filter.entities';
import { generateTempId } from '@/utils/temporaryId';

const FILTER_TOAST_DURATION_MS = 10000;

let currentToastId: string | undefined;

type FilterChanges = {
  added: QueryFilter[];
  removed: QueryFilter[];
  // Counts the removed filters instead of listing them
  summarised?: boolean;
};

export function showFiltersUpdatedToast(props: FilterChanges & { onUndo: () => void }) {
  if (currentToastId !== undefined) toast.dismiss(currentToastId);
  const id = generateTempId();
  currentToastId = id;
  const onUndo = () => {
    props.onUndo();
    toast.dismiss(id);
  };
  toast(<FiltersUpdatedToast {...props} onUndo={onUndo} />, {
    id,
    duration: FILTER_TOAST_DURATION_MS,
    // use the toast's full width.
    classNames: { content: 'w-full min-w-0', title: 'w-full min-w-0' },
  });
}

export function useNotifyFiltersUpdated() {
  const { setQueryFilters } = useQueryFiltersContext();
  const t = useTranslations('components.filters');
  return useCallback(
    (prev: QueryFilter[], next: QueryFilter[], options?: Pick<FilterChanges, 'summarised'>) => {
      const { added, removed } = diffQueryFilters(prev, next);
      if (added.length === 0 && removed.length === 0) return;
      showFiltersUpdatedToast({
        added,
        removed,
        summarised: options?.summarised,
        onUndo: () => {
          // Filters changed elsewhere since the toast can leave no room for everything it removed
          let overCap = false;
          flushSync(() =>
            setQueryFilters((fs) => {
              const undone = undoQueryFilterDiff(fs, { added, removed });
              overCap = undone.length > MAX_FILTER_ROWS;
              return undone.slice(0, MAX_FILTER_ROWS);
            }),
          );
          if (overCap) toast.warning(t('selector.maxFiltersReachedToast', { max: MAX_FILTER_ROWS }));
        },
      });
    },
    [setQueryFilters, t],
  );
}

/* The toast's Undo targets the query-filter state of the shell that hosts
   click-to-filter, so that shell dismisses the toast when it unmounts. */
export function useDismissFilterToastOnUnmount() {
  useEffect(() => {
    return () => {
      if (currentToastId !== undefined) toast.dismiss(currentToastId);
    };
  }, []);
}

function FiltersUpdatedToast({ added, removed, summarised, onUndo }: FilterChanges & { onUndo: () => void }) {
  const t = useTranslations('components.filters');

  // A same-column replacement reads as the pill changing value; only real disappearances get a minus row.
  const addedColumns = new Set(added.map((filter) => filter.column));
  const visibleRemoved = removed.filter((filter) => !addedColumns.has(filter.column));

  return (
    <div className='flex w-full min-w-0 flex-col gap-1.5'>
      <div className='flex w-full items-center justify-between gap-3'>
        <span className='text-sm font-medium'>{t('toastFiltersUpdated')}</span>
        <Button variant='outline' size='sm' className='h-6 shrink-0 cursor-pointer px-2 text-xs' onClick={onUndo}>
          {t('selector.toastUndo')}
        </Button>
      </div>
      <div className='flex min-w-0 flex-col gap-0.5'>
        {summarised ? (
          <span className='flex min-w-0 items-center gap-1'>
            <MinusIcon aria-hidden className='size-3 shrink-0' />
            <span className='truncate font-sans'>{t('toastFiltersRemoved', { count: removed.length })}</span>
          </span>
        ) : (
          <>
            {added.map((filter) => (
              <span key={filter.id} className='flex min-w-0 items-center gap-1'>
                <PlusIcon aria-hidden className='size-3 shrink-0' />
                <span className='sr-only'>{t('toastFilterAdded')}</span>
                <FilterDescription filter={filter} className='max-w-full' />
              </span>
            ))}
            {visibleRemoved.map((filter) => (
              <span key={filter.id} className='flex min-w-0 items-center gap-1'>
                <MinusIcon aria-hidden className='size-3 shrink-0' />
                <span className='sr-only'>{t('toastFilterRemoved')}</span>
                <FilterDescription filter={filter} className='max-w-full' />
              </span>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
