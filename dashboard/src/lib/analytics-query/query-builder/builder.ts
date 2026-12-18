import { safeSql, SQL, type SQLTaggedExpression } from '@/lib/safe-sql';
import { resolveTimeRange, type ResolvedTimeRange } from '@/lib/analytics-query/resolveTimeRange';
import type { QueryPlan } from '@/lib/analytics-query/planner';
import { buildEventPart } from '@/lib/analytics-query/query-builder/eventPart';
import { buildSessionPart } from '@/lib/analytics-query/query-builder/sessionPart';
import { aliasSql, dimensionAliases, type PartContext } from '@/lib/analytics-query/query-builder/sql';
import { bucketFillSql, bucketOutputSql } from '@/lib/analytics-query/query-builder/buckets';
import type { GranularityRangeValues } from '@/utils/granularityRanges';

export type BuiltQuery = {
  taggedSql: string;
  taggedParams: Record<string, unknown>;
  /** The range the query reads. */
  range: ResolvedTimeRange;
  /** The bucket size of a time series, after the range rules; undefined for an aggregate. */
  granularity?: GranularityRangeValues;
};

/**
 * One query for the whole plan. Each part answers its own metrics; the parts are joined on the date and the
 * dimensions, so a row missing from one part reads 0 for that part's metrics.
 */
export function buildAnalyticsQuery(plan: QueryPlan, siteId: string): BuiltQuery {
  const range = resolveTimeRange(plan);
  const ctx: PartContext = {
    siteId,
    startDateTime: range.startDateTime,
    endDateTime: range.endDateTime,
    timezone: plan.timezone,
    granularity: plan.granularity ? range.granularity : undefined,
  };

  const parts = plan.parts.map((part) =>
    part.table === 'events' ? buildEventPart(part, plan, ctx) : buildSessionPart(part, plan, ctx),
  );
  const keys = [...(ctx.granularity ? [safeSql`date`] : []), ...dimensionAliases(plan)];
  const source = parts
    .map((part, index) => safeSql`(${part}) AS ${SQL.Unsafe(`part_${index}`)}`)
    .reduce((joined, part) =>
      keys.length > 0
        ? safeSql`${joined} FULL OUTER JOIN ${part} USING (${SQL.SEPARATOR(keys)})`
        : safeSql`${joined} CROSS JOIN ${part}`,
    );

  const columns = [...keys, ...plan.metrics.map(aliasSql)];
  const limit = SQL.UInt32({ limit: plan.limit });

  if (!ctx.granularity) {
    const direction = plan.order === 'asc' ? safeSql`ASC` : safeSql`DESC`;
    const query = safeSql`
      SELECT ${SQL.SEPARATOR(columns)}
      FROM ${source}
      ORDER BY ${aliasSql(plan.orderBy)} ${direction}
      LIMIT ${limit}
    `;
    return { taggedSql: query.taggedSql, taggedParams: query.taggedParams, range };
  }

  // Zero-filled rows would carry an empty dimension value, so only plain series are filled.
  const dateFill: SQLTaggedExpression =
    plan.dimensions.length === 0
      ? bucketFillSql(ctx.granularity, ctx.timezone, ctx.startDateTime, ctx.endDateTime)
      : safeSql``;
  const query = bucketOutputSql(
    ctx.granularity,
    safeSql`
      SELECT ${SQL.SEPARATOR(columns)}
      FROM ${source}
      ORDER BY date ASC ${dateFill}
      LIMIT ${limit}
    `,
  );
  return { taggedSql: query.taggedSql, taggedParams: query.taggedParams, range, granularity: ctx.granularity };
}
