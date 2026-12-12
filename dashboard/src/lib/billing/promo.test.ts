import { describe, expect, it } from 'vitest';
import { BLACK_FRIDAY_2026, headlineTerms, livePromo, PROMO_TIME_ZONE, promoLastDay, promoTerms } from './promo';

describe('livePromo', () => {
  const end = BLACK_FRIDAY_2026.endsAt.getTime();

  it('runs on cloud until the end', () => {
    expect(livePromo(true, end - 1)).toBe(BLACK_FRIDAY_2026);
    expect(livePromo(true, end)).toBeNull();
  });

  it('never runs self-hosted', () => {
    expect(livePromo(false, end - 1)).toBeNull();
  });
});

describe('promoLastDay', () => {
  it('is December 4 in the promo time zone', () => {
    const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: PROMO_TIME_ZONE });
    expect(day.format(promoLastDay(BLACK_FRIDAY_2026))).toBe('Dec 4');
  });
});

describe('promoTerms', () => {
  it('gives Black Friday 2026 to monthly checkouts only', () => {
    expect(promoTerms(BLACK_FRIDAY_2026, 'month')).toEqual({
      couponId: 'BLACKFRIDAY2026',
      percentOff: 30,
      months: 12,
    });
    expect(promoTerms(BLACK_FRIDAY_2026, 'year')).toBeNull();
  });

  it('gives nothing without a live promo', () => {
    expect(promoTerms(null, 'month')).toBeNull();
  });
});

describe('headlineTerms', () => {
  it('advertises the monthly terms when a promo has them', () => {
    expect(headlineTerms(BLACK_FRIDAY_2026)).toBe(BLACK_FRIDAY_2026.terms.month);
  });

  it('falls back to the yearly terms of a yearly-only promo', () => {
    const yearlyOnly = { ...BLACK_FRIDAY_2026, terms: { year: { couponId: 'Y', percentOff: 20, months: 12 } } };
    expect(headlineTerms(yearlyOnly)).toEqual({ couponId: 'Y', percentOff: 20, months: 12 });
  });
});
