import { describe, it, expect } from 'vitest';
import { groupByDay } from './dayGroups';

const NOW = new Date(2026, 11, 15, 10, 0);
const at = (month: number, day: number, hour = 12, year = 2026) => ({
  createdAt: new Date(year, month, day, hour),
});

describe('groupByDay', () => {
  it('cuts newest-first items into local days, keeping their order', () => {
    const items = [at(11, 15, 9), at(11, 15, 1), at(11, 14, 23), at(11, 14, 0), at(11, 13)];

    const groups = groupByDay(items, NOW);

    expect(groups.map((group) => [group.label, group.items])).toEqual([
      ['Today', items.slice(0, 2)],
      ['Yesterday', items.slice(2, 4)],
      ['Sunday, Dec 13', items.slice(4)],
    ]);
  });

  it('adds the year to a day in another year', () => {
    expect(groupByDay([at(11, 20, 12, 2025)], NOW)[0]!.label).toBe('Dec 20, 2025');
  });

  it('counts calendar days across a daylight saving change', () => {
    const afterChange = new Date(2026, 2, 30, 10, 0);

    expect(groupByDay([at(2, 29, 1)], afterChange)[0]!.label).toBe('Yesterday');
  });

  it('gives no groups for no items', () => {
    expect(groupByDay([], NOW)).toEqual([]);
  });
});
