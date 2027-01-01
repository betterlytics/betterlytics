import type { FilterOperator } from '@/entities/analytics/filter.entities';
import { PROPERTY_SOURCES } from '@/entities/analytics/propertySources';
import type { QueryFilterOperator } from '@/entities/analytics/query.entities';
import { METRIC_KEYS, type MetricKey } from '@/lib/analytics-query/registry/metrics';
import {
  DIMENSION_KEYS,
  PROPERTY_DIMENSIONS,
  isDimensionName,
  type DimensionKey,
} from '@/lib/analytics-query/registry/dimensions';
import type { QueryPreset } from '@/lib/analytics-query/registry/timeRanges';

// Names MCP query and query_sessions took before the stats API. MCP still takes them, as the names they map to.

export const DEPRECATED_METRICS = { avg_visit_duration: 'avg_session_duration' } as const satisfies Record<
  string,
  MetricKey
>;

export const DEPRECATED_DIMENSIONS = {
  url: 'page',
  domain: 'hostname',
  subdivision_code: 'region_code',
  referrer_source: 'channel',
  referrer_source_name: 'referrer_domain',
  custom_event_name: 'event_name',
  outbound_link_url: 'outbound_link',
} as const satisfies Record<string, DimensionKey>;

/** The dashboard's property prefixes, cep. and gp., mapped to the property dimension prefixes. */
export const DEPRECATED_PROPERTY_PREFIXES = Object.fromEntries(
  PROPERTY_DIMENSIONS.map(({ prefix, source }) => [PROPERTY_SOURCES[source].prefix, prefix]),
) as Record<string, string>;

export const DEPRECATED_OPERATORS = { '=': 'is', '!=': 'is_not' } as const satisfies Record<
  FilterOperator,
  QueryFilterOperator
>;

export const DEPRECATED_TIME_RANGES = { realtime: '30m', '1y': '365d' } as const satisfies Record<
  string,
  QueryPreset
>;

/** Names that are gone, with what to send instead. */
export const REMOVED_NAMES: Record<string, string> = {
  event_type:
    'event_type was removed. Count one kind of event with pageviews, custom_events or outbound_clicks; to keep only custom events or outbound clicks, filter event_name or outbound_link with ["*"].',
  referrer_search_term:
    'referrer_search_term was removed: search engines no longer send the search term. Use referrer_domain.',
};

// Own keys only, so a name like "constructor" finds nothing on Object.prototype
function lookup(record: Record<string, string>, name: string): string | undefined {
  return Object.hasOwn(record, name) ? record[name] : undefined;
}

export function currentMetricName(name: string): string {
  return lookup(DEPRECATED_METRICS, name) ?? name;
}

export function currentTimeRange(name: string): string {
  return lookup(DEPRECATED_TIME_RANGES, name) ?? name;
}

export function currentDimensionName(name: string): string {
  const renamed = lookup(DEPRECATED_DIMENSIONS, name);
  if (renamed) return renamed;
  const prefix = Object.keys(DEPRECATED_PROPERTY_PREFIXES).find((old) => name.startsWith(old));
  return prefix ? `${DEPRECATED_PROPERTY_PREFIXES[prefix]}${name.slice(prefix.length)}` : name;
}

export function unknownMetricMessage(name: string): string {
  const current = currentMetricName(name);
  if (current !== name) return `Unknown metric "${name}". Use "${current}".`;
  return `Unknown metric "${name}". Use one of: ${METRIC_KEYS.join(', ')}`;
}

export function unknownDimensionMessage(name: string): string {
  const removed = lookup(REMOVED_NAMES, name);
  if (removed) return removed;
  const current = currentDimensionName(name);
  if (current !== name && isDimensionName(current)) return `Unknown dimension "${name}". Use "${current}".`;
  const properties = PROPERTY_DIMENSIONS.map(({ prefix }) => `${prefix}<key>`).join(' or ');
  return `Unknown dimension "${name}". Use one of: ${DIMENSION_KEYS.join(', ')}, or ${properties}`;
}
