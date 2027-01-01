import {
  type FilterQueryParams,
  FilterQueryParamsSchema,
  sanitizeQueryFilters,
  type FilterQuerySearchParams,
} from '@/entities/analytics/filterQueryParams.entities';
import type { BAAnalyticsQuery } from '@/entities/analytics/analyticsQuery.entities';
import { getResolvedRanges } from '@/lib/ba-timerange';
import { stableStringify } from '@/utils/stableStringify';
import { formatDayKey, parseDayKey } from '@/utils/timezone';
import type { TimeRangePresetValue } from '@/utils/timeRanges';
import type { ReadonlyURLSearchParams } from 'next/navigation';

export const TIME_RANGE_SEARCH_PARAMS = [
  'startDate',
  'endDate',
  'interval',
  'offset',
  'granularity',
  'compare',
  'compareStartDate',
  'compareEndDate',
  'compareAlignWeekdays',
] as const satisfies readonly (keyof FilterQueryParams)[];

export const URL_SEARCH_PARAMS = [
  ...TIME_RANGE_SEARCH_PARAMS,
  'queryFilters',
  'userJourney',
] as const satisfies readonly (keyof FilterQueryParams)[];

export const DASHBOARD_SWITCH_SEARCH_PARAMS = [
  ...TIME_RANGE_SEARCH_PARAMS,
  'userJourney',
] as const satisfies readonly (keyof FilterQueryParams)[];

// The range a dashboard opens on when neither the URL nor the user's preference picks one
export const DEFAULT_INTERVAL: TimeRangePresetValue = '24h';

/* The range a dashboard opens on when the URL has none. Share links ignore the viewer's own default. */
export function resolveDefaultInterval(
  isDemo: boolean,
  userDefault: TimeRangePresetValue | null | undefined,
): TimeRangePresetValue {
  return isDemo ? DEFAULT_INTERVAL : (userDefault ?? DEFAULT_INTERVAL);
}

function getDefaultFilters(): FilterQueryParams {
  const granularity = 'hour';

  const now = new Date();
  const range = getResolvedRanges(
    DEFAULT_INTERVAL,
    'previous',
    'Etc/UTC',
    now,
    now,
    'hour',
    undefined,
    undefined,
    0,
    false,
  );

  return {
    queryFilters: [],
    startDate: range.main.start,
    endDate: range.main.end,
    granularity,
    interval: DEFAULT_INTERVAL,
    compare: 'previous',
    compareAlignWeekdays: false,
    userJourney: {
      numberOfSteps: 3,
      numberOfJourneys: 5,
    },
    compareStartDate: range.compare?.start,
    compareEndDate: range.compare?.end,
    offset: 0,
  };
}

function filterVariable(key: string, value: unknown) {
  const defaultFilters = getDefaultFilters();

  // Check if filters are actual filters
  if (key in defaultFilters === false) {
    return false;
  }

  // Don't filter dates
  if (value instanceof Date) {
    return true;
  }

  // Always keep the range, so a shared link opens on it instead of the recipient's own default
  if (key === 'interval') {
    return value !== undefined && value !== null;
  }

  // Check if filters are required or if they already match the default filters
  if (
    key in defaultFilters &&
    stableStringify(value) === stableStringify(defaultFilters[key as keyof FilterQueryParams])
  ) {
    return false;
  }

  // Filter non-value values
  if (value === undefined || value === null) {
    return false;
  }

  // Filter empty objects (except dates)
  if (typeof value === 'object') {
    return Object.keys(value).length !== 0;
  }

  // Keep remaining
  return true;
}

// Encode filter values
function encodeValue<Key extends keyof FilterQueryParams>(key: Key, value: unknown, timezone: string): string {
  switch (key) {
    case 'startDate':
    case 'endDate':
    case 'compareStartDate':
    case 'compareEndDate':
      return formatDayKey(value as Date, timezone);
    case 'queryFilters':
    case 'userJourney':
      return stableStringify(value);
    case 'granularity':
      return value as FilterQueryParams['granularity'];
    case 'interval':
      return value as FilterQueryParams['interval'];
    case 'offset':
      return (value as number).toString();
    case 'compare':
      return value as FilterQueryParams['compare'];
    case 'compareAlignWeekdays':
      return (value as boolean) ? '1' : '0';
  }

  throw new Error(`Unknown filter key "${key}"`);
}

function encode(params: FilterQueryParams, timezone: string) {
  return URL_SEARCH_PARAMS.filter((key) => filterVariable(key, params[key])).map((key) => [
    key,
    encodeValue(key, params[key], timezone),
  ]);
}

function decodeValue<Key extends keyof FilterQueryParams>(
  key: Key,
  value: string,
  timezone: string,
): FilterQueryParams[keyof FilterQueryParams] {
  switch (key) {
    case 'startDate':
    case 'endDate':
    case 'compareStartDate':
    case 'compareEndDate':
      return parseDayKey(value, timezone);
    case 'queryFilters':
    case 'userJourney':
      return JSON.parse(value);
    case 'granularity':
      return value as FilterQueryParams['granularity'];
    case 'interval':
      return value as FilterQueryParams['interval'];
    case 'offset':
      return Number(value);
    case 'compare':
      return value as FilterQueryParams['compare'];
    case 'compareAlignWeekdays':
      return value === '1' || value === 'true';
  }

  throw new Error(`Unknown filter key "${key}"`);
}

