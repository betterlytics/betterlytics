import { describe, expect, it } from 'vitest';
import type { ChangelogFeedEntry, WhatsNewEntry } from '@/entities/system/changelog.entities';
import { groupChangelogByMonth, nextChangelogSeenAt, selectWhatsNew, toSeenDate } from './changelog';

const entry = (id: string, date: string): WhatsNewEntry => ({ id, date, title: id, text: '' });
const feedEntry = (id: string, date: string) =>
  ({ kind: 'item', id, date, type: 'new', title: id, body: '' }) satisfies ChangelogFeedEntry;

// Newest first, as the feed comes
const ENTRIES = [
  entry('f', '2026-12-12T10:00:00.000Z'),
  entry('e', '2026-12-10T10:00:00.000Z'),
  entry('d', '2026-12-01T00:00:00.000Z'),
  entry('c', '2026-11-20T10:00:00.000Z'),
  entry('b', '2026-11-02T10:00:00.000Z'),
  entry('a', '2026-10-30T10:00:00.000Z'),
];

describe('groupChangelogByMonth', () => {
  it('groups a newest-first feed by UTC month', () => {
    const months = groupChangelogByMonth([
      feedEntry('c', '2026-12-01T00:00:00.000Z'),
      feedEntry('b', '2026-11-30T23:30:00.000Z'),
      feedEntry('a', '2026-11-02T10:00:00.000Z'),
    ]);
    expect(months.map((month) => [month.key, month.entries.map(({ id }) => id)])).toEqual([
      ['2026-12', ['c']],
      ['2026-11', ['b', 'a']],
    ]);
  });
});

describe('selectWhatsNew', () => {
  it('shows the latest five as unseen to someone who has never opened it', () => {
    expect(selectWhatsNew(ENTRIES, null)).toEqual({ unseen: true, entries: ENTRIES.slice(0, 5) });
  });

  it('shows everything newer than the last seen date as unseen', () => {
    expect(selectWhatsNew(ENTRIES, new Date('2026-12-01T00:00:00.000Z'))).toEqual({
      unseen: true,
      entries: ENTRIES.slice(0, 2),
    });
  });

  it('shows the latest five, already seen, once nothing is newer', () => {
    expect(selectWhatsNew(ENTRIES, new Date('2026-12-12T10:00:00.000Z'))).toEqual({
      unseen: false,
      entries: ENTRIES.slice(0, 5),
    });
  });

  it('has nothing unseen without entries', () => {
    expect(selectWhatsNew([], null)).toEqual({ unseen: false, entries: [] });
  });
});

describe('nextChangelogSeenAt', () => {
  const latest = new Date('2026-12-12T10:00:00.000Z');
  const shown = new Date('2026-12-10T10:00:00.000Z');

  it('stores the newest entry the user was shown', () => {
    expect(nextChangelogSeenAt(null, shown, latest)).toEqual(shown);
    expect(nextChangelogSeenAt(new Date('2026-12-01T00:00:00.000Z'), shown, latest)).toEqual(shown);
  });

  it('never passes the newest entry this server has', () => {
    expect(nextChangelogSeenAt(null, new Date('2026-12-20T00:00:00.000Z'), latest)).toEqual(latest);
  });

  it('never moves back, and stores nothing without entries', () => {
    expect(nextChangelogSeenAt(latest, shown, latest)).toBeNull();
    expect(nextChangelogSeenAt(shown, shown, latest)).toBeNull();
    expect(nextChangelogSeenAt(null, shown, undefined)).toBeNull();
  });
});

describe('toSeenDate', () => {
  it('reads dates and ISO strings and drops anything else', () => {
    expect(toSeenDate('2026-12-01T00:00:00.000Z')?.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(toSeenDate(new Date('2026-12-01T00:00:00.000Z'))?.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    for (const value of [null, undefined, '', 'not a date']) {
      expect(toSeenDate(value)).toBeNull();
    }
  });
});
