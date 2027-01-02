import { z } from 'zod';
import { Currency as PrismaCurrency } from '@prisma/client';
import { addMonths, startOfDay } from 'date-fns';
import {
  BILLING_INTERVALS,
  PLAN_IDS,
  currentPlanId,
  freeSubscriptionDefaults,
  selfHostedPlan,
} from '@/lib/billing/catalog';

export const PlanIdSchema = z.preprocess(
  (id) => (typeof id === 'string' ? currentPlanId(id) : id),
  z.enum(PLAN_IDS),
);
export const CurrencySchema = z.nativeEnum(PrismaCurrency).default('USD');
export const BillingIntervalSchema = z.enum(BILLING_INTERVALS);
export const PaymentStatusSchema = z.enum(['paid', 'pending', 'failed', 'refunded', 'past-due']);

export function buildFreeSubscription() {
  const currentPeriodStart = startOfDay(new Date());
  const currentPeriodEnd = addMonths(currentPeriodStart, 1);
  return {
    ...freeSubscriptionDefaults(),
    currentPeriodStart,
    currentPeriodEnd,
  };
}

export function buildSelfHostedBillingData(): UserBillingData {
  const now = startOfDay(new Date());
  const periodEnd = addMonths(now, 12);

  return {
    isExistingPaidSubscriber: true,
    subscription: {
      planId: selfHostedPlan().id,
      eventLimit: 999_999_999,
      price: 0,
      billingInterval: 'month' as const,
      currency: PrismaCurrency.USD,
      currencyLocked: true,
      status: 'active' as const,
      cancelAtPeriodEnd: false,
      currentPeriodEnd: periodEnd,
      discountPercentOff: null,
      discountEndsAt: null,
    },
    usage: {
      current: 0,
      limit: 999_999_999,
      remaining: 999_999_999,
      isOverLimit: false,
      usagePercentage: 0,
      daysUntilReset: 365,
      usagePeriod: {
        start: now,
        end: periodEnd,
      },
    },
  };
}

export const SubscriptionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  planId: PlanIdSchema,
  eventLimit: z.number(),
  price: z.number(),
  billingInterval: BillingIntervalSchema,
  currency: CurrencySchema,
  currencyLocked: z.boolean(),
  currentPeriodStart: z.date(),
  currentPeriodEnd: z.date(),
  quotaExceededDate: z.date().nullable(),
  status: z.string(),
  cancelAtPeriodEnd: z.boolean(),
  paymentCustomerId: z.string().nullable(),
  paymentSubscriptionId: z.string().nullable(),
  paymentPriceId: z.string().nullable(),
  discountPercentOff: z.number().nullable(),
  discountEndsAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const UpsertSubscriptionSchema = z.object({
  userId: z.string(),
  planId: PlanIdSchema,
  status: z.string(),
  eventLimit: z.number(),
  price: z.number(),
  billingInterval: BillingIntervalSchema,
  currency: CurrencySchema,
  currencyLocked: z.boolean().optional(),
  cancelAtPeriodEnd: z.boolean().default(false),
  currentPeriodStart: z.date(),
  currentPeriodEnd: z.date(),
  paymentCustomerId: z.string().nullish(),
  paymentSubscriptionId: z.string().nullish(),
  paymentPriceId: z.string().nullish(),
  discountPercentOff: z.number().nullish(),
  discountEndsAt: z.date().nullish(),
});

export const UsageDataSchema = z.object({
  current: z.number(),
  limit: z.number(),
  remaining: z.number(),
  isOverLimit: z.boolean(),
  usagePercentage: z.number(),
  daysUntilReset: z.number(),
  usagePeriod: z.object({
    start: z.date(),
    end: z.date(),
  }),
});

export const EventCountResultSchema = z.object({
  total: z.number(),
});

export const DailySiteUsageSchema = z
  .object({
    site_id: z.string(),
    date: z.string(),
    total: z.coerce.number(),
  })
  .transform((row) => ({
    siteId: row.site_id,
    date: row.date,
    total: row.total,
  }));

/** Mirrors the whitelist baked into the analytics.usage_daily materialized view. */
export const BILLABLE_EVENT_TYPES = ['pageview', 'custom', 'outbound_link', 'cwv', 'client_error'] as const;

export const UsageBreakdownRowSchema = z
  .object({
    site_id: z.string(),
    event_type: z.string(),
    total: z.coerce.number(),
  })
  .transform((row) => ({
    siteId: row.site_id,
    eventType: row.event_type,
    total: row.total,
  }));

export const UsageByEventTypeSchema = z.object({
  eventType: z.string(),
  total: z.number(),
  percentageOfLimit: z.number(),
});

export const UsageBySiteSchema = z.object({
  siteId: z.string(),
  domain: z.string(),
  total: z.number(),
  percentageOfLimit: z.number(),
});

