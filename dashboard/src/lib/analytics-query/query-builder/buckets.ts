import moment from 'moment-timezone';
import { safeSql, SQL, type SQLTaggedExpression } from '@/lib/safe-sql';
import type { GranularityRangeValues } from '@/utils/granularityRanges';

type BucketColumn = 'timestamp' | 'custom_date' | 'session_created_at';

const DATE_BUCKETS = {
  day: { fn: 'toDate', step: '1 DAY' },
  week: { fn: 'toMonday', step: '1 WEEK' },
  month: { fn: 'toStartOfMonth', step: '1 MONTH' },
} as const;

const TIME_BUCKETS = {
  minute_1: '1 MINUTE',
  minute_15: '15 MINUTE',
  minute_30: '30 MINUTE',
  hour: '1 HOUR',
} as const;

// moment's default format writes UTC as Z; this keeps the offset in one form, +00:00 included
const LOCAL_TIME_FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

type DateGranularity = keyof typeof DATE_BUCKETS;

function isDateGranularity(granularity: GranularityRangeValues): granularity is DateGranularity {
  return granularity in DATE_BUCKETS;
}

function bucketOf(value: SQLTaggedExpression, granularity: GranularityRangeValues, timezone: string) {
  const zone = SQL.String({ timezone });
  if (isDateGranularity(granularity))
    return safeSql`${SQL.Unsafe(DATE_BUCKETS[granularity].fn)}(${value}, ${zone})`;
  return safeSql`toStartOfInterval(${value}, INTERVAL ${SQL.Unsafe(TIME_BUCKETS[granularity])}, ${zone})`;
}

/**
 * The bucket of a timestamp in the zone. Day, week and month buckets are calendar dates (a week by its Monday, a
 * month by its 1st), so a day that starts at 01:00 because the zone skipped midnight is still one bucket.
 */
export function bucketSql(column: BucketColumn, granularity: GranularityRangeValues, timezone: string) {
  return bucketOf(SQL.Unsafe(column), granularity, timezone);
}

/** Fills the buckets of the range that have no rows. Dates step by calendar days, weeks or months. */
export function bucketFillSql(
  granularity: GranularityRangeValues,
  timezone: string,
  startDateTime: string,
  endDateTime: string,
) {
  const start = SQL.DateTime({ startDate: startDateTime });
  const end = SQL.DateTime({ endDate: endDateTime });
  const from = bucketOf(start, granularity, timezone);
  if (isDateGranularity(granularity)) {
    const step = SQL.Unsafe(DATE_BUCKETS[granularity].step);
    const to = safeSql`${bucketOf(end, granularity, timezone)} + INTERVAL ${step}`;
    return safeSql`WITH FILL FROM ${from} TO ${to} STEP INTERVAL ${step}`;
  }
  const step = SQL.Unsafe(TIME_BUCKETS[granularity]);
  // The end is the range's last second, so its next second starts the first bucket past the range
  const to = bucketOf(safeSql`addSeconds(${end}, 1)`, granularity, timezone);
  return safeSql`WITH FILL FROM ${from} TO ${to} STEP INTERVAL ${step}`;
}

/** Sends a time bucket as its UTC time, which formatBucketDate reads; a date goes out as it is. */
export function bucketOutputSql(granularity: GranularityRangeValues, query: SQLTaggedExpression) {
  if (isDateGranularity(granularity)) return query;
  return safeSql`SELECT toTimezone(date, 'UTC') AS date, q.* EXCEPT (date) FROM (${query}) q`;
}

/**
 * A row's date as the API returns it: the local date for day, week and month rows (2026-12-11), and the local
 * time with its UTC offset below a day (2026-10-25T02:00:00+01:00), so the hour a DST change repeats stays two rows.
 */
export function formatBucketDate<Value>(value: Value, granularity: GranularityRangeValues, timezone: string) {
  if (typeof value !== 'string' || isDateGranularity(granularity)) return value;
  return moment.utc(value, 'YYYY-MM-DD HH:mm:ss', true).tz(timezone).format(LOCAL_TIME_FORMAT);
}

/** An instant as local time with its UTC offset, in the form of a time bucket's date. */
export function formatLocalTime(instant: Date, timezone: string): string {
  return moment(instant).tz(timezone).format(LOCAL_TIME_FORMAT);
}
