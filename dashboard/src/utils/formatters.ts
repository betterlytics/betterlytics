import type { SupportedLanguages } from '@/constants/i18n';

/**
 * Format a number using locale-aware compact notation (e.g., 1.5K, 1,5 t).
 */
export function formatNumber(num: number, locale?: SupportedLanguages, opts?: Intl.NumberFormatOptions): string {
  if (num == null) return '-';
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
    ...opts,
  }).format(num);
}

/**
 * Format an amount of money (e.g., $29, $1,938, $2.93). Cents only show below 100, and from 100,000 on it is
 * shortened (e.g., $123.5K).
 */
export function formatMoney(amount: number, currency: string, locale?: SupportedLanguages): string {
  // A sum that cancels out can end a hair below zero, which would show as "-$0"
  const value = Math.round(amount * 100) / 100 || 0;
  const size = Math.abs(value);
  const hasCents = size < 100 && Math.round(size * 100) % 100 !== 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    ...(size >= 100_000
      ? { notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 }
      : { minimumFractionDigits: hasCents ? 2 : 0, maximumFractionDigits: hasCents ? 2 : 0 }),
  }).format(value);
}

/**
 * Format a number (e.g., 42.5) as a locale-aware percentage (e.g., 42.5%, 42,5 %).
 */
export function formatPercentage(
  num: number,
  locale?: SupportedLanguages,
  opts?: Intl.NumberFormatOptions & { trimHundred?: boolean },
): string {
  const { trimHundred, ...intlOpts } = opts ?? {};
  if (trimHundred && Math.abs(num - 100) < Number.EPSILON) {
    return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(1);
  }
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
    ...intlOpts,
  }).format(num / 100);
}

export function formatUptime(num: number, locale?: SupportedLanguages): string {
  const floored = Math.floor(num * 100 + 1e-7) / 100;
  return formatPercentage(floored, locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    trimHundred: true,
  });
}

/**
 * Format a string, adds ellipsis to middle of string instead of end
 */
export function formatString(value: string, maxLength: number = 50) {
  if (value.length <= maxLength) {
    return value;
  }
  const half = Math.floor(maxLength / 2);

  const start = value.slice(0, half);
  const end = value.slice(-half);

  return `${start}...${end}`;
}

/**
 * Capitalize the first letter of a string
 * @param value The string to capitalize
 * @returns The string with the first letter capitalized
 */
export function capitalizeFirstLetter(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export type DowntimeMetadata = {
  unit: 'days' | 'hours' | 'minutes';
  value: string;
};

export function computeDowntimeFromUptimeHours(uptimePercent: number, hours: number): DowntimeMetadata {
  const downtimeHours = ((100 - uptimePercent) / 100) * hours;
  if (downtimeHours >= 24) {
    const days = downtimeHours / 24;
    return { unit: 'days', value: days.toFixed(1) };
  }
  if (downtimeHours >= 1) {
    return { unit: 'hours', value: downtimeHours.toFixed(1) };
  }
  const minutes = downtimeHours * 60;
  return { unit: 'minutes', value: minutes.toFixed(0) };
}

export function computeDowntimeFromUptimeDays(uptimePercent: number, days: number): DowntimeMetadata {
  return computeDowntimeFromUptimeHours(uptimePercent, days * 24);
}

export function formatTimeFromNow(date: Date, locale: SupportedLanguages): string {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

  const diffMs = date.getTime() - Date.now();
  const diffSec = Math.round(diffMs / 1000);

  const divisions: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
    ['second', 1],
  ];

  for (const [unit, secondsInUnit] of divisions) {
    const value = diffSec / secondsInUnit;
    if (Math.abs(value) >= 1) {
      return rtf.format(Math.round(value), unit);
    }
  }

  return rtf.format(0, 'second');
}
