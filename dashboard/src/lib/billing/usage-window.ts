import type { BillingInterval } from '@/lib/billing/catalog';

export type UsageWindow = { start: Date; end: Date };

type BillingTerm = { billingInterval: BillingInterval; currentPeriodStart: Date; currentPeriodEnd: Date };

const DAY_MS = 24 * 60 * 60 * 1000;

// Stripe keeps the anchor's day and clamps it in shorter months (Jan 31 → Feb 28 → Mar 31), so every window is
// counted from the term start rather than from the previous window
function addUtcMonths(anchor: Date, months: number): Date {
  const date = new Date(anchor);
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const daysInMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(anchor.getUTCDate(), daysInMonth));
  return date;
}

export function usageWindow(term: BillingTerm, now: Date = new Date()): UsageWindow {
  const { currentPeriodStart: start, currentPeriodEnd: end } = term;
  if (term.billingInterval === 'month') return { start, end };

  let elapsed = 0;
  while (elapsed < 11 && addUtcMonths(start, elapsed + 1) <= now && addUtcMonths(start, elapsed + 1) < end) {
    elapsed++;
  }
  const next = addUtcMonths(start, elapsed + 1);
  return { start: addUtcMonths(start, elapsed), end: next < end ? next : end };
}

export function daysUntil(date: Date, now: Date = new Date()): number {
  return Math.ceil((date.getTime() - now.getTime()) / DAY_MS);
}
