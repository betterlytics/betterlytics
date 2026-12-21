import moment from 'moment-timezone';
import type { QueryDateRange } from '@/entities/analytics/query.entities';
import { QUERY_PRESETS } from '@/lib/analytics-query/registry/timeRanges';
import { toDateTimeString } from '@/utils/dateFormatters';

/** The first and the last second a query reads, also as the UTC times its SQL takes. */
export type QueryRange = { start: Date; end: Date; startDateTime: string; endDateTime: string };

/** The range of a preset or of custom dates, the same for every granularity. */
export function resolveQueryRange({ timeRange, startDate, endDate, timezone }: QueryDateRange): QueryRange {
  const preset = QUERY_PRESETS.find(({ key }) => key === timeRange);
  const window = preset?.window(moment.tz(timezone)) ?? {
    start: moment.tz(startDate, timezone).startOf('day'),
    end: moment.tz(endDate, timezone).add(1, 'day').startOf('day'),
  };
  const start = window.start.toDate();
  const end = window.end.clone().subtract(1, 'second').toDate();
  return { start, end, startDateTime: toDateTimeString(start), endDateTime: toDateTimeString(end) };
}
