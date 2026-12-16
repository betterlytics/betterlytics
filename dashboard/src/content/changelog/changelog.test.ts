import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { CHANGELOG_ITEM_LANGUAGES } from '@/entities/system/changelog.entities';
import { getChangelogFeed, legacySectionType, parseChangelogItem } from './index';
import { changelogEntriesEn } from './locales/en';
import { ITEMS_DIR, parseMergeLog } from './merge-dates.mjs';
import { pngHeader } from '@/test/png';

const TEXT = { title: 'A short title', body: 'A sentence on what changed.' };
const VALID = { type: 'new', en: TEXT, da: TEXT, nb: TEXT, it: TEXT };
const IMAGE = '/changelog/a-thing/screen.png';
const WITH_IMAGE = {
  type: 'new',
  image: IMAGE,
  ...Object.fromEntries(
    CHANGELOG_ITEM_LANGUAGES.map((language) => [language, { ...TEXT, imageAlt: 'The screen' }]),
  ),
};

const noAsset = () => undefined;
const parse = (
  item: unknown,
  readAsset: (src: string) => Uint8Array | undefined = noAsset,
  file = 'a-thing.json',
) => parseChangelogItem(file, JSON.stringify(item), readAsset);

describe('parseChangelogItem', () => {
  it('parses a valid item and takes its id from the file name', () => {
    expect(parse(VALID)).toMatchObject({ id: 'a-thing', type: 'new', en: TEXT });
  });

  it('rejects file names that are not a lowercase hyphenated id', () => {
    for (const file of ['A-Thing.json', 'a_thing.json', 'a--thing.json', 'a-thing.md']) {
      expect(() => parse(VALID, noAsset, file)).toThrow(/name it <id>\.json/);
    }
  });

  it('rejects invalid JSON', () => {
    expect(() => parseChangelogItem('a-thing.json', '{ "type": ', noAsset)).toThrow(/not valid JSON/);
  });

  it('rejects a typed date, unknown types, missing languages and text past its limit', () => {
    const withoutNb = Object.fromEntries(Object.entries(VALID).filter(([key]) => key !== 'nb'));
    for (const item of [
      { ...VALID, date: '2026-12-01' },
      { ...VALID, type: 'security' },
      withoutNb,
      { ...VALID, en: { ...TEXT, title: 'x'.repeat(81) } },
      { ...VALID, da: { ...TEXT, body: ' ' } },
      { ...VALID, it: { ...TEXT, details: [] } },
    ]) {
      expect(() => parse(item)).toThrow(/is invalid/);
    }
  });

  it('accepts an image in public/changelog/<id>/ with alt text in every language, sized from the file', () => {
    const item = parse(WITH_IMAGE, (src) => (src === IMAGE ? pngHeader(1600, 900) : undefined));
    expect(item.image).toEqual({ src: IMAGE, width: 1600, height: 900 });
  });

  it('rejects an image without alt text everywhere, outside its folder, missing or not an image', () => {
    const asset = () => pngHeader(1600, 900);
    expect(() => parse({ ...WITH_IMAGE, da: TEXT }, asset)).toThrow(/imageAlt in every language/);
    expect(() => parse({ ...VALID, en: { ...TEXT, imageAlt: 'Nothing' } }, asset)).toThrow(
      /imageAlt needs an image/,
    );
    expect(() => parse({ ...WITH_IMAGE, image: '/images/screen.png' }, asset)).toThrow(
      /must be a file in public\/changelog\/a-thing\//,
    );
    expect(() => parse(WITH_IMAGE)).toThrow(/must be a file/);
    expect(() => parse(WITH_IMAGE, () => Buffer.from('not an image'))).toThrow(/is not an image file/);
  });
});

describe('changelog feed', () => {
  const itemFiles = fs.readdirSync(path.join(process.cwd(), ITEMS_DIR)).filter((file) => !file.startsWith('.'));

  it('fails on a broken item, except in production, where it is left out so pages still render', () => {
    const dashboardDir = fs.mkdtempSync(path.join(os.tmpdir(), 'changelog-'));
    const itemsDir = path.join(dashboardDir, ITEMS_DIR);
    fs.mkdirSync(itemsDir, { recursive: true });
    fs.writeFileSync(path.join(itemsDir, 'a-thing.json'), JSON.stringify(VALID));
    fs.writeFileSync(path.join(itemsDir, 'broken.json'), '{');
    fs.writeFileSync(
      path.join(dashboardDir, 'src/content/changelog/merge-dates.json'),
      JSON.stringify({ 'a-thing': '2026-12-20T09:00:00.000Z' }),
    );
    vi.spyOn(process, 'cwd').mockReturnValue(dashboardDir);
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => getChangelogFeed('en')).toThrow(/broken\.json is not valid JSON/);

      vi.stubEnv('NODE_ENV', 'production');
      const items = getChangelogFeed('en').filter((entry) => entry.kind === 'item');
      expect(items.map((entry) => entry.id)).toEqual(['a-thing']);
      expect(logged).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
      fs.rmSync(dashboardDir, { recursive: true, force: true });
    }
  });

  it('reads every item, keeps every release entry as history and puts the newest first, in every language', () => {
    for (const locale of CHANGELOG_ITEM_LANGUAGES) {
      const feed = getChangelogFeed(locale);
      expect(feed.filter((entry) => entry.kind === 'item')).toHaveLength(itemFiles.length);
      expect(feed.filter((entry) => entry.kind === 'roundup')).toHaveLength(changelogEntriesEn.length);
      const dates = feed.map((entry) => entry.date);
      expect(dates).toEqual(dates.toSorted().reverse());
    }
  });

  it('files the sections of release entries under a type', () => {
    expect(legacySectionType('new-features')).toBe('new');
    expect(legacySectionType('v122-session-replay')).toBe('new');
    expect(legacySectionType('funnels')).toBe('new');
    expect(legacySectionType('v150-fixes')).toBe('fixed');
    expect(legacySectionType('bug-fixes')).toBe('fixed');
    expect(legacySectionType('improvements')).toBe('improved');
    expect(legacySectionType('security')).toBe('improved');
  });
});

describe('parseMergeLog', () => {
  it('dates each item by the newest commit that added it, in UTC', () => {
    const log = [
      '',
      '2026-12-10T15:04:05+01:00\n\ndashboard/src/content/changelog/items/b-thing.json\n',
      '2026-12-01T09:00:00+01:00\n\ndashboard/src/content/changelog/items/a-thing.json\ndashboard/src/content/changelog/items/b-thing.json\n',
    ].join('\0');
    expect(parseMergeLog(log)).toEqual({
      'b-thing': '2026-12-10T14:04:05.000Z',
      'a-thing': '2026-12-01T08:00:00.000Z',
    });
  });

  it('reads nothing from an empty log', () => {
    expect(parseMergeLog('')).toEqual({});
  });
});
