import moment from 'moment-timezone';
import { safeSql, SQL, type SQLTaggedExpression } from '@/lib/safe-sql';
import { BAQuery } from '@/lib/ba-query';
import { BASessionQuery } from '@/lib/ba-session-query';
import type { QueryGranularity } from '@/entities/analytics/query.entities';
import type { PartContext } from '@/lib/analytics-query/query-builder/sql';

type BucketColumn = 'timestamp' | 'custom_date' | 'session_created_at';
type BucketRange = Pick<PartContext, 'timezone' | 'startDateTime' | 'endDateTime'>;

const DATE_BUCKETS = {
  day: { fn: 'toDate', step: '1 DAY' },
  week: { fn: 'toMonday', step: '1 WEEK' },
  month: { fn: 'toStartOfMonth', step: '1 MONTH' },
  year: { fn: 'toStartOfYear', step: '1 YEAR' },
} as const;

// Time buckets by the dashboard's name for them, which its query helpers take
const TIME_BUCKETS = {
  minute: { granularity: 'minute_1', step: '1 MINUTE' },
  hour: { granularity: 'hour', step: '1 HOUR' },
} as const;

// moment's default format writes UTC as Z; this keeps the offset in one form, +00:00 included
const LOCAL_TIME_FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

type DateGranularity = keyof typeof DATE_BUCKETS;
type TimeGranularity = keyof typeof TIME_BUCKETS;

function isDateGranularity(granularity: QueryGranularity): granularity is DateGranularity {
  return granularity in DATE_BUCKETS;
}

function dateBucket(value: SQLTaggedExpression, granularity: DateGranularity, timezone: string) {
  return safeSql`${SQL.Unsafe(DATE_BUCKETS[granularity].fn)}(${value}, ${SQL.String({ timezone })})`;
}

function timeBucket(value: SQLTaggedExpression, granularity: TimeGranularity, timezone: string) {
  const step = SQL.Unsafe(TIME_BUCKETS[granularity].step);
  return safeSql`toStartOfInterval(${value}, INTERVAL ${step}, ${SQL.String({ timezone })})`;
}

// Hour and minute buckets and their UTC output are the dashboard's, so a chart and the API agree on them
function timeBuckets(granularity: TimeGranularity, { timezone, startDateTime, endDateTime }: BucketRange) {
  return BAQuery.getTimestampRange(TIME_BUCKETS[granularity].granularity, timezone, startDateTime, endDateTime);
}

/**
 * The bucket of a timestamp in the zone. Day, week, month and year buckets are calendar dates (a week by its
 * Monday, a month by its 1st, a year by Jan 1), so a day that starts at 01:00 because the zone skipped midnight is
 * still one bucket.
 */
export function bucketSql(column: BucketColumn, granularity: QueryGranularity, range: BucketRange) {
  if (isDateGranularity(granularity)) return dateBucket(SQL.Unsafe(column), granularity, range.timezone);
  if (column !== 'session_created_at') return timeBuckets(granularity, range).granularityFunc(column);
  const { timezone, startDateTime, endDateTime } = range;
  return BASessionQuery.getSessionStartRange(
    TIME_BUCKETS[granularity].granularity,
    timezone,
    startDateTime,
    endDateTime,
  ).granularityFunc(column);
}

/**
 * Fills the buckets that have no rows, from the range start through the bucket that holds `until`. Dates step by
 * calendar days, weeks, months or years. The dashboard's own hour and minute fill stops a bucket early when the range
 * ends inside one, so the API writes its own.
 */
export function bucketFillSql(granularity: QueryGranularity, range: BucketRange, until: string) {
  const bucket = (value: SQLTaggedExpression) =>
    isDateGranularity(granularity)
      ? dateBucket(value, granularity, range.timezone)
      : timeBucket(value, granularity, range.timezone);
  const from = bucket(SQL.DateTime({ startDate: range.startDateTime }));
  const to = bucket(SQL.DateTime({ fillEnd: until }));
  const step = isDateGranularity(granularity) ? DATE_BUCKETS[granularity].step : TIME_BUCKETS[granularity].step;
  const interval = safeSql`INTERVAL ${SQL.Unsafe(step)}`;
  return safeSql`WITH FILL FROM ${from} TO ${to} + ${interval} STEP ${interval}`;
}

/** Sends a time bucket as its UTC time, which formatBucketDate reads; a date goes out as it is. */
export function bucketOutputSql(granularity: QueryGranularity, range: BucketRange, query: SQLTaggedExpression) {
  return isDateGranularity(granularity) ? query : timeBuckets(granularity, range).timeWrapper(query);
}

/**
 * A row's date as the API returns it: the local date for day, week, month and year rows (2026-12-11), and the local
 * time with its UTC offset for hour and minute rows (2026-10-25T02:00:00+01:00), so the hour a DST change repeats
 * stays two rows.
 */
export function formatBucketDate<Value>(value: Value, granularity: QueryGranularity, timezone: string) {
  if (typeof value !== 'string' || isDateGranularity(granularity)) return value;
  return moment.utc(value, 'YYYY-MM-DD HH:mm:ss', true).tz(timezone).format(LOCAL_TIME_FORMAT);
}

/** An instant as local time with its UTC offset, in the form of a time bucket's date. */
export function formatLocalTime(instant: Date, timezone: string): string {
  return moment(instant).tz(timezone).format(LOCAL_TIME_FORMAT);
}
