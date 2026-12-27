import { z } from 'zod';
import type { PaymentScope } from '@/entities/payments/paymentConnection.entities';

/** Which payments a dashboard's revenue is made of. Only getRevenueAccess() hands it out, after checking who asks. */
export type RevenueScope = {
  siteId: string;
  connections: PaymentScope[];
  /** What every amount is converted to. */
  currency: string;
  /** Without a live connection, reports show test payments and say so. */
  isTest: boolean;
};

const Amount = z.number();
const Count = z.number().int().nonnegative();

export const RevenueTotalsSchema = z.object({
  /** Payments minus refunds and disputes. */
  revenue: Amount,
  refunds: Amount,
  payments: Count,
  new_customers: Count,
  unmatched_revenue: Amount,
  unmatched_payments: Count,
  /** Credited to a visit that came without a campaign. */
  no_campaign_revenue: Amount,
  /** Payments, refunds and disputes in a currency without an exchange rate. */
  unconverted: Count,
});

export const RevenueTrendRowSchema = z.object({ date: z.string(), revenue: Amount });

const RevenueGroupSchema = z.object({
  revenue: Amount,
  new_customers: Count,
  /** Without renewals, which belong to older visits. */
  new_revenue: Amount,
});

export const RevenueBySourceRowSchema = RevenueGroupSchema.extend({
  source_type: z.string(),
  source_name: z.string(),
  source_url: z.string(),
});

export const RevenueByCampaignRowSchema = RevenueGroupSchema.extend({ campaign: z.string() });

export const CampaignVisitsRowSchema = z.object({ campaign: z.string(), visits: Count });

export const UnconvertedRevenueRowSchema = z.object({ currency: z.string(), amount: Amount });

export type RevenueTotals = z.infer<typeof RevenueTotalsSchema>;
export type RevenueTrendRow = z.infer<typeof RevenueTrendRowSchema>;
export type RevenueBySourceRow = z.infer<typeof RevenueBySourceRowSchema>;
export type RevenueByCampaignRow = z.infer<typeof RevenueByCampaignRowSchema>;
export type CampaignVisitsRow = z.infer<typeof CampaignVisitsRowSchema>;
export type UnconvertedRevenueRow = z.infer<typeof UnconvertedRevenueRowSchema>;
