'use client';

import { keepPreviousData } from '@tanstack/react-query';
import { useDashboardAuth } from '@/contexts/DashboardAuthProvider';
import { useDashboardId } from '@/hooks/use-dashboard-id';
import { useAnalyticsQuery } from '@/hooks/use-analytics-query';
import { useTimeRangeQueryOptions } from '@/hooks/useTimeRangeQueryOptions';

function useDashboardInput() {
  const dashboardId = useDashboardId();
  const query = useAnalyticsQuery();
  return { dashboardId, query };
}

function useDashboardQueryOptions() {
  const timeRangeOptions = useTimeRangeQueryOptions();
  return {
    ...timeRangeOptions,
    placeholderData: keepPreviousData,
  };
}

export function useBAQueryParams() {
  const input = useDashboardInput();
  const options = useDashboardQueryOptions();
  return { input, options };
}

/**
 * For queries about revenue, which only run for those who can see it. They don't keep the previous answer while they
 * load, because the money of one period would then stand next to the visits of another.
 */
export function useRevenueQueryOptions() {
  const { showsRevenue } = useDashboardAuth();
  return { ...useTimeRangeQueryOptions(), enabled: showsRevenue };
}
