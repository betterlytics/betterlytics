import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { QueryResultSchema, queryFilterSchema, queryFiltersSchema } from '@/entities/analytics/query.entities';

describe('QueryResultSchema', () => {
  it('accepts an array of row objects', () => {
    const rows = [
      { visitors: 100, device_type: 'desktop' },
      { visitors: 50, device_type: 'mobile' },
    ];
    const result = QueryResultSchema.safeParse(rows);
    expect(result.success).toBe(true);
  });

  it('accepts an empty array', () => {
    const result = QueryResultSchema.safeParse([]);
    expect(result.success).toBe(true);
  });

  it('rejects non-array input', () => {
    const result = QueryResultSchema.safeParse({ visitors: 100 });
    expect(result.success).toBe(false);
  });
});

describe('query filter caps', () => {
  const FiltersSchema = queryFiltersSchema(queryFilterSchema(z.string()));
  const filter = (values: string[]) => ({ column: 'url', operator: '=', values });

  function issues(filters: unknown) {
    const result = FiltersSchema.safeParse(filters);
    expect(result.success).toBe(false);
    return result.success ? [] : result.error.issues.map(({ path, message }) => ({ path, message }));
  }

  it('accepts 20 filters of 100 values of 500 characters', () => {
    const values = Array.from({ length: 100 }, () => 'x'.repeat(500));
    expect(FiltersSchema.safeParse(Array.from({ length: 20 }, () => filter(values))).success).toBe(true);
  });

  it('rejects a 21st filter', () => {
    expect(issues(Array.from({ length: 21 }, () => filter(['/'])))).toEqual([
      { path: [], message: 'A query can have at most 20 filters' },
    ]);
  });

  it('rejects a 101st value, also among 5,000', () => {
    expect(issues([filter(Array.from({ length: 101 }, (_, i) => `/${i}`))])).toEqual([
      { path: [0, 'values'], message: 'A filter can have at most 100 values' },
    ]);
    expect(issues([filter(Array.from({ length: 5_000 }, (_, i) => `/${i}`))])).toEqual([
      { path: [0, 'values'], message: 'A filter can have at most 100 values' },
    ]);
  });

  it('rejects a value of 501 characters at its own path', () => {
    expect(issues([filter(['/', 'x'.repeat(501)])])).toEqual([
      { path: [0, 'values', 1], message: 'A filter value can be at most 500 characters' },
    ]);
  });
});
