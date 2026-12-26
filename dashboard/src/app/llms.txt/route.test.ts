import { describe, expect, it, vi } from 'vitest';
import sitemap from '@/app/sitemap';
import { PUBLIC_PAGES } from '@/lib/public-pages';
import { GET } from './route';

const BASE_URL = 'https://betterlytics.io';

const flags = vi.hoisted(() => ({ isCloud: true }));

vi.mock('@/lib/env', () => ({
  env: { PUBLIC_BASE_URL: 'https://betterlytics.io', ALLOW_CRAWLING: true, NEXT_PUBLIC_DEFAULT_LANGUAGE: 'en' },
}));
vi.mock('@/lib/client-feature-flags', () => ({ isClientFeatureEnabled: () => flags.isCloud }));
vi.mock('next-intl/server', async () => {
  const { createTranslator } = await import('next-intl');
  const { default: messages } = await import('../../../messages/en.json');
  return {
    getTranslations: async ({ namespace }: { namespace: never }) =>
      createTranslator({ locale: 'en', messages, namespace }),
  };
});

const llmsTxt = async () => (await GET()).text();

describe('llms.txt', () => {
  it('is served on cloud only', async () => {
    flags.isCloud = false;
    expect((await GET()).status).toBe(404);
    flags.isCloud = true;
    expect((await GET()).status).toBe(200);
  });

  it('fills in the free plan limit and the lowest paid price', async () => {
    expect(await llmsTxt()).toMatch(/free plan with [\d,]+ events a month; paid plans from \$[\d.]+ a month/);
  });

  it("uses a page's own title and description, and its overrides where set", async () => {
    const text = await llmsTxt();
    expect(text).toContain(`](${BASE_URL}${PUBLIC_PAGES.uptime.path}): Uptime monitoring with alerts in Slack`);
    expect(text).toContain(`](${BASE_URL}/privacy): ${PUBLIC_PAGES.privacy.llms.description}\n`);
  });

  it('only links to pages that are in the sitemap, each with a description', async () => {
    const pages = new Set(sitemap().map((entry) => entry.url));
    const docsIndex = `${BASE_URL}/docs/llms.txt`;
    const lines = (await llmsTxt()).split('\n').filter((line) => line.startsWith(`- [`));

    for (const line of lines) {
      const [, url] = line.match(/^- \[[^\]]+\]\(([^)]+)\): \S/) ?? [];
      expect(url, line).toBeDefined();
      if (url.startsWith(BASE_URL) && url !== docsIndex) expect(pages, line).toContain(url);
    }
  });
});
