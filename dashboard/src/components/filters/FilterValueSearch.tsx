import React, { Dispatch, useMemo } from 'react';
import { MultiSelect, type Option } from '@/components/MultiSelect';
import { type QueryFilter } from '@/entities/analytics/filter.entities';
import { useLocale, useTranslations } from 'next-intl';
import { useQueryFilterSearch } from './use-query-filter-search';
import { useFilterOptionsSource } from './FilterOptionsSourceProvider';
import { cn } from '@/lib/utils';
import { formatString } from '@/utils/formatters';
import { FilterValueLabel } from '@/components/filters/FilterValueLabel';
import { Skeleton } from '@/components/ui/skeleton';
import { useFilterValueFormatter } from '@/hooks/use-filter-value-formatter';
import { findCountryCodes, resolveCountryCode } from '@/utils/countryCodes';
import { type SupportedLanguages } from '@/constants/i18n';

const MAX_VISIBLE_OPTIONS = 200;
const SKELETON_ROW_WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2', 'w-1/3'];

/**
 * The row Enter adds for text typed in the country filter, as MultiSelect's `preferredActiveValue`.
 * Text that exactly names one country picks its listed row, or else the row adding the typed text, which is saved as
 * the code. A name shared by several countries, such as "Congo", picks the first listed one, or no row.
 * Any other text leaves the first row highlighted.
 */
export function getPreferredCountryValue(
  text: string,
  locale: SupportedLanguages,
  listedValues: string[],
): string | null | undefined {
  const codes = findCountryCodes(text, locale);
  if (codes.length === 0) return undefined;
  if (codes.length === 1) return listedValues.includes(codes[0]) ? codes[0] : text;
  return listedValues.find((value) => codes.includes(value)) ?? null;
}

type FilterValueSearchProps<TEntity> = {
  filter: QueryFilter & TEntity;
  onFilterUpdate: Dispatch<QueryFilter & TEntity>;
  className?: string;
  useExtendedRange?: boolean;
  formatLength?: number;
  valueError?: boolean;
  hideClearAllButton?: boolean;
  disabled?: boolean;
};

export function FilterValueSearch<TEntity>({
  filter,
  onFilterUpdate,
  className,
  useExtendedRange,
  formatLength = 25,
  valueError,
  hideClearAllButton,
  disabled,
}: FilterValueSearchProps<TEntity>) {
  const t = useTranslations('components.filters.selector');
  const tMisc = useTranslations('misc');
  const formatValue = useFilterValueFormatter();
  const locale = useLocale();
  const { emptyIndicator } = useFilterOptionsSource();

  const { search, setSearch, options, isTruncated, isLoading } = useQueryFilterSearch(filter, {
    useExtendedRange,
    disabled,
  });

  const formatLabel = (value: string) => formatString(formatValue(filter.column, value), formatLength);

  // Selected values are hidden from the dropdown, so they don't count towards the visible values
  const unselectedOptions = useMemo(
    () => options.filter((opt) => !filter.values.includes(opt)),
    [options, filter.values],
  );

  const visibleOptions = useMemo(() => unselectedOptions.slice(0, MAX_VISIBLE_OPTIONS), [unselectedOptions]);

  const multiSelectOptions = useMemo(() => {
    const searchOptions = visibleOptions.map((opt) => ({
      label: formatLabel(opt),
      value: opt,
    }));

    const selectedNotInResults = filter.values
      .filter((v) => !options.includes(v))
      .map((v) => ({
        label: formatLabel(v),
        value: v,
      }));

    return [...selectedNotInResults, ...searchOptions];
  }, [visibleOptions, options, filter.values, formatLength, filter.column, formatValue]);

  const preferredActiveValue =
    filter.column === 'country_code' ? getPreferredCountryValue(search, locale, visibleOptions) : undefined;

  const handleChange = (selected: Option[]) => {
    const values = selected.map(({ value }) => {
      // Only typed text is mapped; values picked from the list or already applied stay as they are
      if (filter.column !== 'country_code' || filter.values.includes(value) || options.includes(value))
        return value;
      return resolveCountryCode(value, locale) ?? value;
    });
    onFilterUpdate({ ...filter, values: [...new Set(values)] });
  };

  const truncationHint =
    unselectedOptions.length > MAX_VISIBLE_OPTIONS ? (
      <div className='text-muted-foreground border-t px-3 py-2 text-xs'>
        {t(isTruncated ? 'valuesTruncatedAtLimit' : 'valuesTruncated', {
          shown: MAX_VISIBLE_OPTIONS,
          // At the server limit the real total is unknown, so it reads as "5,000+"
          total: isTruncated ? options.length : unselectedOptions.length,
        })}
      </div>
    ) : undefined;

  const renderOption = (option: Option) => (
    <FilterValueLabel column={filter.column} value={option.value} className='flex min-w-0'>
      <span className='truncate'>{option.label}</span>
    </FilterValueLabel>
  );

  return (
    <MultiSelect
      renderOption={renderOption}
      options={multiSelectOptions}
      disabled={disabled}
      inputValue={search}
      onInputValueChange={setSearch}
      value={filter.values.map((value) => ({
        label: formatString(formatValue(filter.column, value), Math.floor(formatLength * 0.835)),
        value,
      }))}
      onChange={handleChange}
      preferredActiveValue={preferredActiveValue}
      placeholder={filter.values.length === 0 ? t('selectValue') : undefined}
      className={cn('dark:bg-input/25 dark:hover:bg-input/50', valueError && 'border-destructive')}
      rootClassName={cn('dark:bg-input/10 dark:hover:bg-input/50', className)}
      footer={truncationHint}
      badgeClassName='bg-popover'
      hideClearAllButton={hideClearAllButton}
      emptyIndicator={
        emptyIndicator ?? (
          <div className='text-muted-foreground flex items-center gap-2 p-2 text-sm'>
            <span>{t('noValuesForCurrentPeriod')}</span>
          </div>
        )
      }
      loading={isLoading}
      loadingIndicator={
        <div className='p-1' role='status' aria-label={tMisc('loading')}>
          {SKELETON_ROW_WIDTHS.map((width) => (
            <div key={width} className='flex h-8 items-center px-2'>
              <Skeleton className={cn('h-4', width)} />
            </div>
          ))}
        </div>
      }
      creatable
    />
  );
}
