import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { SupportedLanguages } from '@/constants/i18n';
import {
  CHANGELOG_ITEM_LANGUAGES,
  ChangelogItemFileSchema,
  type ChangelogEntryData,
  type ChangelogFeedEntry,
  type ChangelogItemFile,
  type ChangelogItemType,
  type ChangelogRoundup,
  type WhatsNewEntry,
} from '@/entities/system/changelog.entities';
import { readImageSize, readPublicAsset } from '@/content/assets';
import { ITEMS_DIR, MERGE_DATES_FILE, readMergeDates } from './merge-dates.mjs';
import { changelogEntriesEn } from './locales/en';
import { changelogEntriesDa } from './locales/da';
import { changelogEntriesIt } from './locales/it';
import { changelogEntriesNb } from './locales/nb';

const ITEM_FILE = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/;

export const WHATS_NEW_LIMIT = 10;

type ChangelogItemSource = Omit<ChangelogItemFile, 'image'> & {
  id: string;
  image?: { src: string; width: number; height: number };
};
type DatedItemSource = ChangelogItemSource & { date: string };

function attempt<T>(read: () => T): T | undefined {
  try {
    return read();
  } catch {
    return undefined;
  }
}

/** Throws on any invalid item, so the unit tests stop a broken one before it merges. */
export function parseChangelogItem(
  file: string,
  raw: string,
  readAsset: (src: string) => Uint8Array | undefined,
): ChangelogItemSource {
  const id = ITEM_FILE.exec(file)?.[1];
  if (!id) {
    throw new Error(`Changelog item ${file}: name it <id>.json, the id in lowercase words joined by hyphens`);
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (error) {
    throw new Error(`Changelog item ${file} is not valid JSON: ${(error as Error).message}`);
  }
  const parsed = ChangelogItemFileSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error(`Changelog item ${file} is invalid:\n${z.prettifyError(parsed.error)}`);
  }

  const { image, ...item } = parsed.data;
  if (!image) {
    return { ...item, id };
  }
  const bytes = image.startsWith(`/changelog/${id}/`) ? readAsset(image) : undefined;
  if (!bytes) {
    throw new Error(`Changelog item ${file}: its image ${image} must be a file in public/changelog/${id}/`);
  }
  const size = readImageSize(bytes);
  if (!size?.width || !size.height) {
    throw new Error(`Changelog item ${file}: its image ${image} is not an image file`);
  }
  return { ...item, id, image: { src: image, width: size.width, height: size.height } };
}

let gitDates: Record<string, string> = {};

/** In production the image build ships the dates; in development they come straight from git. */
function readItemDates(dashboardDir: string, ids: readonly string[]): Record<string, string> {
  const fromBuild = () =>
    attempt(() => JSON.parse(fs.readFileSync(path.join(dashboardDir, MERGE_DATES_FILE), 'utf8')));
  if (process.env.NODE_ENV === 'production') {
    return fromBuild() ?? {};
  }
  // git log blocks for a moment, so it only runs again once there is an item it hasn't dated
  if (ids.some((id) => !(id in gitDates))) {
    gitDates = attempt(() => readMergeDates(dashboardDir)) ?? fromBuild() ?? {};
  }
  return gitDates;
}

function undatedItemDate(file: string, itemPath: string) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      `Changelog item ${file} has no merge date: run scripts/changelog-dates.mjs before the image build`,
    );
  }
  // Not committed yet, so it is still being written
  return fs.statSync(itemPath).mtime.toISOString();
}

function loadItems(): DatedItemSource[] {
  const dashboardDir = process.cwd();
  const itemsDir = path.join(dashboardDir, ITEMS_DIR);
  const publicDir = path.join(dashboardDir, 'public');
  const files = fs.existsSync(itemsDir) ? fs.readdirSync(itemsDir).filter((file) => !file.startsWith('.')) : [];
  const dates = readItemDates(
    dashboardDir,
    files.map((file) => path.basename(file, '.json')),
  );

  return files.flatMap((file) => {
    const itemPath = path.join(itemsDir, file);
    try {
      const item = parseChangelogItem(file, fs.readFileSync(itemPath, 'utf8'), (src) =>
        readPublicAsset(publicDir, src),
      );
      return [{ ...item, date: dates[item.id] ?? undatedItemDate(file, itemPath) }];
    } catch (error) {
      // What's new renders on every dashboard page, so a broken item that ships anyway is left out, not fatal
      if (process.env.NODE_ENV !== 'production') {
        throw error;
      }
      console.error(error);
      return [];
    }
  });
}

