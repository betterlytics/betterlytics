import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createConcurrencyCap, createWaitingConcurrencyCap, type SlotResult } from './concurrency-cap';

function releaseOf(slot: SlotResult) {
  if ('refused' in slot) throw new Error(`expected a slot, got refused: ${slot.refused}`);
  return slot.release;
}

/** What a waiting acquire has resolved to so far: nothing while it still waits. */
function watch(pending: Promise<SlotResult>) {
  const seen: { slot?: SlotResult } = {};
  void pending.then((slot) => {
    seen.slot = slot;
  });
  return seen;
}

const settle = () => vi.advanceTimersByTimeAsync(0);

describe('createConcurrencyCap', () => {
  it('refuses a key past its per-key limit', () => {
    const acquire = createConcurrencyCap(2, 10);
    expect(acquire('a')).toHaveProperty('release');
    expect(acquire('a')).toHaveProperty('release');
    expect(acquire('a')).toEqual({ refused: 'key' });
    expect(acquire('b')).toHaveProperty('release');
  });

  it('refuses every key past the total limit', () => {
    const acquire = createConcurrencyCap(5, 2);
    expect(acquire('a')).toHaveProperty('release');
    expect(acquire('b')).toHaveProperty('release');
    expect(acquire('c')).toEqual({ refused: 'total' });
  });

  it('frees the slot on release', () => {
    const acquire = createConcurrencyCap(1, 1);
    const release = releaseOf(acquire('a'));
    expect(acquire('a')).toEqual({ refused: 'key' });
    release();
    expect(acquire('a')).toHaveProperty('release');
  });

  it('ignores a second release of the same slot', () => {
    const acquire = createConcurrencyCap(2, 2);
    const release = releaseOf(acquire('a'));
    acquire('a');
    release();
    release();
    expect(acquire('a')).toHaveProperty('release');
    expect(acquire('a')).toEqual({ refused: 'key' });
  });

  it('drops the key entry at zero so it can start fresh', () => {
    const acquire = createConcurrencyCap(1, 10);
    const release = releaseOf(acquire('a'));
    release();
    expect(acquire('a')).toHaveProperty('release');
    expect(acquire('a')).toEqual({ refused: 'key' });
  });

  it('counts the slots each key holds', () => {
    const acquire = createConcurrencyCap(3, 10);
    const release = releaseOf(acquire('a'));
    acquire('a');
    acquire('b');

    expect([acquire.held('a'), acquire.held('b'), acquire.held('c')]).toEqual([2, 1, 0]);
    release();
    expect(acquire.held('a')).toBe(1);
  });
});

describe('createWaitingConcurrencyCap', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives a slot at once while both limits have room', async () => {
    const acquire = createWaitingConcurrencyCap(2, 3, 1_000);

    expect(await acquire('a')).toHaveProperty('release');
    expect(await acquire('a')).toHaveProperty('release');
    expect(await acquire('b')).toHaveProperty('release');
  });

  it.each([
    ['its key', 1, 10],
    ['the total', 10, 1],
  ])('lets a caller wait while %s is full, and gives it the slot that frees', async (_label, perKey, total) => {
    const acquire = createWaitingConcurrencyCap(perKey, total, 1_000);
    const release = releaseOf(await acquire('a'));
    const waiter = watch(acquire('a'));

    await vi.advanceTimersByTimeAsync(900);
    expect(waiter.slot).toBeUndefined();
    release();
    await settle();
    expect(waiter.slot).toHaveProperty('release');
  });

  it('gives a freed slot to the key that holds the fewest, ahead of keys that came first', async () => {
    const acquire = createWaitingConcurrencyCap(3, 6, 1_000);
    const releaseA = releaseOf(await acquire('a'));
    for (const key of ['a', 'a', 'b', 'b', 'b']) await acquire(key);
    const [moreA, moreB] = [watch(acquire('a')), watch(acquire('b'))];
    const c = watch(acquire('c'));

    releaseA();
    await settle();
    expect(c.slot).toHaveProperty('release');
    expect(moreA.slot).toBeUndefined();
    expect(moreB.slot).toBeUndefined();
  });

  it('gives freed slots to keys that hold as many in the order their callers came', async () => {
    const acquire = createWaitingConcurrencyCap(5, 1, 1_000);
    const first = releaseOf(await acquire('a'));
    const [b, c, d] = ['b', 'c', 'd'].map((key) => watch(acquire(key)));

    first();
    await settle();
    expect([b.slot, c.slot, d.slot].map(Boolean)).toEqual([true, false, false]);
    releaseOf(b.slot!)();
    await settle();
    expect([c.slot, d.slot].map(Boolean)).toEqual([true, false]);
    releaseOf(c.slot!)();
    await settle();
    expect(d.slot).toHaveProperty('release');
  });

  it('starts another key at once while a full key waits', async () => {
    const acquire = createWaitingConcurrencyCap(1, 10, 1_000);
    await acquire('a');
    const waiter = watch(acquire('a'));

    expect(await acquire('b')).toHaveProperty('release');
    await settle();
    expect(waiter.slot).toBeUndefined();
  });

  it('passes over a caller whose key is still full', async () => {
    const acquire = createWaitingConcurrencyCap(1, 2, 1_000);
    await acquire('a');
    const releaseB = releaseOf(await acquire('b'));
    const secondA = watch(acquire('a'));
    const c = watch(acquire('c'));

    releaseB();
    await settle();
    expect(secondA.slot).toBeUndefined();
    expect(c.slot).toHaveProperty('release');
  });

  it.each([
    ['key', 1, 10],
    ['total', 10, 1],
  ] as const)(
    'refuses a caller after the longest wait, with the %s limit that stayed full',
    async (reason, perKey, total) => {
      const acquire = createWaitingConcurrencyCap(perKey, total, 1_000);
      await acquire('a');
      const waiter = watch(acquire('a'));

      await vi.advanceTimersByTimeAsync(999);
      expect(waiter.slot).toBeUndefined();
      await vi.advanceTimersByTimeAsync(1);
      expect(waiter.slot).toEqual({ refused: reason });
    },
  );

  it('never gives a slot to a caller that was refused', async () => {
    const acquire = createWaitingConcurrencyCap(1, 1, 1_000);
    const release = releaseOf(await acquire('a'));
    const refused = watch(acquire('a'));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(refused.slot).toEqual({ refused: 'key' });

    release();
    await settle();
    expect(refused.slot).toEqual({ refused: 'key' });
    // the freed slot is still there for the next caller
    expect(await acquire('a')).toHaveProperty('release');
  });

  it('ignores a second release of the same slot', async () => {
    const acquire = createWaitingConcurrencyCap(2, 2, 1_000);
    const release = releaseOf(await acquire('a'));
    await acquire('a');
    const waiters = [watch(acquire('a')), watch(acquire('a'))];

    release();
    release();
    await settle();
    expect(waiters.map((waiter) => Boolean(waiter.slot))).toEqual([true, false]);
  });
});
