/**
 * Where a field's value lives: on each event, on the session (what brought it, where it started and ended), or the
 * same on both tables.
 */
export type FieldScope = 'event' | 'session' | 'either';

export const METRIC_KEYS = [
  'visitors',
  'sessions',
  'pageviews',
  'custom_events',
  'outbound_clicks',
  'avg_scroll_depth',
  'avg_time_on_page',
  'bounce_rate',
  'avg_session_duration',
  'pages_per_session',
] as const;
export type MetricKey = (typeof METRIC_KEYS)[number];

type MetricDefinition = {
  key: MetricKey;
  scope: FieldScope;
  unit: string;
  description: string;
  /** Averages per page, so the query needs page as a dimension or a filter. */
  perPage?: boolean;
};

export const METRICS = [
  {
    key: 'visitors',
    scope: 'either',
    unit: 'count',
    description:
      'Unique visitors of the sessions that started in the range. The visitor id rotates daily. In a time series each visitor counts only in the bucket of their first session, so the buckets add up to the total.',
  },
  {
    key: 'sessions',
    scope: 'either',
    unit: 'count',
    description: 'Sessions that started in the range. A session ends after 30 minutes without activity.',
  },
  { key: 'pageviews', scope: 'event', unit: 'count', description: 'Pageviews in the range.' },
  { key: 'custom_events', scope: 'event', unit: 'count', description: 'Custom events in the range.' },
  { key: 'outbound_clicks', scope: 'event', unit: 'count', description: 'Clicks on links to other sites.' },
  {
    key: 'avg_scroll_depth',
    scope: 'event',
    unit: 'percent (0 to 100)',
    description:
      "Average of each session's deepest scroll on the page, or `null` when no scroll was measured. Needs `page` as a dimension or a filter.",
    perPage: true,
  },
  {
    key: 'avg_time_on_page',
    scope: 'event',
    unit: 'seconds',
    description:
      'Average active seconds on the page per session, while the tab has focus, or `null` when no time was measured. Needs `page` as a dimension or a filter.',
    perPage: true,
  },
  {
    key: 'bounce_rate',
    scope: 'session',
    unit: 'percent (0 to 100)',
    description: 'Share of sessions with at most one pageview, or `null` without sessions.',
  },
  {
    key: 'avg_session_duration',
    scope: 'session',
    unit: 'seconds',
    description:
      'Average session length, first to last event: the total time of the sessions divided by the number of sessions, bounces included, or `null` without sessions. A session with a single event counts as 0 seconds.',
  },
  {
    key: 'pages_per_session',
    scope: 'session',
    unit: 'pageviews per session',
    description: 'Pageviews per session, counting every pageview of the session, or `null` without sessions.',
  },
] satisfies MetricDefinition[];

export function findMetric(key: string): MetricDefinition | undefined {
  return METRICS.find((metric) => metric.key === key);
}

export function getMetric(key: MetricKey): MetricDefinition {
  const metric = findMetric(key);
  if (!metric) throw new Error(`Unknown metric "${key}"`);
  return metric;
}