export const UsageBreakdownSchema = z.object({
  total: z.number(),
  byEventType: z.array(UsageByEventTypeSchema),
  bySite: z.array(UsageBySiteSchema),
});

export const SubscriptionWithOwnedSitesSchema = z.object({
  userId: z.string(),
  userEmail: z.string(),
  userName: z.string().nullable(),
  planId: PlanIdSchema,
  eventLimit: z.number(),
  billingInterval: BillingIntervalSchema,
  currentPeriodStart: z.date(),
  currentPeriodEnd: z.date(),
  paymentSubscriptionId: z.string().nullable(),
  siteIds: z.array(z.string()),
});

export const SubscriptionEndingSoonCandidateSchema = z.object({
  userId: z.string(),
  userEmail: z.string(),
  userName: z.string().nullable(),
  planId: PlanIdSchema,
  currentPeriodEnd: z.date(),
});

export const SubscriptionRenewingSoonSchema = z.object({
  userId: z.string(),
  userEmail: z.string(),
  userName: z.string().nullable(),
  planId: PlanIdSchema,
  price: z.number(),
  currency: CurrencySchema,
  currentPeriodEnd: z.date(),
  discountPercentOff: z.number().nullable(),
  discountEndsAt: z.date().nullable(),
});

export const SubscriptionChangePreviewLineSchema = z.object({
  description: z.string().nullable(),
  amount: z.number(),
  proration: z.boolean(),
  newPeriod: z.boolean(),
});

export const SubscriptionChangePreviewSchema = z.object({
  amountDue: z.number(),
  total: z.number(),
  currency: z.string(),
  nextRenewalAmount: z.number(),
  nextRenewalDate: z.date(),
  appliedBalance: z.number(),
  discountAmount: z.number(),
  lines: z.array(SubscriptionChangePreviewLineSchema),
  discount: z.object({ percentOff: z.number(), endsAt: z.date().nullable() }).nullable(),
  interval: BillingIntervalSchema,
  changesInterval: z.boolean(),
});

export const InvoiceStatusSchema = z.enum(['draft', 'open', 'paid', 'uncollectible', 'void']);

export const UserInvoiceSchema = z.object({
  id: z.string(),
  number: z.string().nullable(),
  created: z.date(),
  total: z.number(),
  currency: z.string(),
  status: InvoiceStatusSchema.nullable(),
  hostedInvoiceUrl: z.string().nullable(),
  invoicePdf: z.string().nullable(),
});

export const UserBillingDataSchema = z.object({
  subscription: z.object({
    planId: PlanIdSchema,
    eventLimit: z.number(),
    price: z.number(),
    billingInterval: BillingIntervalSchema,
    currency: CurrencySchema,
    currencyLocked: z.boolean(),
    currentPeriodEnd: z.date(),
    status: z.string(),
    cancelAtPeriodEnd: z.boolean(),
    discountPercentOff: z.number().nullable().default(null),
    discountEndsAt: z.date().nullable().default(null),
  }),
  usage: UsageDataSchema,
  isExistingPaidSubscriber: z.boolean(),
});

export type Currency = z.infer<typeof CurrencySchema>;
export type Subscription = z.infer<typeof SubscriptionSchema>;
export type UpsertSubscriptionData = z.infer<typeof UpsertSubscriptionSchema>;
export type UsageData = z.infer<typeof UsageDataSchema>;
export type EventCountResult = z.infer<typeof EventCountResultSchema>;
export type DailySiteUsage = z.infer<typeof DailySiteUsageSchema>;
export type BillableEventType = (typeof BILLABLE_EVENT_TYPES)[number];
export type UsageBreakdownRow = z.infer<typeof UsageBreakdownRowSchema>;
export type UsageBreakdown = z.infer<typeof UsageBreakdownSchema>;
export type SubscriptionWithOwnedSites = z.infer<typeof SubscriptionWithOwnedSitesSchema>;
export type SubscriptionEndingSoonCandidate = z.infer<typeof SubscriptionEndingSoonCandidateSchema>;
export type SubscriptionRenewingSoon = z.infer<typeof SubscriptionRenewingSoonSchema>;
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;
export type UserBillingData = z.infer<typeof UserBillingDataSchema>;
export type InvoiceStatus = z.infer<typeof InvoiceStatusSchema>;
export type UserInvoice = z.infer<typeof UserInvoiceSchema>;
export type SubscriptionChangePreviewLine = z.infer<typeof SubscriptionChangePreviewLineSchema>;
export type SubscriptionChangePreview = z.infer<typeof SubscriptionChangePreviewSchema>;

export type CustomerCreditBalance = {
  creditBalance: number;
  currency: string;
};
