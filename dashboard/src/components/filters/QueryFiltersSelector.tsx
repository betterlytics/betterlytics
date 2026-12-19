'use client';

import {
  ComponentProps,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type AnimationEvent,
} from 'react';
import { ChevronDownIcon, FilterIcon } from 'lucide-react';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useQueryFiltersContext } from '@/contexts/QueryFiltersContextProvider';
import { useQueryFilters } from '@/hooks/use-query-filters';
import { filterEmptyQueryFilters } from '@/utils/queryFilters';
import { useIsMobile } from '@/hooks/use-mobile';
import { useTranslations } from 'next-intl';
import { MAX_FILTER_ROWS, type QueryFilter } from '@/entities/analytics/filter.entities';
import { generateTempId } from '@/utils/temporaryId';
import { baEvent } from '@/lib/ba-event';
import { usePropertyKeys } from '@/hooks/use-property-keys';
import { useAllowedQueryFilters } from '@/hooks/use-is-filter-column-allowed';
import { QueryFiltersSelectorContent } from '@/components/filters/QueryFiltersSelectorContent';
import { useQueryFiltersEditor } from '@/contexts/QueryFiltersEditorProvider';

const initOrDefault = (filters: QueryFilter[]): QueryFilter[] =>
  filters.length > 0 ? filters : [{ id: generateTempId(), column: 'url', operator: '=', values: [] }];

type QueryFiltersSelectorProps = Omit<ComponentProps<typeof Popover>, 'open' | 'onOpenChange'> & {
  // Stands in for the trigger while that is scrolled out of view
  anchor?: HTMLElement | null;
};

