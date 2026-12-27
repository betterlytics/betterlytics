import type { SessionsTableSelectableColumn } from '@/lib/ba-session-query';
import { getSessionDimensionByKey } from '@/mcp/registry/sessionDimensions';

/** What a payment copies from the visit it is credited to, by the same names as in query_sessions. */
export const REVENUE_VISIT_DIMENSION_KEYS = [
  'entry_page',
  'device_type',
  'browser',
  'os',
  'country_code',
  'subdivision_code',
  'city',
  'referrer_source',
  'referrer_source_name',
  'referrer_url',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
] as const;

/** What only a payment has. */
export const REVENUE_PAYMENT_DIMENSION_KEYS = ['billing', 'provider'] as const;

export const REVENUE_DIMENSION_KEYS = [
  ...REVENUE_VISIT_DIMENSION_KEYS,
  ...REVENUE_PAYMENT_DIMENSION_KEYS,
] as const;
export type RevenueDimensionKey = (typeof REVENUE_DIMENSION_KEYS)[number];

/** The value of every visit dimension for payments that no visit was found for. */
export const NOT_MATCHED = '(not matched)';

export type RevenueDimensionDefinition = { key: RevenueDimensionKey; description: string } & (
  | { of: 'visit'; column: SessionsTableSelectableColumn }
  | { of: 'payment'; column: (typeof REVENUE_PAYMENT_DIMENSION_KEYS)[number] }
);

export const REVENUE_DIMENSIONS: RevenueDimensionDefinition[] = [
  ...REVENUE_VISIT_DIMENSION_KEYS.map((key) => {
    const { column, description } = getSessionDimensionByKey(key)!;
    return { key, of: 'visit' as const, column, description };
  }),
  {
    key: 'billing',
    of: 'payment',
    column: 'billing',
    description:
      'one_time, subscription_start, renewal or plan_change. The first payment after a free trial is a renewal.',
  },
  {
    key: 'provider',
    of: 'payment',
    column: 'provider',
    description: 'The payment provider, e.g. stripe or polar',
  },
];

export function getRevenueDimensionByKey(key: string): RevenueDimensionDefinition | undefined {
  return REVENUE_DIMENSIONS.find((d) => d.key === key);
}
