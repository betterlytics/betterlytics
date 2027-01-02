import Stripe from 'stripe';
import type { BillingInterval } from '../src/lib/billing/catalog/types';
import { BLACK_FRIDAY_2026, type PromoTerms } from '../src/lib/billing/promo';

/*
 * Creates the Stripe coupons that checkout applies while the promo runs, one per billing interval it covers.
 * Dry run unless --apply; a live key also needs --live.
 *   pnpm --filter dashboard exec tsx --env-file=../.env scripts/create-promo-coupon.ts
 */

// a checkout session lives 30 minutes, so one opened just before the end can still be paid
const REDEEM_GRACE_SECONDS = 60 * 60;

const CHECKED_FIELDS = ['percent_off', 'duration', 'duration_in_months', 'redeem_by'] as const;

function isMissing(error: unknown): boolean {
  return error instanceof Stripe.errors.StripeInvalidRequestError && error.code === 'resource_missing';
}

async function main() {
  const argv = process.argv.slice(2);
  const apply = argv.includes('--apply');
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY is not set');
  const isLive = /^(sk|rk)_live_/.test(key);
  if (isLive && !argv.includes('--live'))
    throw new Error('STRIPE_SECRET_KEY is a live key; pass --live to use it');

  const stripe = new Stripe(key, { apiVersion: '2026-04-22.dahlia' });
  const promo = BLACK_FRIDAY_2026;
  console.log(`${isLive ? 'LIVE' : 'test'} mode${apply ? '' : ' (dry run; pass --apply to write)'}`);

  for (const [interval, terms] of Object.entries(promo.terms) as [BillingInterval, PromoTerms][]) {
    const params: Stripe.CouponCreateParams = {
      id: terms.couponId,
      name: interval === 'year' ? `${promo.name} (yearly)` : promo.name,
      percent_off: terms.percentOff,
      // `once` discounts exactly the first yearly payment; a repeating coupon would discount a whole yearly invoice
      ...(interval === 'year'
        ? { duration: 'once' as const }
        : { duration: 'repeating' as const, duration_in_months: terms.months }),
      redeem_by: Math.floor(promo.endsAt.getTime() / 1000) + REDEEM_GRACE_SECONDS,
    };

    const existing = await stripe.coupons.retrieve(terms.couponId).catch((error: unknown) => {
      if (isMissing(error)) return null;
      throw error;
    });
    if (existing) {
      const wrong = CHECKED_FIELDS.filter((field) => (existing[field] ?? null) !== (params[field] ?? null));
      if (wrong.length || !existing.valid) {
        console.log(
          `MISMATCH ${existing.id}: ${wrong.map((f) => `${f} is ${existing[f]}, want ${params[f]}`).join('; ')}${existing.valid ? '' : '; not valid'}`,
        );
        process.exitCode = 1;
      } else {
        console.log(`${existing.id} matches the promo's ${interval}ly terms`);
      }
      continue;
    }

    console.log(`${apply ? 'creating' : 'would create'} ${interval}ly coupon`, params);
    if (apply) await stripe.coupons.create(params);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
