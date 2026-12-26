import { Minus, ChevronUp, ChevronDown } from 'lucide-react';
import { GranularityRangeValues, getMinuteStep } from './granularityRanges';
import { utcDay, utcHour, utcMinute, utcWeek, utcMonth } from 'd3-time';
import { formatNumber, formatPercentage } from './formatters';
import { formatWeekRange } from './dateFormatters';
import { createDateTimeFormat } from './timezone';
import type { SupportedLanguages } from '@/constants/i18n';

export interface TrendInfo {
  icon: typeof ChevronUp | typeof ChevronDown | typeof Minus;
  color: string;
  bgColor: string;
}

export function getTrendInfo(current: number, previous: number, hasComparison: boolean): TrendInfo {
  if (!hasComparison || previous === 0) {
    return { icon: Minus, color: 'text-gray-400', bgColor: 'bg-gray-500/10' };
  }

  const diff = current - previous;
  if (diff > 0) {
    return { icon: ChevronUp, color: 'text-trend-up', bgColor: 'bg-green-500/10' };
  }
  if (diff < 0) {
    return { icon: ChevronDown, color: 'text-trend-down', bgColor: 'bg-red-500/10' };
  }
  return { icon: Minus, color: 'text-gray-400', bgColor: 'bg-gray-500/10' };
}

export function formatDifference(
  current: number,
  previous: number,
  hasComparison: boolean,
  formatter?: (value: number, locale?: SupportedLanguages) => string,
  includePreviousNumber: boolean = true,
  locale?: SupportedLanguages,
): string | null {
  if (!hasComparison || previous === 0) return null;

  const diff = current - previous;
  if (diff === 0) return null;

  const sign = diff > 0 ? '+' : '';
  const formattedDiff = formatter ? formatter(diff, locale) : formatNumber(diff, locale);

  // A day with more refunds than sales is negative, and going up from there is still a rise
  const percentageValue = (diff / Math.abs(previous)) * 100;
  const percentage = formatPercentage(percentageValue, locale);

  if (previous !== 0 && includePreviousNumber) {
    return `${sign}${percentage} (${sign}${formattedDiff})`;
  } else if (!includePreviousNumber) {
    return `${sign}${percentage}`;
  }

  return `${sign}${formattedDiff}`;
}

/*
 * Formats the date based on the granularity
 */
export function dateLabelFormatter(
  granularity?: GranularityRangeValues,
  locale?: SupportedLanguages,
  timeZone?: string,
): (date: string | number) => string {
  if (granularity === 'month') {
    const formatter = createDateTimeFormat(locale, { month: 'long', year: 'numeric' }, timeZone);
    return (date) => formatter.format(new Date(date));
  }

  // Week granularity: show "Jan 6 – 12, 2026"
  if (granularity === 'week') {
    return (date) => formatWeekRange(new Date(date), locale, true, timeZone);
  }

  // Day granularity
  if (granularity === undefined || granularity === 'day') {
    const formatter = createDateTimeFormat(locale, { weekday: 'short', month: 'short', day: '2-digit' }, timeZone);
    return (date) => formatter.format(new Date(date));
  }

  // Hour/minute granularities
  const formatter = createDateTimeFormat(
    locale,
    { weekday: 'short', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false },
    timeZone,
  );
  return (date) => formatter.format(new Date(date));
}

export function granularityDateFormatter(
  granularity?: GranularityRangeValues,
  locale?: SupportedLanguages,
  timeZone?: string,
) {
  // Month granularity
  if (granularity === 'month') {
    const formatter = createDateTimeFormat(locale, { month: 'short', year: 'numeric' }, timeZone);
    return (date: Date) => formatter.format(date);
  }

  // Week granularity
  if (granularity === 'week') {
    return (date: Date) => formatWeekRange(date, locale, false, timeZone);
  }

  // Day granularity
  if (granularity === undefined || granularity === 'day') {
    const formatter = createDateTimeFormat(locale, { month: 'short', day: '2-digit' }, timeZone);
    return (date: Date) => formatter.format(date);
  }

  // Hour/minute granularities
  const dateFormatter = createDateTimeFormat(locale, { month: 'short', day: '2-digit' }, timeZone);
  const timeFormatter = createDateTimeFormat(
    locale,
    { hour: '2-digit', minute: '2-digit', hour12: false },
    timeZone,
  );
  return (date: Date) => `${dateFormatter.format(date)} - ${timeFormatter.format(date)}`;
}

export type TimeInterval = {
  offset: (date: Date, step: number) => Date;
};

export function getTimeIntervalForGranularity(granularity: GranularityRangeValues): TimeInterval {
  if (granularity === 'month') return utcMonth;
  if (granularity === 'week') return utcWeek;
  if (granularity === 'day') return utcDay;
  if (granularity === 'hour') return utcHour;
  return utcMinute.every(getMinuteStep(granularity)) as TimeInterval;
}
