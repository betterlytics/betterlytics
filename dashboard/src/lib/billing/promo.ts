import type { BillingInterval } from '@/lib/billing/catalog';

export type PromoTerms = {
  /** Created in Stripe by scripts/create-promo-coupon.ts. */
  couponId: string;
  percentOff: number;
  months: number;
};

export type Promo = {
  id: string;
  name: string;
  /** Exclusive: midnight after the last day in PROMO_TIME_ZONE. */
  endsAt: Date;
  terms: Partial<Record<BillingInterval, PromoTerms>>;
};

export const PROMO_TIME_ZONE = 'America/Los_Angeles';

export const BLACK_FRIDAY_2026: Promo = {
  id: 'black-friday-2026',
  name: 'Black Friday 2026',
  endsAt: new Date('2026-12-05T08:00:00Z'),
  terms: { month: { couponId: 'BLACKFRIDAY2026', percentOff: 30, months: 12 } },
};

export function promoHasEnded(promo: Promo, now: number = Date.now()): boolean {
  return now >= promo.endsAt.getTime();
}

export function livePromo(isCloud: boolean, now: number = Date.now()): Promo | null {
  return isCloud && !promoHasEnded(BLACK_FRIDAY_2026, now) ? BLACK_FRIDAY_2026 : null;
}

export function promoTerms(promo: Promo | null, interval: BillingInterval): PromoTerms | null {
  return promo?.terms[interval] ?? null;
}

export function headlineTerms(promo: Promo): PromoTerms {
  const terms = promo.terms.month ?? promo.terms.year;
  if (!terms) throw new Error(`Promo ${promo.id} has no terms`);
  return terms;
}

export function promoLastDay(promo: Promo): Date {
  return new Date(promo.endsAt.getTime() - 1);
}
