import { describe, expect, it } from 'vitest';
import { toPartialPercentageCompare } from './toPartialPercentageCompare';

const change = (current: number, previous: number) =>
  toPartialPercentageCompare({ data: { value: current }, compare: { value: previous }, keys: ['value'] }).value;

describe('toPartialPercentageCompare', () => {
  it('is positive for a rise and negative for a fall, also from below zero', () => {
    expect(change(150, 100)).toBe(50);
    expect(change(50, 100)).toBe(-50);
    expect(change(100, -50)).toBe(300);
    expect(change(-100, -50)).toBe(-100);
  });

  it('has no answer without anything to compare with', () => {
    expect(change(100, 0)).toBeNull();
  });
});
