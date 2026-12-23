'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { trpc } from '@/trpc/client';
import {
  FilterOptionsSourceProvider,
  type FilterOptionsSource,
} from '@/components/filters/FilterOptionsSourceProvider';
import { useUserJourneyFilter } from '@/contexts/UserJourneyFilterContextProvider';
import { useAllowedStepFilters, usePropertySourceStatus } from '@/hooks/use-is-filter-column-allowed';
import { useDashboardId } from '@/hooks/use-dashboard-id';
import { useBAQueryParams } from '@/trpc/hooks';
import { useQueryState } from '@/hooks/use-query-state';
import { isUsableFilter, toScopeFilter, type QueryFilter, type ScopeFilter } from '@/entities/analytics/filter.entities';
import { classifyStepFilter } from '@/entities/analytics/stepFilters.entities';
import { type BAAnalyticsQuery } from '@/entities/analytics/analyticsQuery.entities';

const EMPTY_OPTIONS: string[] = [];

type StepScope = { slot: number; queryFilters: QueryFilter[] };

const StepScopeContext = createContext<StepScope | undefined>(undefined);

const useStepScope = (): StepScope => {
  const scope = useContext(StepScopeContext);
  if (scope === undefined) {
    throw new Error('useStepScope must be used within UserJourneyStepFilterOptionsProvider');
  }
  return scope;
};

// A query built inside the step's column provider carries the wrong main filters, so the page's replace them
const usePageScopedQuery = (query: BAAnalyticsQuery): BAAnalyticsQuery => {
  const { queryFilters } = useStepScope();
  return useMemo(() => ({ ...query, queryFilters }), [query, queryFilters]);
};

const scopes = (filter: QueryFilter, slot: number, lastSlot: number): boolean =>
  isUsableFilter(filter) &&
  filter.values.length > 0 &&
  classifyStepFilter(filter.column, slot, lastSlot) !== 'infeasible';

const useWireStepFilters = (slot: number): Record<string, ScopeFilter[]> => {
  const { stepFilters, numberOfSteps } = useUserJourneyFilter();
  const allowedStepFilters = useAllowedStepFilters(stepFilters, numberOfSteps);
  const lastSlot = numberOfSteps - 1;
  return useMemo(() => {
    const entries: Array<[string, ScopeFilter[]]> = [];
    for (const [stepSlot, slotFilters] of Object.entries(allowedStepFilters)) {
      if (Number(stepSlot) >= slot) continue;
      const scoping = slotFilters
        .filter((committed) => scopes(committed, Number(stepSlot), lastSlot))
        .map(toScopeFilter);
      if (scoping.length > 0) entries.push([stepSlot, scoping]);
    }
    return Object.fromEntries(entries);
  }, [allowedStepFilters, slot, lastSlot]);
};

const useJourneyFilterOptionsQuery: FilterOptionsSource['useFilterOptionsQuery'] = ({
  query,
  column,
  search,
  limit,
  enabled,
}) => {
  const { slot } = useStepScope();
  const dashboardId = useDashboardId();
  const t = useTranslations('components.userJourney');
  const wireStepFilters = useWireStepFilters(slot);
  const pageScopedQuery = usePageScopedQuery(query);

  const hasScopingFilters = Object.keys(wireStepFilters).length > 0;

  const { data = EMPTY_OPTIONS, isLoading } = trpc.userJourney.stepFilterOptions.useQuery(
    { dashboardId, query: pageScopedQuery, column, search, limit, slot, stepFilters: wireStepFilters },
    { staleTime: 5 * 60 * 1000, gcTime: 5 * 60 * 1000, enabled },
  );

  const scopeKey = useMemo(() => `${slot}:${JSON.stringify(wireStepFilters)}`, [slot, wireStepFilters]);

  const emptyIndicator = (
    <div className='text-muted-foreground flex items-center gap-2 p-2 text-sm'>
      <span>{hasScopingFilters ? t('stepFilterNoMatchingJourneys') : t('stepFilterNoJourneysReach')}</span>
    </div>
  );

  return { options: data, isLoading, emptyIndicator, scopeKey };
};

const useJourneyPropertyKeysQuery: FilterOptionsSource['usePropertyKeysQuery'] = ({ enabled }) => {
  const { slot } = useStepScope();
  const { input, options } = useBAQueryParams();
  const getSourceStatus = usePropertySourceStatus();
  const cepEnabled = !getSourceStatus('cep').disabled;
  const wireStepFilters = useWireStepFilters(slot);
  const pageScopedQuery = usePageScopedQuery(input.query);

  const cepQuery = trpc.userJourney.stepPropertyKeys.useQuery(
    { dashboardId: input.dashboardId, query: pageScopedQuery, slot, stepFilters: wireStepFilters },
    { ...options, enabled: cepEnabled && enabled },
  );
  const cep = useQueryState(cepQuery, cepEnabled && enabled);

  return useMemo(
    () => ({
      gp: undefined,
      cep: !cepEnabled || !enabled || cep.loading ? undefined : (cep.data ?? []),
    }),
    [cepEnabled, enabled, cep.loading, cep.data],
  );
};

const JOURNEY_FILTER_OPTIONS_SOURCE: FilterOptionsSource = {
  useFilterOptionsQuery: useJourneyFilterOptionsQuery,
  usePropertyKeysQuery: useJourneyPropertyKeysQuery,
};

type UserJourneyStepFilterOptionsProviderProps = {
  slot: number;
  queryFilters: QueryFilter[];
  children: ReactNode;
};

/* Serves step suggestions from the journey endpoints; `queryFilters` are the main filters the page allows. */
export function UserJourneyStepFilterOptionsProvider({
  slot,
  queryFilters,
  children,
}: UserJourneyStepFilterOptionsProviderProps) {
  const scope = useMemo(() => ({ slot, queryFilters }), [slot, queryFilters]);
  return (
    <StepScopeContext.Provider value={scope}>
      <FilterOptionsSourceProvider source={JOURNEY_FILTER_OPTIONS_SOURCE}>{children}</FilterOptionsSourceProvider>
    </StepScopeContext.Provider>
  );
}
