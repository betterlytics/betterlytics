// In-memory count of open slots per key plus a process-wide total; per process like
// lib/rate-limit.ts. release() is idempotent so a pipeline callback can call it freely.
export type SlotRelease = () => void;
export type SlotResult = { release: SlotRelease } | { refused: 'key' | 'total' };
export type ConcurrencyCap = ((key: string) => SlotResult) & { held: (key: string) => number };

export function createConcurrencyCap(perKey: number, total: number): ConcurrencyCap {
  const perKeyCounts = new Map<string, number>();
  let running = 0;

  function acquire(key: string): SlotResult {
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
  }

  return Object.assign(acquire, { held: (key: string) => perKeyCounts.get(key) ?? 0 });
}

/**
 * Like createConcurrencyCap, but a caller over a limit waits up to maxWaitMs for a slot and is refused only then.
 * A freed slot goes to the waiting caller whose key holds the fewest slots, and among equals to the one that waited
 * longest, so keys that keep their limit full can't lock out another key.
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
        // A stable sort keeps the order of arrival among keys that hold as many slots
        const fewestHeldFirst = [...waiting].sort((a, b) => acquireNow.held(a.key) - acquireNow.held(b.key));
        for (const waiter of fewestHeldFirst) {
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
