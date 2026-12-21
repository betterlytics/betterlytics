import { safeSql, SQL, type SQLTaggedExpression } from '@/lib/safe-sql';
import { resolveQueryRange, type QueryRange } from '@/lib/analytics-query/queryRange';
import type { QueryPlan } from '@/lib/analytics-query/planner';
import { buildEventPart } from '@/lib/analytics-query/query-builder/eventPart';
import { buildSessionPart } from '@/lib/analytics-query/query-builder/sessionPart';
import { aliasSql, dimensionAliases, type PartContext } from '@/lib/analytics-query/query-builder/sql';
import { bucketFillSql, bucketOutputSql } from '@/lib/analytics-query/query-builder/buckets';
import type { QueryGranularity } from '@/entities/analytics/query.entities';
import { toDateTimeString } from '@/utils/dateFormatters';

export type BuiltQuery = {
  taggedSql: string;
  taggedParams: Record<string, unknown>;
  /** The range the query reads. */
  range: QueryRange;
  /** The bucket size of a time series; undefined for an aggregate. */
  granularity?: QueryGranularity;
};

/**
 * One query for the whole plan. Each part answers its own metrics, and the parts are joined on the date and the
 * dimensions. A row missing from one part, and a filled bucket, read 0 for a count and NULL for a rate or an average:
 * ClickHouse adds a column's default, and only the rates and averages are Nullable.
 */
export function buildAnalyticsQuery(plan: QueryPlan, siteId: string): BuiltQuery {
  const range = resolveQueryRange(plan);
  const ctx: PartContext = {
    siteId,
    startDateTime: range.startDateTime,
    endDateTime: range.endDateTime,
    timezone: plan.timezone,
    granularity: plan.granularity,
  };

  const parts = plan.parts.map((part) =>
    part.table === 'events' ? buildEventPart(part, plan, ctx) : buildSessionPart(part, plan, ctx),
  );
  const date = ctx.granularity ? [safeSql`date`] : [];
  const dimensions = dimensionAliases(plan);
  const keys = [...date, ...dimensions];
  const source = parts
    .map((part, index) => safeSql`(${part}) AS ${SQL.Unsafe(`part_${index}`)}`)
    .reduce((joined, part) =>
      keys.length > 0
        ? safeSql`${joined} FULL OUTER JOIN ${part} USING (${SQL.SEPARATOR(keys)})`
        : safeSql`${joined} CROSS JOIN ${part}`,
    );

  // Both tables store an unset value as '', which the parts are joined on. NULL sorts last in either direction.
  const dimensionColumns = dimensions.map((alias) => safeSql`nullIf(${alias}, '') AS ${alias}`);
  const columns = [...date, ...dimensionColumns, ...plan.metrics.map(aliasSql)];
  // The row past the limit only tells the repository that more rows follow
  const page = safeSql`LIMIT ${SQL.UInt32({ limit: plan.limit + 1 })} OFFSET ${SQL.UInt64({ offset: plan.offset })}`;
  // The dimensions break ties in the sort, so consecutive pages neither repeat nor skip a row
  const tieBreakers = plan.dimensions
    .filter((dimension) => dimension.alias !== plan.orderBy)
    .map((dimension) => safeSql`${aliasSql(dimension.alias)} ASC`);

  if (!ctx.granularity) {
    const direction = plan.order === 'asc' ? safeSql`ASC` : safeSql`DESC`;
    const query = safeSql`
      SELECT ${SQL.SEPARATOR(columns)}
      FROM ${source}
      ORDER BY ${SQL.SEPARATOR([safeSql`${aliasSql(plan.orderBy)} ${direction}`, ...tieBreakers])}
      ${page}
    `;
    return { taggedSql: query.taggedSql, taggedParams: query.taggedParams, range };
  }

  // The fill stops with the bucket of now, so time that hasn't happened gets no rows. A range that starts after now
  // has nothing to fill, and filled rows would pass for a breakdown's null row, so only plain series are filled.
  const until = Math.min(range.end.getTime(), Date.now());
  const dateOrder: SQLTaggedExpression =
    plan.dimensions.length === 0 && until >= range.start.getTime()
      ? safeSql`date ASC ${bucketFillSql(ctx.granularity, ctx, toDateTimeString(new Date(until)))}`
      : safeSql`date ASC`;
  const query = bucketOutputSql(
    ctx.granularity,
    ctx,
    safeSql`
      SELECT ${SQL.SEPARATOR(columns)}
      FROM ${source}
      ORDER BY ${SQL.SEPARATOR([dateOrder, ...tieBreakers])}
      ${page}
    `,
  );
  return { taggedSql: query.taggedSql, taggedParams: query.taggedParams, range, granularity: ctx.granularity };
}
