import 'server-only';

import {
  isUsableFilter,
  parseFilterColumn,
  ScopeFilter,
  ScopeFilterSchema,
} from '@/entities/analytics/filter.entities';
import { GranularityRangeValues } from '@/utils/granularityRanges';
import { z } from 'zod';
import { safeSql, SQL } from './safe-sql';
import { filterColumnSql, filterValueToLikePattern, matchAnyValueFilterSql } from './filter-sql';
import { buildPropertyFilterSql } from './property-source-sql';
import { DateTimeString } from '@/types/dates';
import { isHighTrafficSite } from '@/repositories/clickhouse/usage.repository';
import { setSiteConcurrencyLimit } from '@/observability/clickhouse-concurrency';
import { env } from '@/lib/env';

// Utility for filter query
const INTERNAL_FILTER_OPERATORS = {
  '=': {
    quantifier: safeSql`arrayExists`,
    operater: safeSql`ILIKE`,
  },
  '!=': {
    quantifier: safeSql`arrayAll`,
    operater: safeSql`NOT ILIKE`,
  },
} as const;

const TransformQueryFilterSchema = ScopeFilterSchema.transform((filter) => ({
  ...filter,
  rawOperator: filter.operator,
  operator: INTERNAL_FILTER_OPERATORS[filter.operator],
  values: filter.values.map(filterValueToLikePattern),
}));

/**
 * Build query filters using `safeSql`
 */
function getFilterQuery(queryFilters: ScopeFilter[]) {
  const nonEmptyFilters = queryFilters.filter(isUsableFilter);

  const filters = TransformQueryFilterSchema.array().parse(nonEmptyFilters);

  if (filters.length === 0) {
    return [safeSql`1=1`];
  }

  return filters.map((filter, index) => buildFilterQuery(filter, index));
}

function buildFilterQuery(filter: z.infer<typeof TransformQueryFilterSchema>, filterIndex: number) {
  const parsed = parseFilterColumn(filter.column);
  const values = SQL.StringArray({ [`query_filter_${filterIndex}`]: filter.values });

  switch (parsed.kind) {
    case 'property': {
      const keySql = SQL.String({ [`${parsed.source}_key_${filterIndex}`]: parsed.key });
      return buildPropertyFilterSql(parsed.source, {
        keySql,
        valuesSql: values,
        values: filter.values,
        operator: filter.operator,
        rawOperator: filter.rawOperator,
      });
    }
    default: {
      const column = filterColumnSql(parsed.col);
      return (
        matchAnyValueFilterSql(filter.values, filter.rawOperator, column, parsed.col) ??
        safeSql`${filter.operator.quantifier}(pattern -> ${column} ${filter.operator.operater} pattern, ${values})`
      );
    }
  }
}

function buildPositionalUrlPredicate(filter: ScopeFilter, slot: number, index: number) {
  if (!Number.isInteger(slot) || slot < 0 || slot > 32) {
    throw new Error(`Invalid journey slot: ${slot}`);
  }
  const parsed = TransformQueryFilterSchema.parse(filter);
  const column = safeSql`path[${SQL.Unsafe(String(slot + 1))}]`;
  const values = SQL.StringArray({ [`pos_filter_${index}`]: parsed.values });
  return (
    matchAnyValueFilterSql(parsed.values, parsed.rawOperator, column) ??
    safeSql`${parsed.operator.quantifier}(pattern -> ${column} ${parsed.operator.operater} pattern, ${values})`
  );
}

function buildEntryPredicate(filter: ScopeFilter, index: number) {
  const parsed = TransformQueryFilterSchema.parse(filter);
  const parsedColumn = parseFilterColumn(parsed.column);
  if (parsedColumn.kind !== 'standard') {
    throw new Error(`Entry predicate requires a standard column: ${parsed.column}`);
  }
  const column = safeSql`argMin(${filterColumnSql(parsedColumn.col)}, timestamp)`;
  const values = SQL.StringArray({ [`entry_filter_${index}`]: parsed.values });
  return (
    matchAnyValueFilterSql(parsed.values, parsed.rawOperator, column, parsedColumn.col) ??
    safeSql`${parsed.operator.quantifier}(pattern -> ${column} ${parsed.operator.operater} pattern, ${values})`
  );
}

function buildExitPredicate(filter: ScopeFilter, index: number) {
  const parsed = TransformQueryFilterSchema.parse(filter);
  const parsedColumn = parseFilterColumn(parsed.column);
  if (parsedColumn.kind !== 'standard') {
    throw new Error(`Exit predicate requires a standard column: ${parsed.column}`);
  }
  const column = filterColumnSql(parsedColumn.col);
  const values = SQL.StringArray({ [`exit_filter_${index}`]: parsed.values });
  return (
    matchAnyValueFilterSql(parsed.values, parsed.rawOperator, column, parsedColumn.col) ??
    safeSql`${parsed.operator.quantifier}(pattern -> ${column} ${parsed.operator.operater} pattern, ${values})`
  );
}

