'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { useBARouter } from '@/hooks/use-ba-router';
import { useOptionalDashboardNavigation } from '@/contexts/DashboardNavigationContext';
import { preserveSearchParams } from '@/utils/searchParams';

/**
 * Hook for navigation that preserves current search parameters (filters)
 */
export function useNavigateWithFilters() {
  const router = useBARouter();
  const searchParams = useSearchParams();
  const navigation = useOptionalDashboardNavigation();

  const resolveHref = useCallback(
    (href: string) => (navigation ? navigation.resolveHref(href) : href),
    [navigation],
  );

  // Use this for link and/or external navigation
  const getHrefWithFilters = useCallback(
    (href: string): string => preserveSearchParams(resolveHref(href), searchParams?.toString() ?? ''),
    [resolveHref, searchParams],
  );

  // Use this for actions triggered by button clicks or other client-side events
  const navigate = useCallback(
    (href: string, options?: { replace?: boolean }) => {
      const finalUrl = getHrefWithFilters(href);

      if (options?.replace) {
        router.replace(finalUrl);
      } else {
        router.push(finalUrl);
      }
    },
    [getHrefWithFilters, router],
  );

  return {
    navigate,
    getHrefWithFilters,
  };
}
