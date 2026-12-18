import { z } from 'zod';
import { safeSql, SQL, type SQLTaggedExpression } from '@/lib/safe-sql';
import { filterValueToLikePattern, matchAnyValueFilterSql } from '@/lib/filter-sql';
import type { QueryFilter } from '@/entities/analytics/filter.entities';
import { METRIC_KEYS } from '@/lib/analytics-query/registry/metrics';
import type { SessionPageColumn } from '@/lib/analytics-query/registry/dimensions';
import type { PlannedFilter, QueryPlan } from '@/lib/analytics-query/planner';
import type { GranularityRangeValues } from '@/utils/granularityRanges';

/** The range and series settings every part of one query shares. */
export type PartContext = {
  siteId: string;
  startDateTime: string;
  endDateTime: string;
  timezone: string;
  /** The bucket size of a time series, after the range rules; undefined for an aggregate. */
  granularity?: GranularityRangeValues;
};

// The names the builders write into SQL text besides registry columns: the row keys of every part.
const ColumnAliasSchema = z.union([z.enum(['date', ...METRIC_KEYS]), z.string().regex(/^dim_\d+$/)]);

/** A part's or the result's column name, parsed against the fixed forms above before it is injected. */
export function aliasSql(name: string): SQLTaggedExpression {
  return SQL.Unsafe(ColumnAliasSchema.parse(name));
}

export function dimensionAliases(plan: QueryPlan): SQLTaggedExpression[] {
  return plan.dimensions.map((dimension) => aliasSql(dimension.alias));
}

export function isSessionPageColumn(column: PlannedFilter['column']): column is SessionPageColumn {
  return column === 'entry_page' || column === 'exit_page';
}

/** Filters in the form the dashboard's filter SQL takes. */
export function toQueryFilters(filters: PlannedFilter[], idPrefix: string): QueryFilter[] {
  return filters.flatMap((filter, index) =>
    isSessionPageColumn(filter.column)
      ? []
      : [{ id: `${idPrefix}_${index}`, column: filter.column, operator: filter.operator, values: filter.values }],
  );
}

const PageColumnSchema = z.enum(['entry_page', 'exit_page']);

/**
 * Entry and exit page filters on a sessions subquery that selects the page as a string, with the same pattern and
 * `*` semantics as the other filters.
 */
export function pageFilterSql(filters: PlannedFilter[], paramPrefix: string): SQLTaggedExpression[] {
  return filters
    .filter((filter) => isSessionPageColumn(filter.column))
    .map((filter, index) => {
      const column = SQL.Unsafe(PageColumnSchema.parse(filter.column));
      const patterns = filter.values.map(filterValueToLikePattern);
      const values = SQL.StringArray({ [`${paramPrefix}_${index}`]: patterns });
      return (
        matchAnyValueFilterSql(patterns, filter.operator, column) ??
        (filter.operator === '='
          ? safeSql`arrayExists(pattern -> ${column} ILIKE pattern, ${values})`
          : safeSql`arrayAll(pattern -> ${column} NOT ILIKE pattern, ${values})`)
      );
    });
}

export function andAll(predicates: SQLTaggedExpression[]): SQLTaggedExpression {
  return SQL.AND(predicates.length > 0 ? predicates : [safeSql`1=1`]);
}
