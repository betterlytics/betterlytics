import {
  CHANGELOG_ITEM_TYPES,
  type ChangelogFeedEntry,
  type ChangelogItemType,
  type WhatsNewEntry,
} from '@/entities/system/changelog.entities';

export const WHATS_NEW_RECENT_LIMIT = 5;

export type ChangelogFilter = 'all' | ChangelogItemType;

export const CHANGELOG_FILTERS: readonly ChangelogFilter[] = ['all', ...CHANGELOG_ITEM_TYPES];

export function toChangelogFilter(value: unknown): ChangelogFilter {
  return CHANGELOG_FILTERS.includes(value as ChangelogFilter) ? (value as ChangelogFilter) : 'all';
}

export type ChangelogMonth = {
  /** YYYY-MM in UTC */
  key: string;
  entries: ChangelogFeedEntry[];
};

/** Groups a newest-first feed by the UTC month of each entry. */
export function groupChangelogByMonth(entries: readonly ChangelogFeedEntry[]): ChangelogMonth[] {
  const months: ChangelogMonth[] = [];
  for (const entry of entries) {
    const key = entry.date.slice(0, 7);
    const current = months.at(-1);
    if (current?.key === key) {
      current.entries.push(entry);
    } else {
      months.push({ key, entries: [entry] });
    }
  }
  return months;
}

export type WhatsNewSelection = {
  unseen: boolean;
  entries: readonly WhatsNewEntry[];
};

/**
 * The entries newer than what the user last saw, or the latest few when there are none. Someone who has never
 * opened What's new gets the latest few as unseen.
 */
export function selectWhatsNew(entries: readonly WhatsNewEntry[], seenAt: Date | null): WhatsNewSelection {
  const latest = entries.slice(0, WHATS_NEW_RECENT_LIMIT);
  if (!seenAt) {
    return { unseen: latest.length > 0, entries: latest };
  }
  const unseen = entries.filter((entry) => new Date(entry.date) > seenAt);
  return unseen.length > 0 ? { unseen: true, entries: unseen } : { unseen: false, entries: latest };
}

/**
 * The seen date to store after the user was shown entries up to `shownUpTo`. It never passes the newest entry this
 * server has, since a deploy can lag behind the page that was open, and never moves back.
 */
export function nextChangelogSeenAt(current: Date | null, shownUpTo: Date, latest: Date | undefined): Date | null {
  if (!latest) {
    return null;
  }
  const seenAt = shownUpTo < latest ? shownUpTo : latest;
  return current && current >= seenAt ? null : seenAt;
}

export function toSeenDate(value: Date | string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
