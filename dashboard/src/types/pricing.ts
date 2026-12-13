import { z } from 'zod';
import { BillingIntervalSchema, CurrencySchema, PlanIdSchema } from '@/entities/billing/billing.entities';

/** Prices and Stripe keys are resolved from the catalog on the server, never taken from here. */
export const SelectedPlanSchema = z.object({
  planId: PlanIdSchema,
  eventLimit: z.number().int().positive(),
  currency: CurrencySchema,
  // a page loaded before yearly billing shipped keeps buying monthly
  interval: BillingIntervalSchema.default('month'),
});

export type SelectedPlan = z.infer<typeof SelectedPlanSchema>;
