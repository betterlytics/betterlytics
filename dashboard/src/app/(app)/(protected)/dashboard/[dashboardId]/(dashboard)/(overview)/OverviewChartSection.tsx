'use client';

import { useMemo } from 'react';
import InteractiveChart from '@/components/InteractiveChart';
import { formatDuration } from '@/utils/dateFormatters';
import { useTimeRangeContext } from '@/contexts/TimeRangeContextProvider';
import { useLocale, useTranslations } from 'next-intl';
import type { SupportedLanguages } from '@/constants/i18n';
import { type SummaryCardData } from '@/components/dashboard/SummaryCardsSection';
import InlineMetricsHeader from '@/components/dashboard/InlineMetricsHeader';
import { RevenueNotes } from '@/components/revenue/RevenueNotes';
import { formatMoney, formatNumber, formatPercentage } from '@/utils/formatters';
import { useChartAnnotations } from '@/hooks/useChartAnnotations';
import { useAnnotationsVisibility } from '@/hooks/use-annotations-visibility';
import { BARouterOutputs } from '@/trpc/client';

export type ActiveMetric =
  'visitors' | 'sessions' | 'pageviews' | 'bounceRate' | 'avgDuration' | 'pagesPerSession' | 'revenue';

interface MetricConfig {
  title: string;
  valueField: string;
  color: string;
  formatValue?: (value: number, locale?: SupportedLanguages) => string;
}

type SummaryAndChartData = BARouterOutputs['overview']['summaryAndChart'];
type RevenueSummary = BARouterOutputs['revenue']['summary'];

export default function OverviewChartSection({
  activeMetric,
  visitorsData,
  pageviewsData,
  sessionMetricsData,
  revenue,
  cards,
}: {
  activeMetric: ActiveMetric;
  visitorsData: SummaryAndChartData['visitorsAreaChart'];
  pageviewsData: SummaryAndChartData['pageviewsAreaChart'];
  sessionMetricsData: SummaryAndChartData['sessionMetrics'];
  /** Undefined while loading, and for everyone who can't see it. */
  revenue?: RevenueSummary;
  cards?: SummaryCardData[];
}) {
  const t = useTranslations('dashboard');

  const revenueCurrency = revenue?.currency;

  const metricConfigs: Record<ActiveMetric, MetricConfig> = useMemo(
    () => ({
      visitors: {
        title: t('metrics.uniqueVisitors'),
        valueField: 'unique_visitors',
        color: 'var(--chart-1)',
      },
      sessions: {
        title: t('metrics.sessions'),
        valueField: 'sessions',
        color: 'var(--chart-1)',
      },
      pagesPerSession: {
        title: t('metrics.pagesPerSession'),
        valueField: 'pages_per_session',
        color: 'var(--chart-1)',
      },
      pageviews: {
        title: t('metrics.totalPageviews'),
        valueField: 'views',
        color: 'var(--chart-1)',
      },
      bounceRate: {
        title: t('metrics.bounceRate'),
        valueField: 'bounce_rate',
        color: 'var(--chart-1)',
        formatValue: formatPercentage,
      },
      avgDuration: {
        title: t('metrics.avgVisitDuration'),
        valueField: 'avg_visit_duration',
        color: 'var(--chart-1)',
        formatValue: formatDuration,
      },
      revenue: {
        title: t('metrics.revenue'),
        valueField: 'revenue',
        color: 'var(--chart-1)',
        formatValue: (value, locale) => (revenueCurrency ? formatMoney(value, revenueCurrency, locale) : ''),
      },
    }),
    [t, revenueCurrency],
  );

  const { chartData, comparisonMap, incomplete, incompleteStart } = useMemo(() => {
    switch (activeMetric) {
      case 'visitors':
        return {
          chartData: visitorsData.data,
          comparisonMap: visitorsData.comparisonMap,
          incomplete: visitorsData.incomplete,
          incompleteStart: visitorsData.incompleteStart,
        };
      case 'sessions':
        return {
          chartData: sessionMetricsData.sessions.data,
          comparisonMap: sessionMetricsData.sessions.comparisonMap,
          incomplete: sessionMetricsData.sessions.incomplete,
          incompleteStart: sessionMetricsData.sessions.incompleteStart,
        };
      case 'pageviews':
        return {
          chartData: pageviewsData.data,
          comparisonMap: pageviewsData.comparisonMap,
          incomplete: pageviewsData.incomplete,
          incompleteStart: pageviewsData.incompleteStart,
        };
      case 'pagesPerSession':
        return {
          chartData: sessionMetricsData.pagesPerSession.data,
          comparisonMap: sessionMetricsData.pagesPerSession.comparisonMap,
          incomplete: sessionMetricsData.pagesPerSession.incomplete,
          incompleteStart: sessionMetricsData.pagesPerSession.incompleteStart,
        };
      case 'bounceRate':
        return {
          chartData: sessionMetricsData.bounceRate.data,
          comparisonMap: sessionMetricsData.bounceRate.comparisonMap,
          incomplete: sessionMetricsData.bounceRate.incomplete,
          incompleteStart: sessionMetricsData.bounceRate.incompleteStart,
        };
      case 'avgDuration':
        return {
          chartData: sessionMetricsData.avgVisitDuration.data,
          comparisonMap: sessionMetricsData.avgVisitDuration.comparisonMap,
          incomplete: sessionMetricsData.avgVisitDuration.incomplete,
          incompleteStart: sessionMetricsData.avgVisitDuration.incompleteStart,
        };
      case 'revenue':
        return {
          chartData: revenue?.areaChart.data ?? [],
          comparisonMap: revenue?.areaChart.comparisonMap,
          incomplete: revenue?.areaChart.incomplete,
          incompleteStart: revenue?.areaChart.incompleteStart,
        };
      default:
        return { chartData: [], comparisonMap: undefined, incomplete: undefined, incompleteStart: undefined };
    }
  }, [activeMetric, visitorsData, pageviewsData, sessionMetricsData, revenue]);

  const currentMetricConfig = useMemo(() => metricConfigs[activeMetric], [activeMetric, metricConfigs]);
  const { granularity } = useTimeRangeContext();

  const { annotations, createAnnotation, updateAnnotation, deleteAnnotation } = useChartAnnotations({
    chartId: 'overview',
  });
  const { isVisible: annotationsVisible, toggleVisible: toggleAnnotationsVisible } = useAnnotationsVisibility();

  return (
    <InteractiveChart
      data={chartData}
      incomplete={incomplete}
      incompleteStart={incompleteStart}
      color={currentMetricConfig.color}
      formatValue={currentMetricConfig.formatValue}
      granularity={granularity}
      comparisonMap={comparisonMap}
      headerContent={
        cards ? (
          <>
            <InlineMetricsHeader cards={cards} />
            {revenue &&
              (activeMetric === 'revenue' ? (
                <RevenueDetails revenue={revenue} />
              ) : (
                <RevenueWarning {...revenue} />
              ))}
          </>
        ) : undefined
      }
      tooltipTitle={currentMetricConfig.title}
      labelPaddingLeft={activeMetric === 'avgDuration' || activeMetric === 'revenue' ? 20 : undefined}
      annotations={annotations}
      onAddAnnotation={createAnnotation}
      onUpdateAnnotation={updateAnnotation}
      onDeleteAnnotation={deleteAnnotation}
      annotationsVisible={annotationsVisible}
      onToggleAnnotationsVisible={toggleAnnotationsVisible}
    />
  );
}

