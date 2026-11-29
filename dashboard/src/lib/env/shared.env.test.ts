import { describe, it, expect } from 'vitest';
import { zReplayRetentionDays } from './shared.env';

describe('zReplayRetentionDays', () => {
  it.each([
    [undefined, 60],
    ['', 60],
    ['soon', 60],
    ['30', 30],
    ['0', 0],
    ['-1', -1],
  ])('reads %j as %i, like scripts/post_migrate_clickhouse.js', (value, days) => {
    expect(zReplayRetentionDays.parse(value)).toBe(days);
  });
});
