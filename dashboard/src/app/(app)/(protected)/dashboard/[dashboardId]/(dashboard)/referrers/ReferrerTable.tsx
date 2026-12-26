'use client';

import { useMemo, useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { formatMoney, formatNumber, formatPercentage, formatString } from '@/utils/formatters';
import { formatDuration } from '@/utils/dateFormatters';
import { ReferrerTableKey, ReferrerTableRow } from '@/entities/analytics/referrers.entities';
import { getReferrerColor } from '@/utils/referrerColors';
import { Globe, Link } from 'lucide-react';
import { DataTable } from '@/components/DataTable';
import { ToDataTable } from '@/presenters/toDataTable';
import { TableCompareCell } from '@/components/TableCompareCell';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useFilterClick } from '@/hooks/use-filter-click';
import { useReferrerCategoryLabel } from '@/hooks/use-referrer-category-label';
import { Skeleton } from '@/components/ui/skeleton';
import type { BARouterOutputs } from '@/trpc/client';
import { withRevenue, type ReferrerRow } from './referrerRevenue';

export const ReferrerTab = {
  All: 'all',
  Search: 'search',
  Social: 'social',
  AI: 'ai',
  Direct: 'direct',
  Email: 'email',
  Other: 'other',
} as const;

export type ReferrerTabKey = (typeof ReferrerTab)[keyof typeof ReferrerTab];
export type ReferrerTabValue = keyof typeof ReferrerTab;

const SourceTypeBadge = ({ type }: { type: string }) => {
  const color = getReferrerColor(type);
  const categoryLabel = useReferrerCategoryLabel();

  const bgColorStyle = {
    backgroundColor: `${color}33`,
    color: color,
    border: `1px solid ${color}80`,
  };

  return (
    <span className='rounded-full px-2 py-1 text-xs font-bold' style={bgColorStyle}>
      {categoryLabel(type)}
    </span>
  );
};

interface ReferrerTableProps {
  data?: ToDataTable<ReferrerTableKey, ReferrerTableRow>[];
  loading?: boolean;
  showsRevenue?: boolean;
  /** Undefined while loading. */
  revenue?: BARouterOutputs['revenue']['sources'];
}

export default function ReferrerTable({
  data = [],
  loading = false,
  showsRevenue = false,
  revenue,
}: ReferrerTableProps) {
  const [activeTab, setActiveTab] = useState<ReferrerTabKey>(ReferrerTab.All);
  const locale = useLocale();
  const t = useTranslations('components.referrers.table');
  const tFilters = useTranslations('components.filters');
  const categoryLabel = useReferrerCategoryLabel();
  const { makeFilterClick } = useFilterClick({ behavior: 'replace-same-column' });

  const totalVisits = data.reduce((sum, row) => sum + row.current.visits, 0);

  const revenueColumn = (
    dataKey: 'revenue' | 'new_customers' | 'revenue_per_visit',
    header: string,
    formatter: (value: number, currency: string) => string,
  ): ColumnDef<ReferrerRow> => ({
    id: dataKey,
    header,
    accessorFn: (row) => row.current[dataKey] ?? 0,
    cell: ({ row }) =>
      revenue ? (
        <TableCompareCell
          row={row.original}
          dataKey={dataKey}
          formatter={(value) => formatter(value, revenue.currency)}
          allowNullish
        />
      ) : (
        <Skeleton className='h-4 w-12' />
      ),
  });
  const money = (value: number, currency: string) => formatMoney(value, currency, locale);

  const rows = useMemo(() => withRevenue(data, revenue?.rows), [data, revenue]);

  const filteredData = rows.filter((row) => {
    if (activeTab === ReferrerTab.All) return true;
    return row.current.source_type.toLowerCase() === activeTab.toLowerCase();
  });

  const columns: ColumnDef<ReferrerRow>[] = [
    {
      accessorKey: 'source',
      header: t('columns.source'),
      minSize: 200,
      cell: ({ row }) => {
        const data = row.original.current;
        const label = data.source_url
          ? formatString(data.source_url)
          : data.source_type.toLowerCase() === 'direct'
            ? t('columns.direct')
            : t('columns.unknown');
        const handleClick = () => {
          if (data.source_url && data.source_url.trim() !== '') {
            makeFilterClick('referrer_url')(data.source_url);
            return;
          } else {
            makeFilterClick('referrer_source')(data.source_type);
          }
        };
        return (
          <div className='font-medium'>
            <Button
              variant='ghost'
              onClick={handleClick}
              className='cursor-pointer bg-transparent p-0 text-left text-sm font-medium select-text'
              title={typeof label === 'string' ? tFilters('filterBy', { label }) : undefined}
            >
              <span className='flex items-center gap-2'>
                {data.source_type.toLowerCase() === 'direct' ? (
                  <Globe className='h-4 w-4 text-gray-500' />
                ) : (
                  <Link className='h-4 w-4 text-gray-500' />
                )}
                <span className='max-w-[50ch] truncate'>{label}</span>
              </span>
            </Button>
          </div>
        );
      },
    },
    {
      accessorKey: 'source_type',
      header: t('columns.type'),
      cell: ({ row }) => <SourceTypeBadge type={row.original.current.source_type} />,
    },
    {
      accessorKey: 'visits',
      header: t('columns.visits'),
      cell: ({ row }) => <TableCompareCell row={row.original} dataKey='visits' formatter={formatNumber} />,
      accessorFn: (row) => row.current.visits,
    },
    {
      id: 'percentage',
      header: t('columns.percentage'),
      accessorFn: (row) => {
        if (totalVisits === 0) {
          return 0;
        }
        return (row.current.visits / totalVisits) * 100;
      },
      cell: ({ getValue }) => formatPercentage(getValue<number>(), locale),
      enableSorting: true,
    },
    ...(showsRevenue
      ? [
          revenueColumn('revenue', t('columns.revenue'), money),
          revenueColumn('new_customers', t('columns.newCustomers'), (value) => formatNumber(value, locale)),
          revenueColumn('revenue_per_visit', t('columns.revenuePerVisit'), money),
        ]
      : []),
    {
      accessorKey: 'bounce_rate',
      header: t('columns.bounceRate'),
      cell: ({ row }) => (
        <TableCompareCell row={row.original} dataKey='bounce_rate' formatter={formatPercentage} />
      ),
      accessorFn: (row) => row.current.bounce_rate,
    },
    {
      accessorKey: 'avg_visit_duration',
      header: t('columns.avgVisitDuration'),
      cell: ({ row }) => (
        <TableCompareCell row={row.original} dataKey='avg_visit_duration' formatter={formatDuration} />
      ),
      accessorFn: (row) => row.current.avg_visit_duration,
    },
  ];

  return (
    <div>
      <div className='border-border mb-4 border-b'>
        <div className='flex space-x-4 overflow-x-auto'>
          {(Object.values(ReferrerTab) as ReferrerTabKey[]).map((value) => (
            <button
              key={value}
              className={`cursor-pointer border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap ${
                activeTab === value
                  ? 'border-primary text-muted-foreground'
                  : 'text-muted-foreground hover:border-primary border-transparent'
              }`}
              onClick={() => setActiveTab(value)}
            >
              {value === ReferrerTab.All ? t('tabs.all') : categoryLabel(value)}
            </button>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredData}
        defaultSorting={[{ id: 'visits', desc: true }]}
        className='rounded-md'
        loading={loading}
      />
    </div>
  );
}