export default function QueryFiltersSelector({ anchor, ...props }: QueryFiltersSelectorProps) {
  const { isOpen: isPopoverOpen, setIsOpen: setIsPopoverOpen, target, setDraftFull } = useQueryFiltersEditor();
  const [isSavedFiltersOpen, setIsSavedFiltersOpen] = useState(false);
  const isMobile = useIsMobile();
  const t = useTranslations('components.filters');
  const propertyKeys = usePropertyKeys();

  const { queryFilters: contextQueryFilters, setQueryFilters } = useQueryFiltersContext();
  const filters = useQueryFilters(initOrDefault(contextQueryFilters));
  const nonEmptyFilters = useMemo(() => filterEmptyQueryFilters(contextQueryFilters), [contextQueryFilters]);

  useEffect(() => {
    filters.setQueryFilters(initOrDefault(contextQueryFilters));
  }, [contextQueryFilters]);

  const draftFull =
    filters.queryFilters.length >= MAX_FILTER_ROWS && filters.queryFilters.at(-1)?.values.length !== 0;
  useEffect(() => setDraftFull(draftFull), [draftFull, setDraftFull]);

  const applyFilters = useCallback(
    (filters: QueryFilter[]) => {
      baEvent('query-filter-applied');
      setQueryFilters(filters);
      setIsPopoverOpen(false);
    },
    [setQueryFilters, setIsPopoverOpen],
  );

  const pendingCancelReset = useRef(false);

  const cancelFilters = useCallback(() => {
    pendingCancelReset.current = true;
    setIsPopoverOpen(false);
  }, [setIsPopoverOpen]);

  const handleContentAnimationEnd = useCallback(
    (e: AnimationEvent<HTMLDivElement>) => {
      if (!pendingCancelReset.current) return;
      if (e.currentTarget.dataset.state !== 'closed') return;
      pendingCancelReset.current = false;
      filters.setQueryFilters(initOrDefault(contextQueryFilters));
    },
    [filters, contextQueryFilters],
  );

  const handleLoadSavedFilter = useCallback(
    (filters: QueryFilter[]) => {
      baEvent('saved-query-filter-applied');
      setQueryFilters(filters);
      setIsPopoverOpen(false);
    },
    [setQueryFilters, setIsPopoverOpen],
  );

  const interactedOutsideRef = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<Element | null>(null);

  // A pill moves focus to its own filter row, so the default first-control focus is skipped.
  const handleOpenAutoFocus = useCallback(
    (e: Event) => {
      interactedOutsideRef.current = false;
      openerRef.current = document.activeElement;
      if (target) e.preventDefault();
    },
    [target],
  );

  // An interaction elsewhere closed the editor, so focus stays where the user put it, as Radix does by default.
  const handleInteractOutside = useCallback((e: Event) => {
    if (!e.defaultPrevented) interactedOutsideRef.current = true;
  }, []);

  const handleCloseAutoFocus = useCallback(
    (e: Event) => {
      if (interactedOutsideRef.current) return;
      const band = document.querySelector<HTMLElement>('[data-slot=active-filters-band]');
      const section =
        target && 'filterId' in target
          ? (band ?? document).querySelector<HTMLElement>(
              `[data-filter-pill="${CSS.escape(target.filterId)}"] [data-pill-part="${target.part}"]`,
            )
          : null;
      const opener = openerRef.current instanceof HTMLElement ? openerRef.current : null;
      const reachable = (element: HTMLElement | null) =>
        element?.isConnected &&
        element !== document.body &&
        !element.closest('[inert]') &&
        !element.matches(':disabled')
          ? element
          : null;
      const bandButton = band?.querySelector<HTMLElement>('[data-band-editor]');
      const next = reachable(section) ?? reachable(opener) ?? bandButton ?? triggerRef.current;
      if (!next) return;
      e.preventDefault();
      next.focus({ preventScroll: true });
    },
    [target],
  );

  // A click on another pill section or a band editor button retargets the open editor instead of closing it
  const handlePointerDownOutside = useCallback((e: CustomEvent<{ originalEvent: Event }>) => {
    const origin = e.detail.originalEvent.target;
    if (origin instanceof Element && origin.closest('[data-pill-part], [data-band-editor]')) e.preventDefault();
  }, []);

  const activeFilterCount = useAllowedQueryFilters(nonEmptyFilters).length;

  const anchorRef = useRef<HTMLElement | null>(null);

  // One anchor part throughout, as swapping it in would remount the trigger
  useLayoutEffect(() => {
    anchorRef.current = anchor ?? triggerRef.current;
  });

  const trigger = (
    <Button
      ref={triggerRef}
      variant='secondary'
      role='combobox'
      data-query-filters-trigger=''
      className={
        'border-input dark:bg-input/30 dark:hover:bg-input/50 hover:bg-accent min-w-[200px] cursor-pointer scroll-mt-[calc(var(--topbar-height)+1rem)] justify-between border bg-transparent shadow-xs transition-[color,box-shadow]'
      }
    >
      <div className='flex flex-1 items-center gap-2'>
        <FilterIcon className='h-4 w-4' />
        <span>{t('selector.triggerLabel')}</span>
        {activeFilterCount > 0 && (
          <Badge className='h-4.5 min-w-4.5 rounded-full px-1 text-[11px] tabular-nums'>{activeFilterCount}</Badge>
        )}
      </div>
      <ChevronDownIcon className='shrink-0 opacity-50' />
    </Button>
  );

  if (isMobile) {
    return (
      <Dialog open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
        <DialogTrigger asChild>{trigger}</DialogTrigger>
        <DialogContent
          aria-describedby={undefined}
          className='bg-popover max-h-[85vh] w-[calc(100vw-2rem)] max-w-[640px] overflow-y-auto px-2 py-3'
          onAnimationEnd={handleContentAnimationEnd}
          onOpenAutoFocus={handleOpenAutoFocus}
          onCloseAutoFocus={handleCloseAutoFocus}
        >
          <DialogHeader>
            <DialogTitle>{t('selector.title')}</DialogTitle>
          </DialogHeader>
          <QueryFiltersSelectorContent
            initialFilters={contextQueryFilters}
            filters={filters}
            isSavedFiltersOpen={isSavedFiltersOpen}
            setIsSavedFiltersOpen={setIsSavedFiltersOpen}
            onApply={applyFilters}
            onCancel={cancelFilters}
            onLoadSavedFilter={handleLoadSavedFilter}
            propertyKeys={propertyKeys}
            focusTarget={target}
          />
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Popover {...props} open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverAnchor virtualRef={anchorRef} />
      <PopoverContent
        className='w-[620px] max-w-[calc(100svw-48px)] border p-2 shadow-2xl'
        align='start'
        onAnimationEnd={handleContentAnimationEnd}
        onOpenAutoFocus={handleOpenAutoFocus}
        onCloseAutoFocus={handleCloseAutoFocus}
        onPointerDownOutside={handlePointerDownOutside}
        onInteractOutside={handleInteractOutside}
      >
        <QueryFiltersSelectorContent
          initialFilters={contextQueryFilters}
          filters={filters}
          isSavedFiltersOpen={isSavedFiltersOpen}
          setIsSavedFiltersOpen={setIsSavedFiltersOpen}
          onApply={applyFilters}
          onCancel={cancelFilters}
          onLoadSavedFilter={handleLoadSavedFilter}
          propertyKeys={propertyKeys}
          focusTarget={target}
        />
      </PopoverContent>
    </Popover>
  );
}
