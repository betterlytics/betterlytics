'use client';

import { trpc } from '@/trpc/client';
import { QueryFilter } from '@/entities/analytics/filter.entities';
import { useDashboardId } from '@/hooks/use-dashboard-id';
import { useDebounce } from '@/hooks/useDebounce';
import { useAnalyticsQuery } from '@/hooks/use-analytics-query';
import { subDays } from 'date-fns';
import { useLocale } from 'next-intl';
import { getCountrySearchTerms } from '@/utils/countryCodes';
import { useCallback, useEffect, useMemo, useState } from 'react';

const SEARCH_LIMIT = 5000;
const EXTENDED_RANGE_DAYS = 30;
const EMPTY_OPTIONS: string[] = [];

type SearchMetadataResult = {
  shouldUseServerSearch: boolean;
};

type UseQueryFilterSearchOptions = {
  useExtendedRange?: boolean;
  disabled?: boolean;
};

export function useQueryFilterSearch(filter: QueryFilter, options?: UseQueryFilterSearchOptions) {
  const disabled = options?.disabled ?? false;
  const baseQuery = useAnalyticsQuery();

  // When useExtendedRange is true, it uses a range of minimum 30 days
  const query = useMemo(() => {
    if (!options?.useExtendedRange) {
      return baseQuery;
    }

    const extendedStartDate = subDays(baseQuery.endDate, EXTENDED_RANGE_DAYS);

    const effectiveStartDate =
      baseQuery.startDate && baseQuery.startDate < extendedStartDate ? baseQuery.startDate : extendedStartDate;

    return { ...baseQuery, startDate: effectiveStartDate };
  }, [options?.useExtendedRange, baseQuery]);

  const dashboardId = useDashboardId();
  const locale = useLocale();

  // Country values are searched by name, which the server can't match, and never come close to the limit
  const alwaysSearchClient = filter.column === 'country_code';

  const [isDirty, setIsDirty] = useState(false);
  const [search, _setSearch] = useState('');

  const setSearch = useCallback((next: string) => {
    _setSearch(next);
    setIsDirty(true);
  }, []);

  const debouncedSearch = useDebounce(search, 350);

  const [serverOptions, setServerOptions] = useState<string[]>([]);
  const [searchMetadataResult, setSearchMetadataResult] = useState<SearchMetadataResult | null>(null);

  const shouldSearchServer = useMemo(() => {
    return searchMetadataResult === null || searchMetadataResult.shouldUseServerSearch;
  }, [searchMetadataResult]);

  const { data: fetchedOptions = EMPTY_OPTIONS, isLoading } = trpc.filters.getFilterOptions.useQuery(
    {
      dashboardId,
      query,
      column: filter.column,
      search: isDirty && !alwaysSearchClient ? debouncedSearch || undefined : undefined,
      limit: SEARCH_LIMIT,
      // The extended range only widens which values are found; they still rank by the selected period
      rankFrom: query.startDate < baseQuery.startDate ? baseQuery.startDate : undefined,
    },
    {
      staleTime: 5 * 60 * 1000,
      gcTime: 5 * 60 * 1000,
      enabled: shouldSearchServer && !disabled,
    },
  );

  useEffect(() => {
    setSearchMetadataResult(null);
    setServerOptions([]);
  }, [filter.column]);

  useEffect(() => {
    if (disabled) return;
    if (shouldSearchServer && isLoading === false) {
      setServerOptions(fetchedOptions);
    }
  }, [fetchedOptions, shouldSearchServer, isLoading, disabled]);

  useEffect(() => {
    if (disabled) return;
    if (searchMetadataResult === null && isLoading === false) {
      setSearchMetadataResult({ shouldUseServerSearch: fetchedOptions.length > SEARCH_LIMIT });
    }
  }, [fetchedOptions.length, searchMetadataResult, isLoading, disabled]);

  const filteredOptions = useMemo(() => {
    if (shouldSearchServer && !alwaysSearchClient) {
      return serverOptions;
    } else {
      if (search.length === 0) {
        return serverOptions;
      }
      const needle = search.toLowerCase();
      if (alwaysSearchClient) {
        return serverOptions.filter((option) =>
          getCountrySearchTerms(option, locale).some((term) => term.includes(needle)),
        );
      }
      return serverOptions.filter((option) => option.toLowerCase().includes(needle));
    }
  }, [shouldSearchServer, alwaysSearchClient, serverOptions, search, locale]);

  // A full page means the server stopped at the limit, so more values exist than were returned
  const isTruncated = filteredOptions.length >= SEARCH_LIMIT;

  // Covers the render between the fetch resolving and the effect copying it into serverOptions
  const isLoadingOptions =
    !disabled &&
    shouldSearchServer &&
    serverOptions.length === 0 &&
    (isLoading || serverOptions !== fetchedOptions);

  return {
    search,
    setSearch,
    isDirty,
    options: filteredOptions,
    isTruncated,
    isLoading: isLoadingOptions,
  };
}
