import { z } from 'zod';

/** One row of analytics.exchange_rates. */
export const ExchangeRateRowSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  currency: z.string().regex(/^[A-Z]{3}$/),
  per_euro: z.number().positive(),
});

export type ExchangeRateRow = z.infer<typeof ExchangeRateRowSchema>;
