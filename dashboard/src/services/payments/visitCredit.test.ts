import { describe, expect, it } from 'vitest';
import { NO_VISIT, type VisitCandidate, type VisitRefOrigin } from '@/entities/payments/paymentRows.entities';
import { creditVisits } from './visitCredit';

const GOOGLE = { referrer_source: 'search', referrer_source_name: 'Google', referrer_url: 'google.com' };
const REDDIT = { referrer_source: 'social', referrer_source_name: 'Reddit', referrer_url: 'reddit.com' };
const DIRECT = { referrer_source: 'direct' };

const visit = (session_id: string, time: string, columns: Partial<VisitCandidate>): VisitCandidate => ({
  ...NO_VISIT,
  visitor_id: 'ann',
  ...columns,
  session_id,
  session_created_at: `2026-12-10 ${time}:00`,
});

const paidIn = ({ session_id, session_created_at, visitor_id }: VisitCandidate): VisitRefOrigin => ({
  ref: 'bl_0b9f6c1e-4a51-4c0e-9d53-6f1f0a9e2b77',
  made_at: session_created_at,
  session_id,
  session_created_at,
  visitor_id,
});

const creditVisit = (origin: VisitRefOrigin, visits: VisitCandidate[]) =>
  creditVisits([origin], visits).get(origin.ref);

const evening = visit('evening', '18:00', DIRECT);

describe('creditVisits', () => {
  it('credits the visit that paid when it came from somewhere', () => {
    const paying = visit('evening', '18:00', GOOGLE);
    const credit = creditVisit(paidIn(paying), [paying, visit('morning', '08:00', REDDIT)]);

    expect(credit).toMatchObject({ matchedBy: 'paying_visit', visit: { session_id: 'evening', ...GOOGLE } });
  });

  it('credits the latest earlier visit of that day when the paying one was direct', () => {
    const credit = creditVisit(paidIn(evening), [
      evening,
      visit('night', '00:10', GOOGLE),
      visit('morning', '08:00', REDDIT),
      visit('noon', '12:00', DIRECT),
    ]);

    expect(credit).toMatchObject({ matchedBy: 'earlier_visit', visit: { session_id: 'morning', ...REDDIT } });
  });

  it.each<[string, VisitCandidate]>([
    ['later than the paying one', visit('later', '19:00', GOOGLE)],
    ['of someone else', visit('other', '08:00', { ...GOOGLE, visitor_id: 'ben' })],
    ['of the day before', { ...visit('yesterday', '08:00', GOOGLE), session_created_at: '2026-12-09 23:50:00' }],
    ['that was direct too', visit('morning', '08:00', DIRECT)],
    ['that only moved within the site', visit('morning', '08:00', { referrer_source: 'internal' })],
  ])('credits the paying visit as direct when the only other visit is one %s', (_label, other) => {
    const credit = creditVisit(paidIn(evening), [evening, other]);

    expect(credit).toMatchObject({
      matchedBy: 'paying_visit',
      visit: { session_id: 'evening', referrer_source: 'direct', referrer_source_name: '', referrer_url: '' },
    });
  });

  it.each([
    'accounts.google.com',
    'checkout.stripe.com/c/pay/cs_1',
    'polar.sh/checkout/polar_c_1',
    'www.appleid.apple.com',
  ])('takes coming back from %s for no source', (referrer_url) => {
    const back = visit('evening', '18:00', {
      referrer_source: 'other',
      referrer_source_name: 'google.com',
      referrer_url,
    });
    const morning = visit('morning', '08:00', REDDIT);

    expect(creditVisit(paidIn(back), [back, morning])).toMatchObject({
      matchedBy: 'earlier_visit',
      visit: { session_id: 'morning' },
    });
    expect(creditVisit(paidIn(back), [back])).toMatchObject({
      matchedBy: 'paying_visit',
      visit: { referrer_source: 'direct', referrer_source_name: '', referrer_url: '' },
    });
  });

  it('takes a campaign tag for a source, also after coming back from a login page', () => {
    const paying = visit('evening', '18:00', {
      referrer_source: 'other',
      referrer_url: 'accounts.google.com',
      utm_campaign: 'spring',
    });
    const credit = creditVisit(paidIn(paying), [paying, visit('morning', '08:00', GOOGLE)]);

    expect(credit).toMatchObject({
      matchedBy: 'paying_visit',
      visit: { session_id: 'evening', utm_campaign: 'spring', referrer_source: 'direct', referrer_url: '' },
    });
  });

  it('follows a visit across midnight, when the visitor gets a new id', () => {
    const paying = visit('late', '23:50', { ...GOOGLE, visitor_id: 'ann-yesterday' });
    const origin = { ...paidIn(paying), made_at: '2026-12-11 00:05:00', visitor_id: 'ann-today' };

    expect(creditVisit(origin, [paying])).toMatchObject({ matchedBy: 'paying_visit', visit: GOOGLE });
  });

  it('credits nothing when the visit itself is gone', () => {
    expect(creditVisit(paidIn(evening), [visit('morning', '08:00', GOOGLE)])).toBeUndefined();
  });
});
