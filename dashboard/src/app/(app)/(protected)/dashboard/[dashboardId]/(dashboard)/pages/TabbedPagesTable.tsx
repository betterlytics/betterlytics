'use client';

import { ColumnDef } from '@tanstack/react-table';
import { useMemo, useCallback } from 'react';
import { useFilterClick } from '@/hooks/use-filter-click';
import { Button } from '@/components/ui/button';
import { formatNumber, formatPercentage, formatString } from '@/utils/formatters';
import TabbedTable from '@/components/TabbedTable';
import type { AppRouter } from '@/trpc/routers/_app';
import type { inferRouterOutputs } from '@trpc/server';
import { TableCompareCell } from '@/components/TableCompareCell';
import { TableTrendIndicator } from '@/components/TableTrendIndicator';
import { formatDuration } from '@/utils/dateFormatters';
import { useLocale, useTranslations } from 'next-intl';

type RouterOutputs = inferRouterOutputs<AppRouter>;
type PageAnalyticsData = RouterOutputs['pages']['pageAnalytics'];

interface TabbedPagesTableProps {
  allPagesData: PageAnalyticsData;
  entryPagesData: PageAnalyticsData;
  exitPagesData: PageAnalyticsData;
  allPagesLoading?: boolean;
  entryPagesLoading?: boolean;
  exitPagesLoading?: boolean;
  loading?: boolean;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const formatPath = (path: string): string => {
  return path || '/';
};

export default function TabbedPagesTable({
  allPagesData,
  entryPagesData,
  exitPagesData,
  allPagesLoading,
  entryPagesLoading,
  exitPagesLoading,
  loading,
  activeTab,
  onTabChange,
}: TabbedPagesTableProps) {
  const { makeFilterClick } = useFilterClick({ behavior: 'replace-same-column' });
  const locale = useLocale();
  const t = useTranslations('components.pages.table');

  const getBaseColumns = useCallback(
    ({
      pageviewsLabel,
      avgTimeLabel,
      showEngagementRate,
      showScrollDepth,
    }: {
      pageviewsLabel: string;
      avgTimeLabel: string;
      showEngagementRate: boolean;
      showScrollDepth: boolean;
    }): ColumnDef<PageAnalyticsData[number]>[] => {
      const columns: ColumnDef<PageAnalyticsData[number]>[] = [
        {
          accessorKey: 'path',
          header: t('path'),
          minSize: 200,
          cell: ({ row }) => {
            const path = formatPath(row.original.path);
            return (
              <Button
                variant='ghost'
                onClick={() => makeFilterClick('url')(path)}
                className='cursor-pointer bg-transparent p-0 text-left text-sm font-medium transition-colors select-text'
                title={t('filterByPath', { path })}
              >
                {/* formatString counts characters, so full-width paths also stop at the width of 50 Latin ones */}
                <span className='max-w-[50ch] truncate'>{formatString(path)}</span>
              </Button>
            );
          },
        },
        {
          accessorKey: 'visitors',
          header: t('sessions'),
          cell: ({ row }) => <TableCompareCell row={row.original} dataKey='visitors' formatter={formatNumber} />,
          accessorFn: (row) => row.current.visitors,
        },
        {
          accessorKey: 'pageviews',
          header: pageviewsLabel,
          cell: ({ row }) => <TableCompareCell row={row.original} dataKey='pageviews' formatter={formatNumber} />,
          accessorFn: (row) => row.current.pageviews,
        },
      ];

      if (showEngagementRate) {
        columns.push({
          accessorKey: 'engagementRate',
          header: t('engagementRate'),
          cell: ({ row }) => (
            <TableCompareCell
              row={row.original}
              dataKey='engagementRate'
              formatter={formatPercentage}
              allowNullish
            />
          ),
          accessorFn: (row) => row.current.engagementRate,
        });
      }

      columns.push({
        accessorKey: 'avgTime',
        header: avgTimeLabel,
        cell: ({ row }) => (
          <TableCompareCell row={row.original} dataKey='avgTime' formatter={formatDuration} allowNullish />
        ),
        accessorFn: (row) => row.current.avgTime,
      });

      if (showScrollDepth) {
        columns.push({
          accessorKey: 'avgScrollDepth',
          header: t('avgScrollDepth'),
          cell: ({ row }) => (
            <TableCompareCell
              row={row.original}
              dataKey='avgScrollDepth'
              formatter={formatPercentage}
              allowNullish
            />
          ),
          accessorFn: (row) => row.current.avgScrollDepth,
        });
      }

      return columns;
    },
    [makeFilterClick, t],
  );

  const getTabSpecificColumns = useCallback((): Record<string, ColumnDef<PageAnalyticsData[number]>> => {
    return {
      entryRate: {
        accessorKey: 'entryRate',
        header: t('entryRate'),
        cell: ({ row }) => (
          <div className='flex flex-col'>
            <div>{formatPercentage(row.original.current.entryRate ?? 0, locale)}</div>
            <TableTrendIndicator
              current={row.original.current.entryRate ?? 0}
              compare={row.original.compare?.entryRate}
              percentage={row.original.change?.entryRate}
              formatter={formatPercentage}
            />
          </div>
        ),
        accessorFn: (row) => row.current.entryRate,
      },
      exitRate: {
        accessorKey: 'exitRate',
        header: t('exitRate'),
        cell: ({ row }) => (
          <div className='flex flex-col'>
            <div>{formatPercentage(row.original.current.exitRate ?? 0, locale)}</div>
            <TableTrendIndicator
              current={row.original.current.exitRate ?? 0}
              compare={row.original.compare?.exitRate}
              percentage={row.original.change?.exitRate}
              formatter={formatPercentage}
            />
          </div>
        ),
        accessorFn: (row) => row.current.exitRate,
      },
    };
  }, [t, locale]);

  const allPagesColumns = useMemo(
    () =>
      getBaseColumns({
        pageviewsLabel: t('pageviews'),
        avgTimeLabel: t('avgTime'),
        showEngagementRate: true,
        showScrollDepth: true,
      }),
    [getBaseColumns, t],
  );

  const entryPagesColumns = useMemo(() => {
    const base = getBaseColumns({
      pageviewsLabel: t('sessionPageviews'),
      avgTimeLabel: t('avgSessionTime'),
      showEngagementRate: true,
      showScrollDepth: false,
    });
    const specific = getTabSpecificColumns();
    return [...base, specific.entryRate];
  }, [getBaseColumns, getTabSpecificColumns, t]);

  const exitPagesColumns = useMemo(() => {
    const base = getBaseColumns({
      pageviewsLabel: t('sessionPageviews'),
      avgTimeLabel: t('avgSessionTime'),
      showEngagementRate: false,
      showScrollDepth: false,
    });
    const specific = getTabSpecificColumns();
    return [...base, specific.exitRate];
  }, [getBaseColumns, getTabSpecificColumns, t]);

  const tableTabs = useMemo(
    () => [
      {
        key: 'all',
        label: t('allPages'),
        data: allPagesData,
        columns: allPagesColumns,
        defaultSorting: [{ id: 'pageviews', desc: true }],
        loading: allPagesLoading,
      },
      {
        key: 'entry',
        label: t('entryPages'),
        data: entryPagesData,
        columns: entryPagesColumns,
        defaultSorting: [{ id: 'pageviews', desc: true }],
        loading: entryPagesLoading,
      },
      {
        key: 'exit',
        label: t('exitPages'),
        data: exitPagesData,
        columns: exitPagesColumns,
        defaultSorting: [{ id: 'pageviews', desc: true }],
        loading: exitPagesLoading,
      },
    ],
    [
      allPagesData,
      entryPagesData,
      exitPagesData,
      allPagesColumns,
      entryPagesColumns,
      exitPagesColumns,
      allPagesLoading,
      entryPagesLoading,
      exitPagesLoading,
      t,
    ],
  );

  return (
    <TabbedTable
      title={t('title')}
      loading={loading}
      tabs={tableTabs}
      defaultTab='all'
      tabValue={activeTab}
      onTabValueChange={onTabChange}
      searchColumn='path'
      searchFieldLabel={t('path')}
    />
  );
}
