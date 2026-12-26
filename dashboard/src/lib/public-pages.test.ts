import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PUBLIC_PAGES } from './public-pages';

const APP_DIR = path.join(process.cwd(), 'src/app');

// Comparison pages and blog posts are listed from their own content, and the demo is closed to crawlers
const LISTED_ELSEWHERE = /^\/(vs|blog|demo)(\/|$)/;

/** The URLs of the page files open to everyone. Route groups and [locale] aren't part of a URL. */
const publicRoutes = () =>
  fs
    .readdirSync(APP_DIR, { recursive: true, encoding: 'utf-8' })
    .filter(
      (file) =>
        path.basename(file) === 'page.tsx' && /\((public|landing)\)/.test(file) && !file.includes('(auth)'),
    )
    .map((file) => path.dirname(file).split(path.sep))
    .map((folders) => `/${folders.filter((folder) => !/^(\(.+\)|\[locale\])$/.test(folder)).join('/')}`)
    .filter((route) => !LISTED_ELSEWHERE.test(route));

describe('PUBLIC_PAGES', () => {
  it('has exactly the public pages that exist', () => {
    const listed = Object.values(PUBLIC_PAGES).map((page) => page.path);
    expect(listed.sort()).toEqual(publicRoutes().sort());
  });
});