// Query filters are left to sanitizeQueryFilters, which drops a bad filter without the others
function decodeCheckedValue(key: keyof FilterQueryParams, value: string, timezone: string) {
  const decoded = decodeValue(key, value, timezone);
  return key === 'queryFilters' ? decoded : FilterQueryParamsSchema.shape[key].parse(decoded);
}

// A custom range needs both of its dates, in order
function hasUsableRange({ interval, startDate, endDate }: Partial<FilterQueryParams>) {
  if (interval !== 'custom') return true;
  return startDate !== undefined && endDate !== undefined && startDate.getTime() <= endDate.getTime();
}

function enforceGranularityAndDuration(
  timezone: string,
  {
    interval,
    compare,
    startDate,
    endDate,
    granularity,
    compareStartDate,
    compareEndDate,
    offset,
    compareAlignWeekdays,
  }: {
    interval: FilterQueryParams['interval'];
    compare: FilterQueryParams['compare'];
    startDate: Date;
    endDate: Date;
    granularity: FilterQueryParams['granularity'];
    compareStartDate?: Date;
    compareEndDate?: Date;
    offset?: number;
    compareAlignWeekdays?: boolean;
  },
) {
  const ranges = getResolvedRanges(
    interval,
    compare,
    timezone,
    startDate,
    endDate,
    granularity,
    compareStartDate,
    compareEndDate,
    offset,
    compareAlignWeekdays,
  );

  return {
    main: ranges.main,
    compare: ranges.compare,
    startDate: ranges.main.start,
    endDate: ranges.main.end,
    granularity: ranges.granularity,
  } as const;
}

/* `defaultInterval` applies only when the URL has no valid range, so it behaves exactly like `?interval=<default>`. */
function decode(
  params: FilterQuerySearchParams,
  timezone: string,
  defaultInterval: TimeRangePresetValue = DEFAULT_INTERVAL,
): BAAnalyticsQuery {
  const defaultFilters = getDefaultFilters();

  // A param that fails its own check is dropped, so the link reads as if it was never there
  const decodedEntries = Object.entries(params)
    .filter(([key]) => key in defaultFilters)
    .flatMap(([key, value]) => {
      try {
        return [[key, decodeCheckedValue(key as keyof FilterQueryParams, value, timezone)] as const];
      } catch {
        return [];
      }
    });

  const decoded = Object.fromEntries(decodedEntries) as Partial<FilterQueryParams>;
  const interval = hasUsableRange(decoded) ? decoded.interval : undefined;

  const filters = {
    ...defaultFilters,
    ...decoded,
    interval: interval ?? defaultInterval,
  };
  filters.queryFilters = sanitizeQueryFilters(filters.queryFilters);

  const enforce = (offset: number | undefined) =>
    enforceGranularityAndDuration(timezone, {
      interval: filters.interval,
      compare: filters.compare,
      startDate: filters.startDate,
      endDate: filters.endDate,
      granularity: filters.granularity,
      compareStartDate: filters.compareStartDate,
      compareEndDate: filters.compareEndDate,
      offset,
      compareAlignWeekdays: filters.compareAlignWeekdays,
    });

  // An offset that leads past real dates is dropped and the range stays
  const shifted = enforce(filters.offset);
  const isShiftUsable = !Number.isNaN(shifted.startDate.getTime()) && !Number.isNaN(shifted.endDate.getTime());
  const enforced = isShiftUsable ? shifted : enforce(0);

  filters.offset = isShiftUsable ? filters.offset : 0;
  filters.startDate = enforced.startDate;
  filters.endDate = enforced.endDate;
  filters.granularity = enforced.granularity;

  filters.compareStartDate = enforced.compare?.start;
  filters.compareEndDate = enforced.compare?.end;

  const result = FilterQueryParamsSchema.safeParse(filters);

  const validated = result.success ? result.data : getDefaultFilters();

  return {
    ...validated,
    timezone,
  };
}

function parseFromSearchParams(
  searchParams: ReadonlyURLSearchParams,
  timezone: string,
  defaultInterval?: TimeRangePresetValue,
): BAAnalyticsQuery {
  const params: Partial<Record<string, string>> = {};
  for (const key of URL_SEARCH_PARAMS) {
    const value = searchParams.get(key);
    if (value !== null) {
      params[key] = value;
    }
  }
  return decode(params, timezone, defaultInterval);
}

/* The query string for these filters on top of the current address, or null when its filter params already match. */
function resolveUrlUpdate(currentSearch: string, encodedFilters: string[][]) {
  const current = new URLSearchParams(currentSearch);
  const encoded = new Map(encodedFilters.map(([key, value]) => [key, value]));

  if (URL_SEARCH_PARAMS.every((key) => current.get(key) === (encoded.get(key) ?? null))) return null;

  const next = new URLSearchParams(current);
  URL_SEARCH_PARAMS.forEach((key) => next.delete(key));
  encodedFilters.forEach(([key, value]) => next.set(key, value));

  // Filling in the range on an address that had none is not a navigation, so it adds no history entry
  return { search: next.toString(), addsHistoryEntry: Boolean(current.get('interval')) };
}

export const BAFilterSearchParams = {
  getDefaultFilters,
  encode,
  decode,
  parseFromSearchParams,
  resolveUrlUpdate,
};
