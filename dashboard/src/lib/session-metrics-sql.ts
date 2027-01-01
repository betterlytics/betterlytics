import { safeSql } from './safe-sql';

const sessions = safeSql`count()`;
const sessionsWithMultiplePageViews = safeSql`countIf(pageview_count > 1)`;
const pageviews = safeSql`sum(pageview_count)`;
const totalDuration = safeSql`sum(dateDiff('second', session_start, session_end))`;

const bounceRate = safeSql`100 * (${sessions} - ${sessionsWithMultiplePageViews}) / ${sessions}`;
const avgVisitDuration = safeSql`${totalDuration} / ${sessions}`;
const pagesPerSession = safeSql`${pageviews} / ${sessions}`;

/**
 * Session metric formulas over analytics.sessions rows, unrounded. A bounce is a session with at most one pageview,
 * and average visit duration divides the time of all sessions by all sessions, bounces included. Without sessions
 * they read 0, as the Overview shows them.
 */
export const SessionMetricSql = {
  sessions,
  pageviews,
  bounceRate: safeSql`if(${sessions} > 0, ${bounceRate}, 0)`,
  avgVisitDuration: safeSql`if(${sessions} > 0, ${avgVisitDuration}, 0)`,
  pagesPerSession: safeSql`if(${sessions} > 0, ${pagesPerSession}, 0)`,
} as const;

/** The same formulas for the stats API and MCP query: NULL without sessions, because nothing was measured. */
export const NullableSessionMetricSql = {
  bounceRate: safeSql`if(${sessions} > 0, ${bounceRate}, NULL)`,
  avgVisitDuration: safeSql`if(${sessions} > 0, ${avgVisitDuration}, NULL)`,
  pagesPerSession: safeSql`if(${sessions} > 0, ${pagesPerSession}, NULL)`,
} as const;
