import { getRequestedRange, getResolvedRanges } from '@/lib/ba-timerange';
import { toDateTimeString } from '@/utils/dateFormatters';
import { GranularityRangeValues } from '@/utils/granularityRanges';
import { TimeRangeValue } from '@/utils/timeRanges';
import { parseDayKey } from '@/utils/timezone';

type ResolveTimeRangeInput = {
  timeRange: TimeRangeValue;
  startDate?: string;
  endDate?: string;
  timezone: string;
  granularity?: GranularityRangeValues;
};

export type ResolvedTimeRange = {
  startDateTime: string;
  endDateTime: string;
  start: Date;
  end: Date;
  granularity: GranularityRangeValues;
};

export type QueryRange = Omit<ResolvedTimeRange, 'granularity'>;

function customDates({ startDate, endDate, timezone }: Omit<ResolveTimeRangeInput, 'timeRange' | 'granularity'>) {
  return {
    customStart: startDate ? parseDayKey(startDate, timezone) : new Date(),
    customEnd: endDate ? parseDayKey(endDate, timezone) : new Date(),
  };
}

export function resolveTimeRange(input: ResolveTimeRangeInput): ResolvedTimeRange {
  const { timezone } = input;
  const { customStart, customEnd } = customDates(input);

  const ranges = getResolvedRanges(
    input.timeRange,
    'off',
    timezone,
    customStart,
    customEnd,
    input.granularity ?? 'day',
    undefined,
    undefined,
    0,
    false,
  );

  return {
    startDateTime: toDateTimeString(ranges.main.start),
    endDateTime: toDateTimeString(ranges.main.end),
    start: ranges.main.start,
    end: ranges.main.end,
    granularity: ranges.granularity,
  };
}

/**
 * The range of a stats API or MCP query and query_sessions, from the preset or the dates alone. Unlike
 * resolveTimeRange, which the other MCP tools use, it keeps custom ranges over 366 days and never depends on a
 * granularity.
 */
export function resolveQueryRange(input: Omit<ResolveTimeRangeInput, 'granularity'>): QueryRange {
  const { customStart, customEnd } = customDates(input);
  const { start, end } = getRequestedRange(input.timeRange, input.timezone, customStart, customEnd);
  return { startDateTime: toDateTimeString(start), endDateTime: toDateTimeString(end), start, end };
}
