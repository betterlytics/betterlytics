import { safeSql, type SQLTaggedExpression } from './safe-sql';

/**
 * The engaged-session rule: more than one pageview in the session. Pass the session's total
 * pageview column when it comes from a join, e.g. `st.pageview_count`.
 */
export function isEngagedSession(pageviewCount: SQLTaggedExpression = safeSql`pageview_count`) {
  return safeSql`${pageviewCount} > 1`;
}

const sessions = safeSql`count()`;
const sessionsWithMultiplePageViews = safeSql`countIf(${isEngagedSession()})`;
const pageviews = safeSql`sum(pageview_count)`;
const totalDuration = safeSql`sum(dateDiff('second', session_start, session_end))`;

/**
 * Session metric formulas over analytics.sessions rows, unrounded. Shared by the dashboard and the
 * MCP query_sessions tool so they cannot drift. A bounce is a session with at most one pageview,
 * an engaged session has more than one, and average visit duration divides by the engaged sessions.
 * Engagement rate is computed here rather than as 100 minus bounce rate, so it is 0 without sessions.
 */
export const SessionMetricSql = {
  sessions,
  pageviews,
  engagementRate: safeSql`if(${sessions} > 0, 100 * ${sessionsWithMultiplePageViews} / ${sessions}, 0)`,
  bounceRate: safeSql`if(${sessions} > 0, 100 * (${sessions} - ${sessionsWithMultiplePageViews}) / ${sessions}, 0)`,
  avgVisitDuration: safeSql`if(${sessionsWithMultiplePageViews} > 0, ${totalDuration} / ${sessionsWithMultiplePageViews}, 0)`,
  pagesPerSession: safeSql`if(${sessions} > 0, ${pageviews} / ${sessions}, 0)`,
} as const;
