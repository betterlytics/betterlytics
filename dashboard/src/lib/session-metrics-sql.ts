import { safeSql } from './safe-sql';

const sessions = safeSql`count()`;
const sessionsWithMultiplePageViews = safeSql`countIf(pageview_count > 1)`;
const pageviews = safeSql`sum(pageview_count)`;
const totalDuration = safeSql`sum(dateDiff('second', session_start, session_end))`;

/**
 * Session metric formulas over analytics.sessions rows, unrounded. Shared by the Overview and the
 * MCP query_sessions tool so the two cannot drift. A bounce is a session with at most one pageview,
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
