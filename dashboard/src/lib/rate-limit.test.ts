import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMultiWindowLimiter, createSlidingWindowLimiter } from '@/lib/rate-limit';

const WINDOW_MS = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createMultiWindowLimiter', () => {
  const MINUTE = 60_000;
  const limiter = () =>
    createMultiWindowLimiter([
      { windowMs: MINUTE, maxRequests: 2 },
      { windowMs: 60 * MINUTE, maxRequests: 3 },
    ]);

  it('refuses when any window is full, until every full window has room', () => {
    const check = limiter();
    expect([check('a'), check('a')].every((r) => r.allowed)).toBe(true);
    expect(check('a')).toEqual({ allowed: false, retryAfterMs: MINUTE });

    vi.advanceTimersByTime(MINUTE);
    expect(check('a').allowed).toBe(true);
    expect(check('a')).toEqual({ allowed: false, retryAfterMs: 59 * MINUTE });

    vi.advanceTimersByTime(59 * MINUTE);
    expect(check('a').allowed).toBe(true);
  });

  it('counts a refused request in no window', () => {
    const check = limiter();
    for (let i = 0; i < 10; i++) check('a');

    vi.advanceTimersByTime(MINUTE);
    expect(check('a').allowed).toBe(true);
  });

  it('keeps keys apart', () => {
    const check = limiter();
    for (let i = 0; i < 3; i++) check('a');

    expect(check('b').allowed).toBe(true);
  });
});

describe('createSlidingWindowLimiter', () => {
  it('records each allowed request and reports when the oldest one leaves the window', () => {
    const check = createSlidingWindowLimiter(WINDOW_MS, 2);

    expect(check('a')).toEqual({ allowed: true, retryAfterMs: 0 });
    vi.advanceTimersByTime(10_000);
    expect(check('a')).toEqual({ allowed: true, retryAfterMs: 0 });
    vi.advanceTimersByTime(10_000);

    expect(check('a')).toEqual({ allowed: false, retryAfterMs: 40_000 });
    expect(check('b').allowed).toBe(true);

    vi.advanceTimersByTime(40_000);
    expect(check('a').allowed).toBe(true);
    expect(check('a').allowed).toBe(false);
  });
});