/** While another tile is open: why the number on the revenue tile is not the whole story. */
function RevenueWarning({ isTest, importState }: Pick<RevenueSummary, 'isTest' | 'importState'>) {
  const t = useTranslations('dashboard.metrics');
  if (!isTest && importState === 'up_to_date') return null;

  return (
    <div className='mt-4 px-2 2xl:px-3'>
      <p className='text-xs font-medium'>{t('revenue')}</p>
      <RevenueNotes notes={{ isTest, importState, isFiltered: false }} />
    </div>
  );
}

/** What the total is made of, between the tiles and the chart. */
function RevenueDetails({ revenue }: { revenue: RevenueSummary }) {
  const t = useTranslations('revenue.overview');
  const locale = useLocale();

  const details = [
    { label: t('payments'), value: formatNumber(revenue.payments, locale) },
    { label: t('newCustomers'), value: formatNumber(revenue.newCustomers, locale) },
    { label: t('refunds'), value: formatMoney(revenue.refunds, revenue.currency, locale) },
  ];

  return (
    <div className='mt-4 flex flex-col gap-3 px-2 2xl:px-3'>
      <dl className='divide-border grid grid-cols-3 divide-x sm:flex'>
        {details.map(({ label, value }) => (
          // At the bottom, so that the numbers stay on one line when a label takes two
          <div key={label} className='flex min-w-0 flex-col justify-end px-3 first:pl-0 last:pr-0 sm:px-6'>
            <dt className='text-muted-foreground text-xs'>{label}</dt>
            <dd className='text-foreground mt-0.5 truncate text-base font-semibold'>{value}</dd>
          </div>
        ))}
      </dl>
      <RevenueNotes notes={revenue}>
        {revenue.unconverted.length > 0 && (
          <p>
            {t('unconverted', {
              amounts: revenue.unconverted
                .map(({ currency, amount }) => formatMoney(amount, currency, locale))
                .join(', '),
            })}
          </p>
        )}
      </RevenueNotes>
    </div>
  );
}
