import { describe, expect, it } from 'vitest';
import { daysUntil, usageWindow } from './usage-window';

const at = (iso: string) => new Date(iso);

const yearly = (start: string, end: string) => ({
  billingInterval: 'year' as const,
  currentPeriodStart: at(start),
  currentPeriodEnd: at(end),
});

describe('usageWindow', () => {
  it('uses a monthly billing period as it is, even where Stripe stretched it to a month end', () => {
    const term = {
      billingInterval: 'month' as const,
      currentPeriodStart: at('2027-02-28T10:00:00Z'),
      currentPeriodEnd: at('2027-03-31T10:00:00Z'),
    };
    expect(usageWindow(term, at('2027-03-30T00:00:00Z'))).toEqual({
      start: term.currentPeriodStart,
      end: term.currentPeriodEnd,
    });
  });

  describe('on a yearly term', () => {
    const term = yearly('2027-01-15T09:30:00Z', '2028-01-15T09:30:00Z');

    it('counts the first month from the term start', () => {
      expect(usageWindow(term, at('2027-01-20T00:00:00Z'))).toEqual({
        start: at('2027-01-15T09:30:00Z'),
        end: at('2027-02-15T09:30:00Z'),
      });
    });

    it('moves on to the month that holds today', () => {
      expect(usageWindow(term, at('2027-08-03T00:00:00Z'))).toEqual({
        start: at('2027-07-15T09:30:00Z'),
        end: at('2027-08-15T09:30:00Z'),
      });
    });

    it('starts the next window exactly at its boundary', () => {
      expect(usageWindow(term, at('2027-02-15T09:30:00Z')).start).toEqual(at('2027-02-15T09:30:00Z'));
      expect(usageWindow(term, at('2027-02-15T09:29:59Z')).start).toEqual(at('2027-01-15T09:30:00Z'));
    });

    it('clamps a month-end anchor the way Stripe does, keeping the time of day', () => {
      const monthEnd = yearly('2027-01-31T12:00:00Z', '2028-01-31T12:00:00Z');
      expect(usageWindow(monthEnd, at('2027-03-01T00:00:00Z'))).toEqual({
        start: at('2027-02-28T12:00:00Z'),
        end: at('2027-03-31T12:00:00Z'),
      });
      expect(usageWindow(monthEnd, at('2027-04-05T00:00:00Z'))).toEqual({
        start: at('2027-03-31T12:00:00Z'),
        end: at('2027-04-30T12:00:00Z'),
      });
    });

    it('ends the last window of a leap-day anchor at the term end', () => {
      const leap = yearly('2028-02-29T08:00:00Z', '2029-02-28T08:00:00Z');
      expect(usageWindow(leap, at('2029-02-20T00:00:00Z'))).toEqual({
        start: at('2029-01-29T08:00:00Z'),
        end: at('2029-02-28T08:00:00Z'),
      });
    });

    it('keeps the last window while the renewal webhook is late', () => {
      expect(usageWindow(term, at('2028-02-01T00:00:00Z'))).toEqual({
        start: at('2027-12-15T09:30:00Z'),
        end: at('2028-01-15T09:30:00Z'),
      });
    });

    it('never starts a window at or after the end of a term shorter than a year', () => {
      const short = yearly('2027-01-15T09:30:00Z', '2027-03-01T00:00:00Z');
      expect(usageWindow(short, at('2027-06-01T00:00:00Z'))).toEqual({
        start: at('2027-02-15T09:30:00Z'),
        end: at('2027-03-01T00:00:00Z'),
      });
    });

    it('gives the first window before the term has started', () => {
      expect(usageWindow(term, at('2027-01-01T00:00:00Z'))).toEqual({
        start: at('2027-01-15T09:30:00Z'),
        end: at('2027-02-15T09:30:00Z'),
      });
    });
  });
});

describe('daysUntil', () => {
  it('rounds a partial day up', () => {
    const now = at('2027-01-01T12:00:00Z');
    expect(daysUntil(at('2027-01-02T12:00:00Z'), now)).toBe(1);
    expect(daysUntil(at('2027-01-02T12:00:01Z'), now)).toBe(2);
  });
});
