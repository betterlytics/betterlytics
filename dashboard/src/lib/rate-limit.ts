// In-memory sliding-window rate limiter, per process (resets on restart — deliberately cheap).
// Timestamps for a key are pruned lazily on each check; a periodic sweep drops keys that have gone
// fully idle so abandoned keys don't accumulate.

const SWEEP_INTERVAL_MS = 5 * 60_000;

export type RateLimitResult = { allowed: boolean; retryAfterMs: number };

export type RateLimitWindow = { windowMs: number; maxRequests: number };

export function createSlidingWindowLimiter(
  windowMs: number,
  maxRequests: number,
): (key: string) => RateLimitResult {
  return createMultiWindowLimiter([{ windowMs, maxRequests }]);
}

/**
 * Allows a request only when every window has room, and then counts it in all of them. A refused request counts in
 * none, and is told to wait until every full window has room again.
 */
export function createMultiWindowLimiter(limits: readonly RateLimitWindow[]): (key: string) => RateLimitResult {
  const longestWindowMs = Math.max(...limits.map(({ windowMs }) => windowMs));
  const windows = new Map<string, number[]>();

  setInterval(() => {
    const cutoff = Date.now() - longestWindowMs;
    for (const [key, timestamps] of windows) {
      if (timestamps.length === 0 || timestamps[timestamps.length - 1]! <= cutoff) {
        windows.delete(key);
      }
    }
  }, SWEEP_INTERVAL_MS).unref();

  return function check(key: string): RateLimitResult {
    const now = Date.now();
    const cutoff = now - longestWindowMs;

    let timestamps = windows.get(key);
    if (!timestamps) {
      timestamps = [];
      windows.set(key, timestamps);
    }

    const firstValid = timestamps.findIndex((t) => t > cutoff);
    if (firstValid > 0) {
      timestamps.splice(0, firstValid);
    } else if (firstValid === -1) {
      timestamps.length = 0;
    }

    let retryAfterMs = 0;
    for (const { windowMs, maxRequests } of limits) {
      // The window is full while its maxRequests-th latest request is still inside it
      const blocking = timestamps[timestamps.length - maxRequests];
      if (blocking !== undefined) retryAfterMs = Math.max(retryAfterMs, blocking + windowMs - now);
    }
    if (retryAfterMs > 0) return { allowed: false, retryAfterMs };

    timestamps.push(now);
    return { allowed: true, retryAfterMs: 0 };
  };
}
