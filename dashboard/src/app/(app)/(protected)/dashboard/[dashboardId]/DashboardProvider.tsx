'use client';

import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { TimeRangeContextProvider } from '@/contexts/TimeRangeContextProvider';
import { QueryFiltersContextProvider } from '@/contexts/QueryFiltersContextProvider';
import { SettingsProvider } from '@/contexts/SettingsProvider';
import { useDashboardId } from '@/hooks/use-dashboard-id';
import { useQuery } from '@tanstack/react-query';
import { useSyncURLFilters } from '@/hooks/use-sync-url-filters';
import { useDismissFilterToastOnUnmount } from '@/components/filters/filtersUpdatedToast';
import { UserJourneyFilterProvider } from '@/contexts/UserJourneyFilterContextProvider';
import { getDashboardSettingsAction } from '@/app/actions/dashboard/dashboardSettings.action';
import { type DashboardSettings } from '@/entities/dashboard/dashboardSettings.entities';
import { useSavedFilters } from '@/hooks/use-saved-filters';
import { CapabilitiesProvider } from '@/contexts/CapabilitiesProvider';
import { BAFilterSearchParams, DEFAULT_INTERVAL } from '@/utils/filterSearchParams';
import { useResolvedTimezone } from '@/hooks/use-resolved-timezone';
import { useDashboardAuth } from '@/contexts/DashboardAuthProvider';
import { useOptionalUserSettings } from '@/contexts/UserSettingsProvider';
import type { TimeRangePresetValue } from '@/utils/timeRanges';

type DashboardProviderProps = {
  children: React.ReactNode;
  initialSettings: DashboardSettings;
};

export function DashboardProvider({ children, initialSettings }: DashboardProviderProps) {
  const dashboardId = useDashboardId();
  const searchParams = useSearchParams();
  useDismissFilterToastOnUnmount();
  const { timeZone } = useResolvedTimezone();
  const { isDemo } = useDashboardAuth();
  const userSettings = useOptionalUserSettings();
  // Share links always open on the global default; a changed preference applies to the next dashboard opened
  const [defaultInterval] = useState<TimeRangePresetValue>(() =>
    isDemo ? DEFAULT_INTERVAL : (userSettings?.defaultDateRange ?? DEFAULT_INTERVAL),
  );
  const initialFilters = useMemo(
    () => BAFilterSearchParams.parseFromSearchParams(searchParams, timeZone, defaultInterval),
    [],
  );

  const { data: settings } = useQuery({
    queryKey: ['dashboard-settings', dashboardId],
    queryFn: () => getDashboardSettingsAction(dashboardId),
    initialData: initialSettings,
  });

  return (
    <CapabilitiesProvider dashboardId={dashboardId}>
      <SettingsProvider initialSettings={settings} dashboardId={dashboardId}>
        <TimeRangeContextProvider initialFilters={initialFilters}>
          <QueryFiltersContextProvider initialQueryFilters={initialFilters.queryFilters}>
            <UserJourneyFilterProvider
              initialNumberOfSteps={initialFilters.userJourney.numberOfSteps}
              initialNumberOfJourneys={initialFilters.userJourney.numberOfJourneys}
            >
              <SyncURLFilters defaultInterval={defaultInterval} />

              <PrefetchSavedFilters />
              {children}
            </UserJourneyFilterProvider>
          </QueryFiltersContextProvider>
        </TimeRangeContextProvider>
      </SettingsProvider>
    </CapabilitiesProvider>
  );
}

function SyncURLFilters({ defaultInterval }: { defaultInterval: TimeRangePresetValue }) {
  useSyncURLFilters(defaultInterval);
  return undefined;
}

function PrefetchSavedFilters() {
  useSavedFilters();
  return undefined;
}
