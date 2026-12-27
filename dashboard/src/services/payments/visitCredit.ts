import {
  visitOf,
  type CreditedVisit,
  type VisitCandidate,
  type VisitRefOrigin,
} from '@/entities/payments/paymentRows.entities';
import { PAYMENT_PROVIDERS } from '@/services/payments/providers';

export type VisitCredit = { visit: CreditedVisit; matchedBy: 'paying_visit' | 'earlier_visit' };

/** Coming back from one of these says nothing about how someone found the site. */
const LOGIN_HOSTS = ['accounts.google.com', 'appleid.apple.com', 'login.microsoftonline.com', 'login.live.com'];
const PASS_THROUGH_HOSTS = new Set([
  ...LOGIN_HOSTS,
  ...Object.values(PAYMENT_PROVIDERS).flatMap((provider) => provider.checkoutHosts),
]);

/** Referrer addresses are stored without a scheme. */
function hostOf(referrerUrl: string): string {
  const url = URL.parse(`http://${referrerUrl}`);
  return url ? url.hostname.replace(/^www\./, '') : '';
}

function cameFromCampaign(visit: CreditedVisit): boolean {
  return visit.utm_source !== '' || visit.utm_medium !== '' || visit.utm_campaign !== '';
}

function cameFromReferrer(visit: CreditedVisit): boolean {
  if (visit.referrer_source === 'direct' || visit.referrer_source === 'internal') return false;
  return !PASS_THROUGH_HOSTS.has(hostOf(visit.referrer_url));
}

/** A login or payment page is no source, and neither is another page of the site: such a visit counts as direct. */
function withoutPassThrough(visit: CreditedVisit): CreditedVisit {
  if (cameFromReferrer(visit)) return visit;
  return {
    ...visit,
    referrer_source: 'direct',
    referrer_source_canonical: '',
    referrer_source_name: '',
    referrer_url: '',
  };
}

const startOfUtcDay = (dateTime: string) => `${dateTime.slice(0, 10)} 00:00:00`;

/**
 * The visit that gets the credit for a payment. That is the one that paid, unless it was direct and the same visitor
 * came earlier that day from somewhere: then it is the latest of those. Looking further back is impossible, since
 * visitor ids change at midnight UTC.
 */
function creditVisit(
  origin: VisitRefOrigin,
  payingVisit: VisitCandidate,
  visitsOfVisitor: VisitCandidate[],
): VisitCredit {
  const dayStart = startOfUtcDay(origin.made_at);
  const earlierThatDay = visitsOfVisitor.filter(
    ({ session_id, session_created_at }) =>
      session_id !== payingVisit.session_id &&
      session_created_at >= dayStart &&
      session_created_at <= payingVisit.session_created_at,
  );
  const [latestWithSource] = [payingVisit, ...earlierThatDay]
    .filter((visit) => cameFromCampaign(visit) || cameFromReferrer(visit))
    .sort((a, b) => b.session_created_at.localeCompare(a.session_created_at));

  // Leaves the visitor id behind: payments never store it
  const visit = visitOf(latestWithSource ?? payingVisit);
  return {
    visit: withoutPassThrough(visit),
    matchedBy: visit.session_id === origin.session_id ? 'paying_visit' : 'earlier_visit',
  };
}

/** The credit for each reference. One without the visit that made it is left out. */
export function creditVisits(origins: VisitRefOrigin[], candidates: VisitCandidate[]): Map<string, VisitCredit> {
  const byId = new Map(candidates.map((visit) => [visit.session_id, visit]));
  const byVisitor = Map.groupBy(candidates, (visit) => visit.visitor_id);

  return new Map(
    origins.flatMap((origin) => {
      const payingVisit = byId.get(origin.session_id);
      if (!payingVisit) return [];
      return [[origin.ref, creditVisit(origin, payingVisit, byVisitor.get(origin.visitor_id) ?? [])] as const];
    }),
  );
}
