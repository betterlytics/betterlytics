import { z } from 'zod';

/** In the order Settings offers them. The build fails while one has no module in services/payments/providers. */
export const PAYMENT_PROVIDER_IDS = ['stripe', 'polar'] as const;
export const PaymentProviderIdSchema = z.enum(PAYMENT_PROVIDER_IDS);

/** What betterlytics.visitRef() makes, and the backend accepts (backend/src/visit_ref/mod.rs). */
export const VisitRefSchema = z.string().regex(/^bl_[A-Za-z0-9_-]{16,61}$/);

/** Sites put their own values in the same fields, such as a user id or an email address. Those stop here. */
export function parseVisitRef(value: unknown): string | null {
  return VisitRefSchema.safeParse(value).data ?? null;
}

/** Decimal text in main units, such as "29.00". Never a floating-point number, so nothing gets rounded. */
const AmountSchema = z.string().regex(/^-?\d{1,14}(\.\d{1,4})?$/);
const CurrencySchema = z.string().regex(/^[A-Z]{3}$/);

export const BillingTypeSchema = z.enum(['one_time', 'subscription_start', 'renewal', 'plan_change']);

/** Whatever the provider knows. The import decides which of these leads to a visit. */
const linkFields = {
  /** Only from the checkout this payment was made in, and null where the provider copied it, as on renewals. */
  visitRef: VisitRefSchema.nullable(),
  customerId: z.string().min(1).nullable(),
  subscriptionId: z.string().min(1).nullable(),
};

const moneyFields = {
  /** The provider's id. An entry that is read again replaces the one that was saved. */
  entryId: z.string().min(1),
  at: z.date(),
  /** What was charged, tax included. Refunds and disputes are negative, or 0 once they no longer count. */
  amount: AmountSchema,
  currency: CurrencySchema,
};

/** A finished checkout. Its money may follow later, or never, as with a free trial. */
export const CheckoutChangeSchema = z.strictObject({
  type: z.literal('checkout'),
  at: z.date(),
  ...linkFields,
});

export const PaymentReceivedSchema = z.strictObject({
  type: z.literal('payment'),
  ...moneyFields,
  ...linkFields,
  billing: BillingTypeSchema,
  /** Lets one account serve several sites, each with its own products. The name is empty when it isn't known. */
  products: z.array(z.strictObject({ id: z.string().min(1), name: z.string() })),
});

const returnFields = { ...moneyFields, paymentId: z.string().min(1) };
export const RefundChangeSchema = z.strictObject({ type: z.literal('refund'), ...returnFields });
export const DisputeChangeSchema = z.strictObject({ type: z.literal('dispute'), ...returnFields });

/**
 * The one format every provider module turns its data into. Strict on purpose: a module that passes on
 * anything else, such as a name or an email address, fails here instead of having it stored.
 */
export const PaymentChangeSchema = z.discriminatedUnion('type', [
  CheckoutChangeSchema,
  PaymentReceivedSchema,
  RefundChangeSchema,
  DisputeChangeSchema,
]);

export type PaymentProviderId = z.infer<typeof PaymentProviderIdSchema>;
export type BillingType = z.infer<typeof BillingTypeSchema>;
export type CheckoutChange = z.infer<typeof CheckoutChangeSchema>;
export type PaymentReceived = z.infer<typeof PaymentReceivedSchema>;
export type MoneyReturned = z.infer<typeof RefundChangeSchema> | z.infer<typeof DisputeChangeSchema>;
export type PaymentChange = z.infer<typeof PaymentChangeSchema>;
