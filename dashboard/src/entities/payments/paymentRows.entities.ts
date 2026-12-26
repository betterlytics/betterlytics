import { z } from 'zod';
import { BillingTypeSchema, PaymentProviderIdSchema } from '@/entities/payments/payments.entities';

// Rows of analytics.payments and analytics.payment_sources, in the tables' own names and types.
// ClickHouse times are UTC text, and 64-bit ids are text because a JavaScript number can't hold them.
const DateTimeSchema = z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
const SessionIdSchema = z.string().regex(/^\d+$/);

/** The columns a payment copies from the visit it is credited to. Reports break revenue down by them. */
export const VISIT_COLUMNS = [
  'entry_page',
  'referrer_source',
  'referrer_source_canonical',
  'referrer_source_name',
  'referrer_url',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'device_type',
  'browser',
  'os',
  'country_code',
  'subdivision_code',
  'city',
] as const;

const visitColumnFields = Object.fromEntries(VISIT_COLUMNS.map((column) => [column, z.string()])) as Record<
  (typeof VISIT_COLUMNS)[number],
  z.ZodString
>;

export const CreditedVisitSchema = z.object({
  session_id: SessionIdSchema,
  session_created_at: DateTimeSchema,
  ...visitColumnFields,
});

export const NO_VISIT: CreditedVisit = CreditedVisitSchema.parse({
  session_id: '0',
  session_created_at: '1970-01-01 00:00:00',
  ...Object.fromEntries(VISIT_COLUMNS.map((column) => [column, ''])),
});

/** Only the visit, out of a row that has more. */
export function visitOf(row: CreditedVisit): CreditedVisit {
  const columns = Object.fromEntries(VISIT_COLUMNS.map((column) => [column, row[column]]));
  return { session_id: row.session_id, session_created_at: row.session_created_at, ...columns } as CreditedVisit;
}

/** How a payment found its visit, in the order the import tries them. */
export const MatchedBySchema = z.enum([
  'none',
  'paying_visit', // its own reference
  'earlier_visit', // the paying visit was direct, so an earlier one that day gets the credit
  'subscription', // the visit behind the subscription
  'customer', // the visit behind the customer
  'original_payment', // refunds and disputes: the visit of the payment they return
]);

export const UnmatchedReasonSchema = z.enum([
  '', // it was matched
  'no_reference', // the checkout came without one: an ad blocker, missing code, or an invoice sent by hand
  'unknown_reference', // a reference that no visit of this site made
  'before_setup', // paid, or subscribed, before the provider was connected
]);

export const PaymentRowSchema = CreditedVisitSchema.extend({
  site_id: z.string(),
  connection_id: z.string(),
  provider: PaymentProviderIdSchema,
  entry_id: z.string(),
  kind: z.enum(['payment', 'refund', 'dispute']),
  occurred_at: DateTimeSchema,
  amount: z.string(),
  currency: z.string(),
  billing: BillingTypeSchema,
  is_first: z.boolean(),
  payment_id: z.string(),
  customer_id: z.string(),
  subscription_id: z.string(),
  product_ids: z.array(z.string()),
  product_names: z.array(z.string()),
  visit_ref: z.string(),
  matched_by: MatchedBySchema,
  unmatched_reason: UnmatchedReasonSchema,
  version: z.number(),
});

export const PaymentSourceTypeSchema = z.enum(['subscription', 'customer']);

/** The first payment of a customer who was already paying before the import began. */
export const PAID_BEFORE_IMPORT = 'before_import';

export const PaymentSourceRowSchema = CreditedVisitSchema.extend({
  site_id: z.string(),
  connection_id: z.string(),
  id_type: PaymentSourceTypeSchema,
  provider_id: z.string(),
  used_at: DateTimeSchema,
  first_payment_id: z.string(),
  visit_ref: z.string(),
  unmatched_reason: UnmatchedReasonSchema,
  version: z.number(),
});

/** Where a reference was made. */
export const VisitRefOriginSchema = z.object({
  ref: z.string(),
  made_at: DateTimeSchema,
  session_id: SessionIdSchema,
  session_created_at: DateTimeSchema,
  visitor_id: z.string(),
});

/** A visit that could get the credit for a payment. */
export const VisitCandidateSchema = CreditedVisitSchema.extend({ visitor_id: z.string() });

export type CreditedVisit = z.infer<typeof CreditedVisitSchema>;
export type MatchedBy = z.infer<typeof MatchedBySchema>;
export type UnmatchedReason = z.infer<typeof UnmatchedReasonSchema>;
export type PaymentRow = z.infer<typeof PaymentRowSchema>;
export type PaymentSourceType = z.infer<typeof PaymentSourceTypeSchema>;
export type PaymentSourceRow = z.infer<typeof PaymentSourceRowSchema>;
export type VisitRefOrigin = z.infer<typeof VisitRefOriginSchema>;
export type VisitCandidate = z.infer<typeof VisitCandidateSchema>;
