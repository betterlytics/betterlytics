'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import UserJourneyChart from './UserJourneyChart';
import { UserJourneyStepBand } from '@/app/(app)/(protected)/dashboard/[dashboardId]/(dashboard)/user-journey/UserJourneyStepBand';
import { useTranslations } from 'next-intl';
import { useBAQueryParams } from '@/trpc/hooks';
import { trpc } from '@/trpc/client';
import { QuerySection } from '@/components/QuerySection';
import { Spinner } from '@/components/ui/spinner';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { useUserJourneyFilter } from '@/contexts/UserJourneyFilterContextProvider';
import { useAllowedStepFilters } from '@/hooks/use-is-filter-column-allowed';
import { getStepBandGeometry } from '@/app/(app)/(protected)/dashboard/[dashboardId]/(dashboard)/user-journey/bandGeometry';

export default function UserJourneySection() {
  const t = useTranslations('dashboard.emptyStates');
  const { input, options } = useBAQueryParams();
  const { stepFilters, numberOfSteps } = useUserJourneyFilter();
  const allowedStepFilters = useAllowedStepFilters(stepFilters, numberOfSteps);
  const journeyInput = useMemo(
    () => ({
      dashboardId: input.dashboardId,
      query: { ...input.query, userJourney: { ...input.query.userJourney, stepFilters: allowedStepFilters } },
    }),
    [input.dashboardId, input.query, allowedStepFilters],
  );
  const query = trpc.userJourney.journey.useQuery(journeyInput, options);
  const hasStepFilters = Object.keys(stepFilters).length > 0;

  // The band and grid follow the result on screen, so they hold still while a refetch still shows the previous one
  const [shown, setShown] = useState({ numberOfSteps, hasStepFilters });
  if (
    !query.isPlaceholderData &&
    (shown.numberOfSteps !== numberOfSteps || shown.hasStepFilters !== hasStepFilters)
  ) {
    setShown({ numberOfSteps, hasStepFilters });
  }
  const { left, width } = useMemo(() => getStepBandGeometry(shown.numberOfSteps), [shown.numberOfSteps]);

  return (
    <QuerySection
      query={query}
      fallback={
        <div className='flex h-[60svh] items-center justify-center overflow-hidden'>
          <Spinner size='xl' />
        </div>
      }
    >
      {(journeyData) => {
        const isEmpty = journeyData?.nodes.length === 0;

        const emptyState = (
          <Card className={shown.hasStepFilters ? 'my-4' : 'mt-6'}>
            <CardContent className='p-8'>
              <div className='flex h-[300px] items-center justify-center text-center'>
                <div>
                  <p className='text-muted-foreground mb-1'>{t('noUserJourneyData')}</p>
                  <p className='text-muted-foreground/70 text-xs'>{t('adjustTimeRange')}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        );

        if (isEmpty && !shown.hasStepFilters) {
          return emptyState;
        }

        return (
          <ScrollArea className='-mr-1 max-h-[70svh]'>
            <div className='min-w-[1000px] pr-1'>
              <UserJourneyStepBand numberOfSteps={shown.numberOfSteps} />
              {isEmpty ? (
                <div style={{ marginLeft: `${left}%`, width: `${width}%` }}>{emptyState}</div>
              ) : (
                <UserJourneyChart data={journeyData} numberOfSteps={shown.numberOfSteps} />
              )}
            </div>
            <ScrollBar orientation='horizontal' />
          </ScrollArea>
        );
      }}
    </QuerySection>
  );
}
