import { safeSql, type SQLTaggedExpression } from '@/lib/safe-sql';
import { RevenueMetricSql } from '@/lib/revenue-sql';

export const REVENUE_METRIC_KEYS = [
  'net_revenue',
  'gross_revenue',
  'refunds',
  'payments',
  'new_customers',
  'average_payment',
  'revenue_per_visit',
] as const;
export type RevenueMetricKey = (typeof REVENUE_METRIC_KEYS)[number];

type RevenueMetricDefinition = {
  key: RevenueMetricKey;
  unit: string;
  description: string;
  /** Over the payments. Null for revenue_per_visit, which the builder divides by the visits. */
  expression: SQLTaggedExpression | null;
};

const MONEY = 'money in the currency of the answer (two decimals)';

export const REVENUE_METRICS = [
  {
    key: 'net_revenue',
    unit: MONEY,
    description:
      'What customers paid minus refunds and disputes, tax included. The number the dashboard shows as revenue.',
    expression: safeSql`round(${RevenueMetricSql.netRevenue}, 2) AS net_revenue`,
  },
  {
    key: 'gross_revenue',
    unit: MONEY,
    description: 'What customers paid, before refunds and disputes.',
    expression: safeSql`round(${RevenueMetricSql.grossRevenue}, 2) AS gross_revenue`,
  },
  {
    key: 'refunds',
    unit: `${MONEY}, negative`,
    description: 'Refunds and disputes, on the day they happened.',
    expression: safeSql`round(${RevenueMetricSql.refunds}, 2) AS refunds`,
  },
  {
    key: 'payments',
    unit: 'count',
    description: 'Payments of any kind, renewals included.',
    expression: safeSql`${RevenueMetricSql.payments} AS payments`,
  },
  {
    key: 'new_customers',
    unit: 'count',
    description:
      'Customers who paid for the first time. Someone on a free trial counts once the first payment is made. Payments without a customer record each count as a new customer.',
    expression: safeSql`${RevenueMetricSql.newCustomers} AS new_customers`,
  },
  {
    key: 'average_payment',
    unit: MONEY,
    description: 'Gross revenue divided by payments.',
    expression: safeSql`round(${RevenueMetricSql.averagePayment}, 2) AS average_payment`,
  },
  {
    key: 'revenue_per_visit',
    unit: 'money in the currency of the answer (four decimals)',
    description:
      'Net revenue without renewals and plan changes, divided by the visits (sessions) that started in the range. Null where there were no visits. Not available by billing or provider, because visits have neither.',
    expression: null,
  },
] satisfies RevenueMetricDefinition[];

export function getRevenueMetricByKey(key: string): RevenueMetricDefinition | undefined {
  return REVENUE_METRICS.find((m) => m.key === key);
}
