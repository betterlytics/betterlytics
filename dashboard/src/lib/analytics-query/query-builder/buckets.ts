import moment from 'moment-timezone';
import { safeSql, SQL, type SQLTaggedExpression } from '@/lib/safe-sql';
import { BAQuery } from '@/lib/ba-query';
import { BASessionQuery } from '@/lib/ba-session-query';
import type { PartContext } from '@/lib/analytics-query/query-builder/sql';
import type { GranularityRangeValues } from '@/utils/granularityRanges';

type BucketColumn = 'timestamp' | 'custom_date' | 'session_created_at';
type BucketRange = Pick<PartContext, 'timezone' | 'startDateTime' | 'endDateTime'>;

const DATE_BUCKETS = {
  day: { fn: 'toDate', step: '1 DAY' },
  week: { fn: 'toMonday', step: '1 WEEK' },
  month: { fn: 'toStartOfMonth', step: '1 MONTH' },
} as const;

// moment's default format writes UTC as Z; this keeps the offset in one form, +00:00 included
const LOCAL_TIME_FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

type DateGranularity = keyof typeof DATE_BUCKETS;

function isDateGranularity(granularity: GranularityRangeValues): granularity is DateGranularity {
  return granularity in DATE_BUCKETS;
}

function dateBucket(value: SQLTaggedExpression, granularity: DateGranularity, timezone: string) {
  return safeSql`${SQL.Unsafe(DATE_BUCKETS[granularity].fn)}(${value}, ${SQL.String({ timezone })})`;
}

// Hour and minute buckets, their fill and their UTC output are the dashboard's, so a chart and the API agree on them
function timeBuckets(granularity: GranularityRangeValues, { timezone, startDateTime, endDateTime }: BucketRange) {
  return BAQuery.getTimestampRange(granularity, timezone, startDateTime, endDateTime);
}

/**
 * The bucket of a timestamp in the zone. Day, week and month buckets are calendar dates (a week by its Monday, a
 * month by its 1st), so a day that starts at 01:00 because the zone skipped midnight is still one bucket.
 */
export function bucketSql(column: BucketColumn, granularity: GranularityRangeValues, range: BucketRange) {
  if (isDateGranularity(granularity)) return dateBucket(SQL.Unsafe(column), granularity, range.timezone);
  if (column !== 'session_created_at') return timeBuckets(granularity, range).granularityFunc(column);
  const { timezone, startDateTime, endDateTime } = range;
  return BASessionQuery.getSessionStartRange(granularity, timezone, startDateTime, endDateTime).granularityFunc(
    column,
  );
}

/** Fills the buckets of the range that have no rows. Dates step by calendar days, weeks or months. */
export function bucketFillSql(granularity: GranularityRangeValues, range: BucketRange) {
  if (!isDateGranularity(granularity)) return timeBuckets(granularity, range).fill;
  const step = SQL.Unsafe(DATE_BUCKETS[granularity].step);
  const from = dateBucket(SQL.DateTime({ startDate: range.startDateTime }), granularity, range.timezone);
  const to = dateBucket(SQL.DateTime({ endDate: range.endDateTime }), granularity, range.timezone);
  return safeSql`WITH FILL FROM ${from} TO ${to} + INTERVAL ${step} STEP INTERVAL ${step}`;
}

/** Sends a time bucket as its UTC time, which formatBucketDate reads; a date goes out as it is. */
export function bucketOutputSql(
  granularity: GranularityRangeValues,
  range: BucketRange,
  query: SQLTaggedExpression,
) {
  return isDateGranularity(granularity) ? query : timeBuckets(granularity, range).timeWrapper(query);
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
