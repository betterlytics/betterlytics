import { PROPERTY_KEY_PATTERN, type TableFilterColumn } from '@/entities/analytics/filter.entities';
import type { PropertySourceKind } from '@/entities/analytics/propertySources';
import type { SessionsTableSelectableColumn } from '@/lib/ba-session-query';
import type { FieldScope } from '@/lib/analytics-query/registry/metrics';

export const DIMENSION_KEYS = [
  'page',
  'hostname',
  'entry_page',
  'exit_page',
  'device_type',
  'browser',
  'browser_version',
  'os',
  'os_version',
  'country_code',
  'region_code',
  'city',
  'channel',
  'referrer_domain',
  'referrer_url',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'event_name',
  'outbound_link',
] as const;
export type DimensionKey = (typeof DIMENSION_KEYS)[number];

export type DimensionGroup = 'Page' | 'Device' | 'Geography' | 'Source' | 'UTM' | 'Event' | 'Properties';

/** analytics.events columns a dimension reads. */
export const EVENT_DIMENSION_COLUMNS = [
  'url',
  'domain',
  'device_type',
  'browser',
  'browser_version',
  'os',
  'os_version',
  'country_code',
  'subdivision_code',
  'city',
  'custom_event_name',
  'outbound_link_url',
] as const;
type EventDimensionColumn = (typeof EVENT_DIMENSION_COLUMNS)[number];

export type SessionPageColumn = 'entry_page' | 'exit_page';

type DimensionDefinition = {
  key: DimensionKey;
  scope: FieldScope;
  group: DimensionGroup;
  description: string;
  /** Set when analytics.events can group by it: event and either scope. */
  eventColumn?: EventDimensionColumn;
  /** Set when analytics.sessions can group by it: session and either scope. */
  sessionColumn?: SessionsTableSelectableColumn;
  /** The dashboard filter column a filter on it becomes. */
  filterColumn: TableFilterColumn | SessionPageColumn;
  /** Only one kind of event has it, so a breakdown leaves out the events without it instead of reading them as null. */
  oneKindOfEvent?: boolean;
};

const SESSION_UTM = (part: string) => `UTM ${part} of the session's first event.`;

export const DIMENSIONS = [
  {
    key: 'page',
    scope: 'event',
    group: 'Page',
    description:
      'Path of the page, without host or query, e.g. `/blog/post`. Custom events and outbound clicks carry the page they happened on.',
    eventColumn: 'url',
    filterColumn: 'url',
  },
  {
    key: 'hostname',
    scope: 'event',
    group: 'Page',
    description: 'Host of the page, e.g. `www.example.com`; `unknown` for an IP address or a local file.',
    eventColumn: 'domain',
    filterColumn: 'domain',
  },
  {
    key: 'entry_page',
    scope: 'session',
    group: 'Page',
    description: "Path of the session's first pageview, e.g. `/pricing`, or `null` without one.",
    sessionColumn: 'entry_page',
    filterColumn: 'entry_page',
  },
  {
    key: 'exit_page',
    scope: 'session',
    group: 'Page',
    description: "Path of the session's last pageview, or `null` without one.",
    sessionColumn: 'exit_page',
    filterColumn: 'exit_page',
  },
  {
    key: 'device_type',
    scope: 'either',
    group: 'Device',
    description: '`mobile`, `tablet`, `laptop` or `desktop`, from the screen width; `unknown` without one.',
    eventColumn: 'device_type',
    sessionColumn: 'device_type',
    filterColumn: 'device_type',
  },
  {
    key: 'browser',
    scope: 'either',
    group: 'Device',
    description: "Browser name, e.g. `Chrome` or `Safari`; `Other` when it isn't recognized.",
    eventColumn: 'browser',
    sessionColumn: 'browser',
    filterColumn: 'browser',
  },
  {
    key: 'browser_version',
    scope: 'either',
    group: 'Device',
    description: 'Browser major version, e.g. `120`.',
    eventColumn: 'browser_version',
    sessionColumn: 'browser_version',
    filterColumn: 'browser_version',
  },
  {
    key: 'os',
    scope: 'either',
    group: 'Device',
    description: "Operating system, e.g. `iOS` or `Windows`; `Other` when it isn't recognized.",
    eventColumn: 'os',
    sessionColumn: 'os',
    filterColumn: 'os',
  },
  {
    key: 'os_version',
    scope: 'either',
    group: 'Device',
    description: 'Operating system major version, e.g. `17`.',
    eventColumn: 'os_version',
    sessionColumn: 'os_version',
    filterColumn: 'os_version',
  },
  {
    key: 'country_code',
    scope: 'either',
    group: 'Geography',
    description: 'ISO 3166-1 alpha-2 country code, e.g. `DE`.',
    eventColumn: 'country_code',
    sessionColumn: 'country_code',
    filterColumn: 'country_code',
  },
  {
    key: 'region_code',
    scope: 'either',
    group: 'Geography',
    description: 'ISO 3166-2 region code, e.g. `US-CA`.',
    eventColumn: 'subdivision_code',
    sessionColumn: 'subdivision_code',
    filterColumn: 'subdivision_code',
  },
  {
    key: 'city',
    scope: 'either',
    group: 'Geography',
    description: 'City name in English.',
    eventColumn: 'city',
    sessionColumn: 'city',
    filterColumn: 'city',
  },
  {
    key: 'channel',
    scope: 'session',
    group: 'Source',
    description:
      'Kind of source that brought the session: `search`, `social`, `ai`, `email`, `direct`, `other` or `internal`.',
    sessionColumn: 'referrer_source_effective',
    filterColumn: 'referrer_source',
  },
  {
    key: 'referrer_domain',
    scope: 'session',
    group: 'Source',
    description: 'Domain of the site that brought the session, e.g. `google.com`.',
    sessionColumn: 'referrer_source_name',
    filterColumn: 'referrer_source_name',
  },
  {
    key: 'referrer_url',
    scope: 'session',
    group: 'Source',
    description:
      'Page that brought the session, as host and path without protocol, www or query, e.g. `news.ycombinator.com/item`.',
    sessionColumn: 'referrer_url',
    filterColumn: 'referrer_url',
  },
  {
    key: 'utm_source',
    scope: 'session',
    group: 'UTM',
    description: SESSION_UTM('source'),
    sessionColumn: 'utm_source',
    filterColumn: 'utm_source',
  },
  {
    key: 'utm_medium',
    scope: 'session',
    group: 'UTM',
    description: SESSION_UTM('medium'),
    sessionColumn: 'utm_medium',
    filterColumn: 'utm_medium',
  },
  {
    key: 'utm_campaign',
    scope: 'session',
    group: 'UTM',
    description: SESSION_UTM('campaign'),
    sessionColumn: 'utm_campaign',
    filterColumn: 'utm_campaign',
  },
  {
    key: 'utm_term',
    scope: 'session',
    group: 'UTM',
    description: SESSION_UTM('term'),
    sessionColumn: 'utm_term',
    filterColumn: 'utm_term',
  },
  {
    key: 'utm_content',
    scope: 'session',
    group: 'UTM',
    description: SESSION_UTM('content'),
    sessionColumn: 'utm_content',
    filterColumn: 'utm_content',
  },
  {
    key: 'event_name',
    scope: 'event',
    group: 'Event',
    description: 'Name of a custom event, e.g. `signup`. A breakdown leaves out every other event.',
    eventColumn: 'custom_event_name',
    filterColumn: 'custom_event_name',
    oneKindOfEvent: true,
  },
  {
    key: 'outbound_link',
    scope: 'event',
    group: 'Event',
    description:
      'Destination of an outbound click, as host and path without protocol, e.g. `checkout.stripe.com/pay`. A breakdown leaves out every other event.',
    eventColumn: 'outbound_link_url',
    filterColumn: 'outbound_link_url',
    oneKindOfEvent: true,
  },
] satisfies DimensionDefinition[];

