'use client';
import { useMemo, useRef, type MouseEvent } from 'react';
import { useTranslations } from 'next-intl';
import { PlusIcon } from 'lucide-react';
import { useDashboardAuth } from '@/contexts/DashboardAuthProvider';
import { useQueryFiltersContext } from '@/contexts/QueryFiltersContextProvider';
import { useQueryFiltersEditor } from '@/contexts/QueryFiltersEditorProvider';
import { MAX_FILTER_ROWS } from '@/entities/analytics/filter.entities';
import { FilterBand } from '@/components/filters/FilterBand';
import { FilterBandButton } from '@/components/filters/FilterBandButton';
import { FilterPill } from '@/components/filters/FilterPill';
import { useNotifyFiltersUpdated } from '@/components/filters/filtersUpdatedToast';
import { useAllowedQueryFilters } from '@/hooks/use-is-filter-column-allowed';
import { filterEmptyQueryFilters } from '@/utils/queryFilters';

type ActiveQueryFiltersProps = {
  variant?: 'row' | 'band';
};

export function ActiveQueryFilters({ variant = 'row' }: ActiveQueryFiltersProps) {
  const { queryFilters, removeQueryFilter, setQueryFilters } = useQueryFiltersContext();
  const t = useTranslations('components.filters');
  const notifyFiltersUpdated = useNotifyFiltersUpdated();
  const { openEditor, isOpen: editorOpen, setIsOpen: setEditorOpen } = useQueryFiltersEditor();
  const { isDemo } = useDashboardAuth();
  const band = variant === 'band';
  const nonEmptyFilters = useMemo(() => filterEmptyQueryFilters(queryFilters), [queryFilters]);
  const activeCount = useAllowedQueryFilters(nonEmptyFilters).length;

  // Pills present on first render (e.g. from the URL) must not replay the entrance pulse.
  const initialIdsRef = useRef<Set<string> | null>(null);
  const initialIds = (initialIdsRef.current ??= new Set(queryFilters.map((filter) => filter.id)));

  if (queryFilters.length === 0) {
    return null;
  }

  // Keeps focus off <body> once the pills unmount; only a keyboard press scrolls the trigger into view
  const focusFiltersTrigger = ({ currentTarget, detail }: MouseEvent<HTMLElement>) =>
    currentTarget
      .closest('[data-slot=dashboard-filters]')
      ?.querySelector<HTMLElement>('[data-query-filters-trigger]')
      ?.focus({ preventScroll: detail !== 0 });

  const clearAll = (event: MouseEvent<HTMLElement>) => {
    focusFiltersTrigger(event);
    setQueryFilters([]);
    notifyFiltersUpdated(queryFilters, [], { summarised: true });
  };

  const pills = queryFilters.map((filter) => (
    <FilterPill
      key={filter.id}
      filter={filter}
      variant={variant}
      isNew={!initialIds.has(filter.id)}
      onRemove={(event) => {
        if (queryFilters.length === 1) focusFiltersTrigger(event);
        removeQueryFilter(filter.id);
      }}
    />
  ));

  if (!band) {
    return <div className='flex flex-wrap gap-1 sm:justify-end'>{pills}</div>;
  }

  const atLimit = queryFilters.length >= MAX_FILTER_ROWS;

  return (
    <FilterBand
      pills={pills}
      pillsKey={queryFilters}
      activeCount={activeCount}
      label={t('activeFilters')}
      onClearAll={clearAll}
      editorOpen={editorOpen}
      onToggleEditor={() => setEditorOpen(!editorOpen)}
      action={
        !isDemo && (
          <FilterBandButton
            data-band-editor=''
            icon={<PlusIcon />}
            aria-label={t('selector.addFilter')}
            disabled={atLimit}
            tooltip={atLimit ? t('selector.maxFiltersReached', { max: MAX_FILTER_ROWS }) : t('selector.addFilter')}
            onClick={() => openEditor({ newFilter: true })}
          />
        )
      }
    />
  );
}
