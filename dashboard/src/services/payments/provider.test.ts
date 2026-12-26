import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fromMinorUnits, isZeroAmount, negative, planReading } from './provider';

const NOW = new Date('2026-12-26T12:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

describe('planReading', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('only follows events for a short window', () => {
    const window = { from: daysAgo(1), to: NOW };
    expect(planReading(window, 29)).toEqual({ readsLists: false, events: window });
  });

  it('reads lists first for a long one, and then the events for what changed on something older', () => {
    const window = { from: daysAgo(20), to: NOW };
    expect(planReading(window, 29)).toEqual({ readsLists: true, events: window });
  });

  it('asks for no events that the provider has dropped', () => {
    expect(planReading({ from: daysAgo(40), to: daysAgo(10) }, 29)).toEqual({
      readsLists: true,
      events: { from: daysAgo(29), to: daysAgo(10) },
    });
    expect(planReading({ from: daysAgo(41), to: daysAgo(40) }, 29)).toEqual({ readsLists: true, events: null });
  });
});

describe('amounts', () => {
  it.each([
    [2900, 2, '29.00'],
    [5, 2, '0.05'],
    [-1050, 2, '-10.50'],
    [3000, 0, '3000'],
    ['12345678901234567', 2, '123456789012345.67'], // more digits than a number can hold
  ])('writes %s with %i decimals as %s', (minor, decimals, amount) => {
    expect(fromMinorUnits(minor, decimals)).toBe(amount);
  });

  it('gives a zero no sign', () => {
    expect(negative('10.00')).toBe('-10.00');
    expect(negative('0.00')).toBe('0.00');
    expect(['0', '0.00', '-0.0'].every(isZeroAmount)).toBe(true);
    expect(['0.01', '-1', ''].some(isZeroAmount)).toBe(false);
  });
});