/** The property dimension forms, as a prefix and the dashboard property source behind it. */
export const PROPERTY_DIMENSIONS = [
  {
    prefix: 'event_property.',
    source: 'cep',
    description:
      'A property sent with a custom event, e.g. `event_property.currency`. Pair it with an `event_name` filter. A breakdown leaves out the events without it.',
    oneKindOfEvent: true,
  },
  {
    prefix: 'global_property.',
    source: 'gp',
    description:
      'A global property the event carried, e.g. `global_property.plan`. As a filter on session metrics: sessions where any event carried it.',
    oneKindOfEvent: false,
  },
] as const satisfies readonly {
  prefix: string;
  source: PropertySourceKind;
  description: string;
  oneKindOfEvent: boolean;
}[];

export type PropertyDimensionName = `${(typeof PROPERTY_DIMENSIONS)[number]['prefix']}${string}`;
export type DimensionName = DimensionKey | PropertyDimensionName;

export type ParsedDimension =
  | { kind: 'fixed'; definition: DimensionDefinition }
  | { kind: 'property'; source: PropertySourceKind; key: string; scope: 'event'; oneKindOfEvent: boolean };

/** A dimension name as a fixed dimension or a property, or undefined when it is neither. */
export function parseDimension(name: string): ParsedDimension | undefined {
  const definition = DIMENSIONS.find((dimension) => dimension.key === name);
  if (definition) return { kind: 'fixed', definition };
  const property = PROPERTY_DIMENSIONS.find(({ prefix }) => name.startsWith(prefix));
  if (!property) return undefined;
  const { source, oneKindOfEvent } = property;
  const key = name.slice(property.prefix.length);
  return PROPERTY_KEY_PATTERN.test(key)
    ? { kind: 'property', source, key, scope: 'event', oneKindOfEvent }
    : undefined;
}

export function isDimensionName(name: string): name is DimensionName {
  return parseDimension(name) !== undefined;
}

export function dimensionScope(parsed: ParsedDimension): FieldScope {
  return parsed.kind === 'fixed' ? parsed.definition.scope : parsed.scope;
}

/** Whether a breakdown leaves out the events without a value; every other dimension reads null for them. */
export function leavesOutUnset(parsed: ParsedDimension): boolean {
  const { oneKindOfEvent = false } = parsed.kind === 'fixed' ? parsed.definition : parsed;
  return oneKindOfEvent;
}