const LEGACY_ENTRIES: Record<SupportedLanguages, readonly ChangelogEntryData[]> = {
  en: changelogEntriesEn,
  da: changelogEntriesDa,
  it: changelogEntriesIt,
  nb: changelogEntriesNb,
};

const LEGACY_NEW_SECTIONS = new Set([
  'new-features',
  'launch',
  'totp',
  'funnels',
  'social-login',
  'gravatar',
  'dashboard-localization',
  'italian-localization',
  'outbound-links',
  'core-web-vitals',
  'weekly-heatmap',
  'guided-onboarding',
  'live-demo-workspace',
  'wordpress',
  'project-kickoff',
  'performance-architecture',
  'foundations',
  'v122-session-replay',
]);

const LEGACY_FIXED_SECTIONS = new Set(['fixes', 'bug-fixes']);

/** Release entries mixed topics, so each of their sections is filed under the type that fits it best. */
export function legacySectionType(sectionId: string): ChangelogItemType {
  const topic = sectionId.replace(/^v\d+-/, '');
  if (LEGACY_NEW_SECTIONS.has(sectionId) || LEGACY_NEW_SECTIONS.has(topic)) {
    return 'new';
  }
  return LEGACY_FIXED_SECTIONS.has(topic) ? 'fixed' : 'improved';
}

function toRoundup({ metadata, sections }: ChangelogEntryData): ChangelogRoundup {
  return {
    id: metadata.version,
    date: `${metadata.releasedAt}T00:00:00.000Z`,
    title: metadata.title,
    summary: metadata.summary,
    sections: sections.map((section) => ({ ...section, type: legacySectionType(section.id) })),
  };
}

function isItemLanguage(locale: string): locale is (typeof CHANGELOG_ITEM_LANGUAGES)[number] {
  return (CHANGELOG_ITEM_LANGUAGES as readonly string[]).includes(locale);
}

function localizeItem(item: DatedItemSource, locale: SupportedLanguages): ChangelogFeedEntry {
  // A language added to the app later shows items in English, so adding it doesn't invalidate every item
  const text = isItemLanguage(locale) ? item[locale] : item.en;
  return {
    kind: 'item',
    id: item.id,
    type: item.type,
    date: item.date,
    title: text.title,
    body: text.body,
    details: text.details,
    image: item.image && { ...item.image, alt: text.imageAlt ?? '' },
  };
}

function newestFirst(a: ChangelogFeedEntry, b: ChangelogFeedEntry) {
  return b.date.localeCompare(a.date) || a.id.localeCompare(b.id);
}

function buildFeed(locale: SupportedLanguages): ChangelogFeedEntry[] {
  const items = loadItems().map((item) => localizeItem(item, locale));
  const roundups = LEGACY_ENTRIES[locale].map((entry): ChangelogFeedEntry => ({
    kind: 'roundup',
    ...toRoundup(entry),
  }));
  return [...items, ...roundups].sort(newestFirst);
}

const feedCache = new Map<SupportedLanguages, ChangelogFeedEntry[]>();

export function getChangelogFeed(locale: SupportedLanguages): ChangelogFeedEntry[] {
  if (process.env.NODE_ENV !== 'production') {
    return buildFeed(locale);
  }
  let feed = feedCache.get(locale);
  if (!feed) {
    feed = buildFeed(locale);
    feedCache.set(locale, feed);
  }
  return feed;
}

export function getWhatsNewEntries(locale: SupportedLanguages): WhatsNewEntry[] {
  return getChangelogFeed(locale)
    .slice(0, WHATS_NEW_LIMIT)
    .map((entry) =>
      entry.kind === 'item'
        ? {
            id: entry.id,
            date: entry.date,
            type: entry.type,
            title: entry.title,
            text: entry.body,
            image: entry.image,
          }
        : { id: entry.id, date: entry.date, title: entry.title, text: entry.summary },
    );
}

export function getLatestChangelogDate(): Date | undefined {
  const [latest] = getChangelogFeed('en');
  return latest ? new Date(latest.date) : undefined;
}
