import { z } from 'zod';
import { PaymentConnectionSchema, ProviderErrorCodeSchema } from '@/entities/payments/paymentConnection.entities';
import { PaymentProviderIdSchema } from '@/entities/payments/payments.entities';

// What Settings > Revenue shows and sends. A key only ever goes in, and never comes back out.

export const ProviderSetupSchema = z.object({
  id: PaymentProviderIdSchema,
  name: z.string(),
  createKey: z.object({ url: z.string(), isPrefilled: z.boolean() }),
  /** As the provider's page calls them. */
  permissions: z.array(z.string()),
  /** The pattern lets the form catch a wrong kind of key before it is sent anywhere. */
  fields: z.array(z.object({ name: z.string(), pattern: z.string(), placeholder: z.string() })),
  checkoutCode: z.string(),
  linkParameter: z.string(),
});

export const PaymentConnectionViewSchema = PaymentConnectionSchema.pick({
  id: true,
  provider: true,
  mode: true,
  status: true,
  problem: true,
  missingPermissions: true,
  productIds: true,
  importedUntil: true,
  updatedAt: true,
});

export const ConnectProblemSchema = z.enum([
  ...ProviderErrorCodeSchema.options,
  'already_connected',
  'other_mode', // a test key for a live connection, or the other way round
  'other_account',
]);

export const ConnectResultSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), connection: PaymentConnectionViewSchema }),
  z.object({
    ok: z.literal(false),
    problem: ConnectProblemSchema,
    missingPermissions: z.array(z.string()),
  }),
]);

/** How many payments found their visit, and why the others didn't. */
export const PaymentMatchingSchema = z.object({
  matched: z.number(),
  no_reference: z.number(),
  unknown_reference: z.number(),
  before_setup: z.number(),
});
export const ConnectionMatchingSchema = PaymentMatchingSchema.extend({ connection_id: z.string() });

export const PaidProductSchema = z.object({ connection_id: z.string(), id: z.string(), name: z.string() });

export const CredentialsInputSchema = z.record(z.string().max(50), z.string().max(500));
export const ConnectInputSchema = z.object({
  provider: PaymentProviderIdSchema,
  credentials: CredentialsInputSchema,
});
export const ProductIdsInputSchema = z.array(z.string().min(1).max(200)).max(200);

export type ProviderSetup = z.infer<typeof ProviderSetupSchema>;
export type PaymentConnectionView = z.infer<typeof PaymentConnectionViewSchema>;
export type ConnectProblem = z.infer<typeof ConnectProblemSchema>;
export type ConnectResult = z.infer<typeof ConnectResultSchema>;
export type ConnectInput = z.infer<typeof ConnectInputSchema>;
export type PaymentMatching = z.infer<typeof PaymentMatchingSchema>;
export type ConnectionMatching = z.infer<typeof ConnectionMatchingSchema>;
export type PaidProduct = z.infer<typeof PaidProductSchema>;

export type RevenueSettingsView = {
  isInPlan: boolean;
  providers: ProviderSetup[];
  connections: PaymentConnectionView[];
  matching: ConnectionMatching[];
  products: PaidProduct[];
  /** What revenue can be shown in. */
  currencies: string[];
  currency: string | null;
  visibleToMembers: boolean;
};
