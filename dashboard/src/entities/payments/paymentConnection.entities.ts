import { z } from 'zod';
import { PaymentProviderIdSchema } from '@/entities/payments/payments.entities';

export const ProviderModeSchema = z.enum(['live', 'test']);

export const ProviderErrorCodeSchema = z.enum([
  'invalid_credentials', // the customer has to paste a new key
  'missing_permission', // the customer has to allow more
  'rate_limited', // tried again later
  'unavailable', // tried again later
  'unexpected_response', // tried again later, and worth an alert: the provider changed something
]);

export const PaymentConnectionStatusSchema = z.enum(['ok', 'needs_attention']);

export const PaymentConnectionSchema = z
  .object({
    id: z.string(),
    dashboardId: z.string(),
    provider: PaymentProviderIdSchema,
    mode: ProviderModeSchema,
    credentials: z.object({ encrypted: z.string() }),
    productIds: z.array(z.string()),
    importedUntil: z.date(),
    status: PaymentConnectionStatusSchema,
    problem: ProviderErrorCodeSchema.nullable(),
    missingPermissions: z.array(z.string()),
    createdAt: z.date(),
    updatedAt: z.date(),
  })
  .strict();

export const PaymentConnectionCreateSchema = PaymentConnectionSchema.pick({
  dashboardId: true,
  provider: true,
  mode: true,
  credentials: true,
  importedUntil: true,
});

export const PaymentConnectionUpdateSchema = PaymentConnectionSchema.pick({
  credentials: true,
  productIds: true,
  importedUntil: true,
  status: true,
  problem: true,
  missingPermissions: true,
}).partial();

/** What the import needs to know about the dashboard behind a connection. */
export const PaymentConnectionWithSiteSchema = PaymentConnectionSchema.extend({
  siteId: z.string(),
  domain: z.string(),
  revenueCurrency: z.string().nullable(),
});

/** The part of a connection that reports need: which payments belong to the dashboard, and how recent they are. */
export const PaymentScopeSchema = PaymentConnectionSchema.pick({
  id: true,
  mode: true,
  productIds: true,
  status: true,
  importedUntil: true,
  updatedAt: true,
});

const HOUR_MS = 60 * 60 * 1000;

/** From bad to good, so a report can show the worst of its connections. */
export const IMPORT_STATES = ['needs_attention', 'delayed', 'importing', 'up_to_date'] as const;
export type ImportState = (typeof IMPORT_STATES)[number];

/** A long first import saves its progress all the time. One that hasn't for an hour is stuck, and shouldn't look busy. */
export function importStateOf(
  { status, importedUntil, updatedAt }: Pick<PaymentScope, 'status' | 'importedUntil' | 'updatedAt'>,
  now: Date = new Date(),
): ImportState {
  if (status === 'needs_attention') return 'needs_attention';
  if (now.getTime() - importedUntil.getTime() <= HOUR_MS) return 'up_to_date';
  return now.getTime() - updatedAt.getTime() <= HOUR_MS ? 'importing' : 'delayed';
}

export type ProviderMode = z.infer<typeof ProviderModeSchema>;
export type ProviderErrorCode = z.infer<typeof ProviderErrorCodeSchema>;
export type PaymentConnectionStatus = z.infer<typeof PaymentConnectionStatusSchema>;
export type PaymentConnection = z.infer<typeof PaymentConnectionSchema>;
export type PaymentConnectionCreate = z.infer<typeof PaymentConnectionCreateSchema>;
export type PaymentConnectionUpdate = z.infer<typeof PaymentConnectionUpdateSchema>;
export type PaymentConnectionWithSite = z.infer<typeof PaymentConnectionWithSiteSchema>;
export type PaymentScope = z.infer<typeof PaymentScopeSchema>;
