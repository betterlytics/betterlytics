import { describe, it, expect } from 'vitest';
import { NullableSessionMetricSql, SessionMetricSql } from '@/lib/session-metrics-sql';

describe('session metric formulas', () => {
  it('read 0 without sessions on the Overview', () => {
    expect(SessionMetricSql.bounceRate.taggedSql).toBe(
      'if(count() > 0, 100 * (count() - countIf(pageview_count > 1)) / count(), 0)',
    );
    expect(SessionMetricSql.avgVisitDuration.taggedSql).toBe(
      "if(count() > 0, sum(dateDiff('second', session_start, session_end)) / count(), 0)",
    );
    expect(SessionMetricSql.pagesPerSession.taggedSql).toBe('if(count() > 0, sum(pageview_count) / count(), 0)');
  });

  it('read NULL without sessions in the API, and are the same otherwise', () => {
    const { bounceRate, avgVisitDuration, pagesPerSession } = NullableSessionMetricSql;

    expect(bounceRate.taggedSql).toBe(SessionMetricSql.bounceRate.taggedSql.replace(/, 0\)$/, ', NULL)'));
    expect(avgVisitDuration.taggedSql).toBe(
      SessionMetricSql.avgVisitDuration.taggedSql.replace(/, 0\)$/, ', NULL)'),
    );
    expect(pagesPerSession.taggedSql).toBe(
      SessionMetricSql.pagesPerSession.taggedSql.replace(/, 0\)$/, ', NULL)'),
    );
  });
});
