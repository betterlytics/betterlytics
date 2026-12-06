'use client';

import { useMemo } from 'react';
import InteractiveChart from '@/components/InteractiveChart';
import { formatDuration } from '@/utils/dateFormatters';
import { useTimeRangeContext } from '@/contexts/TimeRangeContextProvider';
import { useTranslations } from 'next-intl';
import type { SupportedLanguages } from '@/constants/i18n';
import { type SummaryCardData } from '@/components/dashboard/SummaryCardsSection';
import InlineMetricsHeader from '@/components/dashboard/InlineMetricsHeader';
import { formatPercentage } from '@/utils/formatters';
import { useChartAnnotations } from '@/hooks/useChartAnnotations';
import { useAnnotationsVisibility } from '@/hooks/use-annotations-visibility';
import { BARouterOutputs } from '@/trpc/client';

type ActiveMetric = 'visitors' | 'sessions' | 'pageviews' | 'engagementRate' | 'avgDuration' | 'pagesPerSession';

interface MetricConfig {
  title: string;
  valueField: string;
  color: string;
  formatValue?: (value: number, locale?: SupportedLanguages) => string;
}

type SummaryAndChartData = BARouterOutputs['overview']['summaryAndChart'];

export default function OverviewChartSection({
  activeMetric,
  visitorsData,
  pageviewsData,
  sessionMetricsData,
  cards,
}: {
  activeMetric: ActiveMetric;
  visitorsData: SummaryAndChartData['visitorsAreaChart'];
  pageviewsData: SummaryAndChartData['pageviewsAreaChart'];
  sessionMetricsData: SummaryAndChartData['sessionMetrics'];
  cards?: SummaryCardData[];
}) {
  const t = useTranslations('dashboard');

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
      engagementRate: {
        title: t('metrics.engagementRate'),
        valueField: 'engagement_rate',
        color: 'var(--chart-1)',
        formatValue: formatPercentage,
      },
      avgDuration: {
        title: t('metrics.avgVisitDuration'),
        valueField: 'avg_visit_duration',
        color: 'var(--chart-1)',
        formatValue: formatDuration,
      },
    }),
    [t],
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
      case 'engagementRate':
        return {
          chartData: sessionMetricsData.engagementRate.data,
          comparisonMap: sessionMetricsData.engagementRate.comparisonMap,
          incomplete: sessionMetricsData.engagementRate.incomplete,
          incompleteStart: sessionMetricsData.engagementRate.incompleteStart,
        };
      case 'avgDuration':
        return {
          chartData: sessionMetricsData.avgVisitDuration.data,
          comparisonMap: sessionMetricsData.avgVisitDuration.comparisonMap,
          incomplete: sessionMetricsData.avgVisitDuration.incomplete,
          incompleteStart: sessionMetricsData.avgVisitDuration.incompleteStart,
        };
      default:
        return { chartData: [], comparisonMap: undefined, incomplete: undefined, incompleteStart: undefined };
    }
  }, [activeMetric, visitorsData, pageviewsData, sessionMetricsData]);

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
      headerContent={cards ? <InlineMetricsHeader cards={cards} /> : undefined}
      tooltipTitle={currentMetricConfig.title}
      labelPaddingLeft={activeMetric === 'avgDuration' ? 20 : undefined}
      annotations={annotations}
      onAddAnnotation={createAnnotation}
      onUpdateAnnotation={updateAnnotation}
      onDeleteAnnotation={deleteAnnotation}
      annotationsVisible={annotationsVisible}
      onToggleAnnotationsVisible={toggleAnnotationsVisible}
    />
  );
}
