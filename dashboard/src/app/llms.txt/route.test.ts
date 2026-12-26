import { describe, expect, it, vi } from 'vitest';
import { getCompetitorSlugs } from '@/app/(app)/[locale]/(public)/vs/[competitor]/config';
import sitemap from '@/app/sitemap';
import { GET } from './route';

const BASE_URL = 'https://betterlytics.io';

const flags = vi.hoisted(() => ({ isCloud: true }));

vi.mock('@/lib/env', () => ({
  env: { PUBLIC_BASE_URL: 'https://betterlytics.io', ALLOW_CRAWLING: true, NEXT_PUBLIC_DEFAULT_LANGUAGE: 'en' },
}));
vi.mock('@/lib/client-feature-flags', () => ({ isClientFeatureEnabled: () => flags.isCloud }));

describe('llms.txt', () => {
  it('is served on cloud only', () => {
    flags.isCloud = false;
    expect(GET().status).toBe(404);
    flags.isCloud = true;
    expect(GET().status).toBe(200);
  });

  it('fills in the free plan limit and the lowest paid price', async () => {
    expect(await GET().text()).toMatch(/free plan with [\d,]+ events a month; paid plans from \$[\d.]+ a month/);
  });

  // A new competitor is listed automatically, but its line in COMPARISON_NOTES is written by hand
  it.each(getCompetitorSlugs())('describes the %s comparison', async (slug) => {
    expect(await GET().text()).toMatch(new RegExp(`\\]\\(${BASE_URL}/vs/${slug}\\): \\S`));
  });

  it('only links to pages that are in the sitemap', async () => {
    const pages = new Set(sitemap().map((entry) => entry.url));
    const links = [...(await GET().text()).matchAll(/\]\((https:\/\/betterlytics\.io[^)]*)\)/g)].map(
      ([, url]) => url,
    );
    const docsIndex = `${BASE_URL}/docs/llms.txt`;

    expect(links).toContain(docsIndex);
    expect(links.filter((url) => url !== docsIndex && !pages.has(url))).toEqual([]);
  });
});
