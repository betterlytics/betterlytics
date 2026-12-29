// In-memory count of open slots per key plus a process-wide total; per process like
// lib/rate-limit.ts. release() is idempotent so a pipeline callback can call it freely.
export type SlotRelease = () => void;
export type SlotResult = { release: SlotRelease } | { refused: 'key' | 'total' };

export function createConcurrencyCap(perKey: number, total: number): (key: string) => SlotResult {
  const perKeyCounts = new Map<string, number>();
  let running = 0;

  return function acquire(key: string): SlotResult {
    const current = perKeyCounts.get(key) ?? 0;
    if (current >= perKey) return { refused: 'key' };
    if (running >= total) return { refused: 'total' };
    perKeyCounts.set(key, current + 1);
    running++;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      running--;
      const remaining = (perKeyCounts.get(key) ?? 1) - 1;
      if (remaining <= 0) perKeyCounts.delete(key);
      else perKeyCounts.set(key, remaining);
    };
    return { release };
  };
}

/**
 * Like createConcurrencyCap, but a caller over a limit waits up to maxWaitMs for a slot and is refused only then.
 * A freed slot goes to the first caller in line whose key has room, so a key at its limit holds up no other key.
 */
export function createWaitingConcurrencyCap(
  perKey: number,
  total: number,
  maxWaitMs: number,
): (key: string) => Promise<SlotResult> {
  type Waiter = { key: string; leave: (slot: SlotResult) => void };
  const acquireNow = createConcurrencyCap(perKey, total);
  const waiting: Waiter[] = [];

  function tryAcquire(key: string): SlotResult {
    const slot = acquireNow(key);
    if ('refused' in slot) return slot;
    return {
      release: () => {
        slot.release();
        for (const waiter of [...waiting]) {
          const next = tryAcquire(waiter.key);
          if ('release' in next) waiter.leave(next);
        }
      },
    };
  }

  return function acquire(key: string): Promise<SlotResult> {
    const slot = tryAcquire(key);
    if ('release' in slot) return Promise.resolve(slot);
    return new Promise((resolve) => {
      const waiter: Waiter = {
        key,
        leave: (result) => {
          clearTimeout(timer);
          waiting.splice(waiting.indexOf(waiter), 1);
          resolve(result);
        },
      };
      // At the deadline the caller learns which limit is still full
      const timer = setTimeout(() => waiter.leave(tryAcquire(key)), maxWaitMs);
      waiting.push(waiter);
    });
  };
}
