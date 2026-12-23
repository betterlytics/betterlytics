'use client';

import { useMemo } from 'react';
import type { BAAnalyticsQuery } from '@/entities/analytics/analyticsQuery.entities';
import { useTimeRangeContext } from '@/contexts/TimeRangeContextProvider';
import { useQueryFiltersContext } from '@/contexts/QueryFiltersContextProvider';
import { useUserJourneyFilter } from '@/contexts/UserJourneyFilterContextProvider';
import { useAllowedQueryFilters } from '@/hooks/use-is-filter-column-allowed';

export function useAnalyticsQuery(): BAAnalyticsQuery {
  const {
    resolvedMainRange,
    resolvedCompareRange,
    resolvedGranularity,
    interval,
    offset,
    compareMode,
    compareAlignWeekdays,
    timeZone,
  } = useTimeRangeContext();
  const { queryFilters } = useQueryFiltersContext();
  const { numberOfSteps, numberOfJourneys } = useUserJourneyFilter();
  const allowedQueryFilters = useAllowedQueryFilters(queryFilters);

  return useMemo(
    () => ({
      startDate: resolvedMainRange.start,
      endDate: resolvedMainRange.end,
      compareStartDate: resolvedCompareRange?.start,
      compareEndDate: resolvedCompareRange?.end,
      granularity: resolvedGranularity,
      interval,
      offset,
      compare: compareMode,
      compareAlignWeekdays,
      timezone: timeZone,
      queryFilters: allowedQueryFilters,
      // Step filters join only the journey chart's own input, so they stay out of every other query key
      userJourney: { numberOfSteps, numberOfJourneys, stepFilters: {} },
    }),
    [
      resolvedMainRange,
      resolvedCompareRange,
      resolvedGranularity,
      interval,
      offset,
      compareMode,
      compareAlignWeekdays,
      timeZone,
      allowedQueryFilters,
      numberOfSteps,
      numberOfJourneys,
    ],
  );
}