function buildStepEventRowPredicate(filter: ScopeFilter, index: number) {
  const positive = TransformQueryFilterSchema.parse({ ...filter, operator: '=' });
  const parsedColumn = parseFilterColumn(positive.column);
  const values = SQL.StringArray({ [`stepevt_filter_${index}`]: positive.values });
  if (parsedColumn.kind === 'property') {
    if (parsedColumn.source !== 'cep') {
      throw new Error(`Step event predicate requires custom_event_name or cep: ${positive.column}`);
    }
    const keySql = SQL.String({ [`stepevt_cep_key_${index}`]: parsedColumn.key });
    return buildPropertyFilterSql(parsedColumn.source, {
      keySql,
      valuesSql: values,
      values: positive.values,
      operator: positive.operator,
      rawOperator: positive.rawOperator,
    });
  }
  if (parsedColumn.col !== 'custom_event_name') {
    throw new Error(`Step event predicate requires custom_event_name or cep: ${positive.column}`);
  }
  const column = filterColumnSql(parsedColumn.col);
  return (
    matchAnyValueFilterSql(positive.values, positive.rawOperator, column, parsedColumn.col) ??
    safeSql`${positive.operator.quantifier}(pattern -> ${column} ${positive.operator.operater} pattern, ${values})`
  );
}

// Utility for granularity
const GranularityIntervalSchema = z.enum([
  '1 MONTH',
  '1 WEEK',
  '1 DAY',
  '1 HOUR',
  '30 MINUTE',
  '15 MINUTE',
  '1 MINUTE',
]);
const granularityIntervalMapper = {
  month: GranularityIntervalSchema.enum['1 MONTH'],
  week: GranularityIntervalSchema.enum['1 WEEK'],
  day: GranularityIntervalSchema.enum['1 DAY'],
  hour: GranularityIntervalSchema.enum['1 HOUR'],
  minute_30: GranularityIntervalSchema.enum['30 MINUTE'],
  minute_15: GranularityIntervalSchema.enum['15 MINUTE'],
  minute_1: GranularityIntervalSchema.enum['1 MINUTE'],
} as const;

const DateColumnSchema = z.enum(['timestamp', 'date', 'custom_date']);

function getGranularityInterval(granularity: GranularityRangeValues) {
  const clickhouseInterval = granularityIntervalMapper[granularity];
  const validatedInterval = GranularityIntervalSchema.parse(clickhouseInterval);
  return safeSql`INTERVAL ${SQL.Unsafe(validatedInterval)}`;
}

/**
 * Returns SQL function to be used for granularity.
 * This will throw an exception if parameter is illegal
 */
function getGranularitySQLFunctionFromGranularityRange(granularity: GranularityRangeValues, timezone: string) {
  const clickhouseInterval = getGranularityInterval(granularity);
  return (column: z.infer<typeof DateColumnSchema>) => {
    const validatedColumn = DateColumnSchema.parse(column);
    const interval = safeSql`toStartOfInterval(${SQL.Unsafe(validatedColumn)}, ${clickhouseInterval}, ${SQL.String({ timezone })})`;
    return safeSql`${interval}`;
  };
}

function getTimestampRange(
  granularity: GranularityRangeValues,
  timezone: string,
  startDate: DateTimeString,
  endDate: DateTimeString,
) {
  const start = SQL.DateTime({ startDate });
  const end = SQL.DateTime({ endDate });

  const interval = getGranularityInterval(granularity);

  // Note: the end timestamp is exclusive
  // the BETWEEN keyword seems to be inclusive of the end timestamp
  const range = safeSql`timestamp BETWEEN ${start} AND ${end}`;

  // Create the fill
  const intervalFrom = safeSql`toStartOfInterval(${start}, ${interval}, ${SQL.String({ timezone })})`;

  const isCoarseGranularity = granularity === 'week' || granularity === 'month';
  const intervalTo = isCoarseGranularity
    ? safeSql`toStartOfInterval(${end}, ${interval}, ${SQL.String({ timezone })}) + ${interval}`
    : safeSql`toStartOfInterval(addSeconds(${end}, 1), ${interval}, ${SQL.String({ timezone })})`;

  const fill = safeSql`WITH FILL FROM ${intervalFrom} TO ${intervalTo} STEP ${interval}`;

  // Wrapper for converting final date from user timezone to UTC
  // Note: toStartOfInterval with week/month returns Date type, not DateTime, hence the cast.
  // The zone makes a Date read as zone midnight; DateTime buckets keep their instant.
  const timeWrapper = (sql: ReturnType<typeof safeSql>) => {
    return safeSql`SELECT toTimezone(toDateTime64(date, 0, ${SQL.String({ timezone })}), 'UTC') as date, q.* EXCEPT (date) FROM (${sql}) q`;
  };

  // Granularity function
  const granularityFunc = getGranularitySQLFunctionFromGranularityRange(granularity, timezone);

  return {
    range,
    fill,
    timeWrapper,
    granularityFunc,
  };
}

async function getSampling(siteId: string, startDate: DateTimeString, endDate: DateTimeString) {
  const highTraffic = await isHighTrafficSite(siteId, startDate, endDate);
  const sampleFactor = highTraffic ? env.SAMPLING_FACTOR : 1;

  if (highTraffic) {
    setSiteConcurrencyLimit(siteId, env.HIGH_TRAFFIC_CONCURRENCY_LIMIT);
  }

  const sample = safeSql`SAMPLE ${SQL.Unsafe(sampleFactor.toString())}`;

  return { sample };
}

export const BAQuery = {
  getFilterQuery,
  getTimestampRange,
  getSampling,
  buildPositionalUrlPredicate,
  buildEntryPredicate,
  buildExitPredicate,
  buildStepEventRowPredicate,
};
