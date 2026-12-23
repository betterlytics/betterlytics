'use client';

import { Dispatch, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SaveIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { QueryFilterInputRow } from '@/components/filters/QueryFilterInputRow';
import { useQueryFilters } from '@/hooks/use-query-filters';
import { useFilterColumnStatus, useFilterColumnDisabledMessage } from '@/hooks/use-is-filter-column-allowed';
import { Separator } from '@/components/ui/separator';
import { filterEmptyQueryFilters, isQueryFiltersEqual } from '@/utils/queryFilters';
import { useTranslations } from 'next-intl';
import { DisabledTooltip } from '@/components/tooltip/DisabledTooltip';
import { MAX_FILTER_ROWS, type QueryFilter } from '@/entities/analytics/filter.entities';
import { type PropertyKeysBySource } from '@/entities/analytics/propertySources';
import { SaveQueryFilterDialog } from '@/components/filters/SaveQueryFilterDialog';
import { SavedFiltersSection } from '@/components/filters/SavedFiltersSection';
import { useSavedFiltersLimitReached } from '@/hooks/use-saved-filters';
import { PermissionGate } from '@/components/tooltip/PermissionGate';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { type QueryFilterPart, type QueryFiltersEditorFocus } from '@/contexts/QueryFiltersEditorProvider';

const FILTER_PART_CONTROL_SELECTORS: Record<QueryFilterPart, string> = {
  column: '[data-slot="dropdown-menu-trigger"]',
  operator: '[data-slot="select-trigger"]',
  values: 'input[role="combobox"]',
};
const ENABLED_CONTROL_SELECTOR = 'button:not(:disabled), input:not(:disabled)';

type QueryFiltersSelectorContentProps = {
  initialFilters: QueryFilter[];
  filters: ReturnType<typeof useQueryFilters>;
  isSavedFiltersOpen: boolean;
  setIsSavedFiltersOpen: Dispatch<boolean>;
  onApply: (filters: QueryFilter[]) => void;
  onCancel: () => void;
  onLoadSavedFilter?: (filters: QueryFilter[]) => void;
  propertyKeys?: PropertyKeysBySource;
  focusTarget?: QueryFiltersEditorFocus | null;
};

export function QueryFiltersSelectorContent({
  initialFilters,
  filters,
  isSavedFiltersOpen,
  setIsSavedFiltersOpen,
  onApply,
  onCancel,
  onLoadSavedFilter,
  propertyKeys,
  focusTarget,
}: QueryFiltersSelectorContentProps) {
  const t = useTranslations('components.filters');
  const getColumnStatus = useFilterColumnStatus();
  const getDisabledMessage = useFilterColumnDisabledMessage();
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);

  const { queryFilters, addEmptyQueryFilter, removeQueryFilter, updateQueryFilter } = filters;

  const filtersListRef = useRef<HTMLDivElement>(null);

  const focusLastRow = useCallback(() => {
    const rows = filtersListRef.current?.children;
    const trigger = rows?.[rows.length - 1]?.querySelector<HTMLButtonElement>(
      '[data-slot="dropdown-menu-trigger"]',
    );
    trigger?.focus({ focusVisible: true } as FocusOptions);
  }, []);

  const focusesAddedRow = useRef(false);

  const handleAddFilter = useCallback(() => {
    focusesAddedRow.current = true;
    addEmptyQueryFilter();
  }, [addEmptyQueryFilter]);

  // Waits for the new row to be in the DOM, which a frame alone does not guarantee
  useEffect(() => {
    if (!focusesAddedRow.current) return;
    focusesAddedRow.current = false;
    focusLastRow();
  }, [queryFilters.length, focusLastRow]);

  useEffect(() => {
    if (!focusTarget) return;
    const frame = requestAnimationFrame(() => {
      if ('newFilter' in focusTarget) {
        // A full draft, or an empty row left over from an earlier open, takes focus instead of a new row
        if (queryFilters.length >= MAX_FILTER_ROWS || queryFilters.at(-1)?.values.length === 0) focusLastRow();
        else handleAddFilter();
        return;
      }
      const list = filtersListRef.current;
      const index = queryFilters.findIndex((filter) => filter.id === focusTarget.filterId);
      const row = list?.children[index];
      row?.scrollIntoView({ block: 'nearest' });
      // A disabled row (or one no longer in the draft) still needs focus inside the editor,
      // so fall back to the row's first focusable control (its remove button), then the list's.
      const candidates = [
        ...(row?.querySelectorAll<HTMLElement>(FILTER_PART_CONTROL_SELECTORS[focusTarget.part]) ?? []),
        ...(row?.querySelectorAll<HTMLElement>(ENABLED_CONTROL_SELECTOR) ?? []),
        ...(list?.querySelectorAll<HTMLElement>(ENABLED_CONTROL_SELECTOR) ?? []),
      ];
      for (const control of candidates) {
        control.focus({ focusVisible: true } as FocusOptions);
        if (document.activeElement === control) break;
      }
    });
    return () => cancelAnimationFrame(frame);
    // Only a new target moves focus; draft edits while the editor is open must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTarget]);

  const applyFilters = useCallback(() => {
    onApply(filterEmptyQueryFilters(queryFilters));
  }, [queryFilters, onApply]);

  const handleLoadSavedFilter = useCallback(
    (filters: QueryFilter[]) => {
      (onLoadSavedFilter ?? onApply)(filters);
    },
    [onApply, onLoadSavedFilter],
  );

  const requestFilterRemoval = useCallback(
    (id: QueryFilter['id']) => {
      if (queryFilters.length <= 1) {
        updateQueryFilter({ id, column: 'url', operator: '=', values: [] });
      } else {
        removeQueryFilter(id);
      }
    },
    [queryFilters.length, updateQueryFilter, removeQueryFilter],
  );

  const isFiltersModified = useMemo(() => {
    const filteredQueryFilters = filterEmptyQueryFilters(queryFilters);
    const filteredInitialFilters = filterEmptyQueryFilters(initialFilters);
    return (
      filteredQueryFilters.length !== filteredInitialFilters.length ||
      filteredQueryFilters.some((filter, index) => {
        const initFilter = filteredInitialFilters[index];
        return isQueryFiltersEqual(initFilter, filter) === false;
      })
    );
  }, [initialFilters, queryFilters]);

  const hasValidFilters = filterEmptyQueryFilters(queryFilters).length > 0;
  const canApply = isFiltersModified;

  const { data: isSavedFiltersLimitReached } = useSavedFiltersLimitReached();

  const atCap = queryFilters.length >= MAX_FILTER_ROWS;

  const ActionsRow = (
    <div className='flex flex-col gap-2 md:flex-row md:items-center md:justify-between'>
      <DisabledTooltip disabled={atCap} message={t('selector.maxFiltersReached', { max: MAX_FILTER_ROWS })}>
        {(isCapDisabled) => (
          <PermissionGate allowViewer when={queryFilters.length >= 1}>
            {(isPermDisabled) => (
              <Button
                className='h-8 w-full cursor-pointer md:w-28'
                onClick={() => {
                  if (isPermDisabled || isCapDisabled) return;
                  handleAddFilter();
                }}
                variant='outline'
                disabled={isPermDisabled || isCapDisabled}
              >
                {t('selector.addFilter')}
              </Button>
            )}
          </PermissionGate>
        )}
      </DisabledTooltip>
      <div className='flex w-full justify-between gap-2 md:w-auto md:justify-end md:gap-2'>
        <PermissionGate>
          {(disabled) => (
            <DisabledTooltip
              disabled={Boolean(!disabled && isSavedFiltersLimitReached)}
              message={t('selector.savedFiltersLimitReached')}
            >
              {(isLimitDisabled) => (
                <Button
                  className='h-8 cursor-pointer'
                  variant='ghost'
                  onClick={() => setIsSaveDialogOpen(true)}
                  disabled={disabled || !hasValidFilters || isLimitDisabled}
                >
                  <SaveIcon className='h-4 w-4' />
                </Button>
              )}
            </DisabledTooltip>
          )}
        </PermissionGate>
        <Button
          className='h-8 w-[48%] max-w-[110px] cursor-pointer md:w-auto'
          disabled={!canApply}
          onClick={onCancel}
          variant='ghost'
        >
          {t('selector.cancel')}
        </Button>
        <Button
          className='h-8 w-[48%] max-w-[110px] cursor-pointer md:w-auto'
          disabled={!canApply}
          onClick={applyFilters}
          variant={canApply ? 'default' : 'ghost'}
        >
          {t('selector.apply')}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <div
        className={cn(
          'grid grid-cols-1 grid-rows-[minmax(3rem,1fr)_auto_auto] gap-2 overflow-hidden p-1',
          'max-h-[calc(85vh_-_4rem)]',
          'md:max-h-[calc(var(--radix-popover-content-available-height,85vh)_-_1.5rem)]',
          '[&_[data-slot=scroll-area-scrollbar]]:!w-2',
        )}
        style={{ '--query-filters-popover-min-h': '11rem' } as React.CSSProperties}
      >
        <ScrollArea
          className='h-full min-h-0'
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
        >
          <div ref={filtersListRef} className='space-y-1'>
            {queryFilters.map((filter) => {
              const status = getColumnStatus(filter.column);
              return (
                <QueryFilterInputRow
                  key={filter.id}
                  onFilterUpdate={updateQueryFilter}
                  filter={filter}
                  requestRemoval={requestFilterRemoval}
                  propertyKeys={propertyKeys}
                  disabled={status.disabled}
                  disabledMessage={getDisabledMessage(status) ?? undefined}
                />
              );
            })}
          </div>
        </ScrollArea>
        <Separator />
        {ActionsRow}
        <SavedFiltersSection
          onLoadFilter={handleLoadSavedFilter}
          isOpen={isSavedFiltersOpen}
          onOpenChange={setIsSavedFiltersOpen}
        />
      </div>

      <SaveQueryFilterDialog open={isSaveDialogOpen} onOpenChange={setIsSaveDialogOpen} filters={queryFilters} />
    </>
  );
}
