import { describe, expect, it } from 'vitest';
import { importStateOf } from './paymentConnection.entities';

const NOW = new Date('2026-12-26T12:00:00Z');
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60 * 1000);

describe('importStateOf', () => {
  it.each([
    ['up_to_date', { status: 'ok', importedUntil: minutesAgo(5), updatedAt: minutesAgo(5) }],
    ['importing', { status: 'ok', importedUntil: minutesAgo(90_000), updatedAt: minutesAgo(1) }],
    ['delayed', { status: 'ok', importedUntil: minutesAgo(180), updatedAt: minutesAgo(180) }],
    ['needs_attention', { status: 'needs_attention', importedUntil: minutesAgo(5), updatedAt: minutesAgo(5) }],
  ] as const)('is %s', (state, connection) => {
    expect(importStateOf(connection, NOW)).toBe(state);
  });
});
