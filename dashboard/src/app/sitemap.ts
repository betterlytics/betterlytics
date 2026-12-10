import { MetadataRoute } from 'next';
import { getBlogPosts } from '@/content/blog';
import { env } from '@/lib/env';
import { isClientFeatureEnabled } from '@/lib/client-feature-flags';
import { SUPPORTED_LANGUAGES, type SupportedLanguages } from '@/constants/i18n';
import { getCompetitorSlugs } from './(app)/[locale]/(public)/vs/[competitor]/config';

type PageCfg = {
  path: string;
  changeFrequency: MetadataRoute.Sitemap[0]['changeFrequency'];
  priority: number;
  localized: boolean;
};

const STATIC_PAGES: PageCfg[] = [
  // Localized public pages
  { path: '/', changeFrequency: 'monthly', priority: 1, localized: true },
  { path: '/about', changeFrequency: 'yearly', priority: 0.8, localized: true },
  { path: '/contact', changeFrequency: 'yearly', priority: 0.8, localized: true },
  { path: '/privacy', changeFrequency: 'monthly', priority: 0.4, localized: true },
  { path: '/terms', changeFrequency: 'monthly', priority: 0.4, localized: true },
  { path: '/dpa', changeFrequency: 'monthly', priority: 0.4, localized: true },
  { path: '/changelog', changeFrequency: 'weekly', priority: 0.8, localized: true },
  { path: '/pricing', changeFrequency: 'monthly', priority: 0.8, localized: true },
  { path: '/features', changeFrequency: 'monthly', priority: 0.8, localized: true },
  { path: '/features/uptime-monitoring', changeFrequency: 'monthly', priority: 0.8, localized: true },
  { path: '/features/session-replay', changeFrequency: 'monthly', priority: 0.8, localized: true },
  { path: '/features/error-tracking', changeFrequency: 'monthly', priority: 0.8, localized: true },
  { path: '/features/core-web-vitals', changeFrequency: 'monthly', priority: 0.8, localized: true },
  { path: '/features/mcp', changeFrequency: 'monthly', priority: 0.8, localized: true },
  { path: '/subprocessors', changeFrequency: 'monthly', priority: 0.3, localized: true },

  /****************** PUBLIC PAGES ******************/

  // Non-localized docs
  { path: '/docs', changeFrequency: 'weekly', priority: 0.8, localized: false },
  { path: '/docs/installation', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/installation/cloud-hosting', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/installation/self-hosting', changeFrequency: 'monthly', priority: 0.6, localized: false },
  { path: '/docs/integration', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/integration/custom-events', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/integration/global-properties', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/integration/dynamic-urls', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/integration/outbound-links', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/integration/web-vitals', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/integration/session-replay', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/integration/heatmaps', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/integration/errors', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/integration/custom-status-page-domain', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/referrers', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/geography', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/campaigns', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/user-journey', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/devices', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/events', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/funnels', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/metrics-glossary', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/filtering', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/outbound-links', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/web-vitals', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/errors', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/session-replay', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/heatmaps', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/monitoring', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/status-pages', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/email-reports', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/integrations', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/mcp', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/stats-api', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/dashboard/stats-api-reference', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/pricing', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/pricing/upgrading', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/pricing/changing-plans', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/pricing/managing-subscription', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/pricing/cancellation', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/troubleshooting', changeFrequency: 'monthly', priority: 0.8, localized: false },
  { path: '/docs/faq', changeFrequency: 'monthly', priority: 0.8, localized: false },
];

// Generate comparison pages dynamically
const getComparisonPages = (): PageCfg[] => {
  return getCompetitorSlugs().map((slug) => ({
    path: `/vs/${slug}`,
    changeFrequency: 'monthly' as const,
    priority: 0.8,
    localized: true,
  }));
};

const PAGES: PageCfg[] = [...STATIC_PAGES, ...getComparisonPages()];

const localizedPath = (path: string, locale: SupportedLanguages) => {
  if (locale === env.NEXT_PUBLIC_DEFAULT_LANGUAGE) return path;
  return path === '/' ? `/${locale}` : `/${locale}${path}`;
};

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = env.PUBLIC_BASE_URL;
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [];

  if (!env.ALLOW_CRAWLING) {
    return entries;
  }

  for (const page of PAGES) {
    if (!page.localized) {
      entries.push({
        url: `${baseUrl}${page.path}`,
        lastModified: now,
        changeFrequency: page.changeFrequency,
        priority: page.priority,
      });
      continue;
    }

    const languages: Record<string, string> = {};
    for (const alt of SUPPORTED_LANGUAGES) {
      languages[alt] = `${baseUrl}${localizedPath(page.path, alt)}`;
    }
    languages['x-default'] = `${baseUrl}${page.path}`;

    // one entry per language, each listing every alternate, as Google's hreflang sitemap format expects
    for (const locale of SUPPORTED_LANGUAGES) {
      entries.push({
        url: languages[locale],
        lastModified: now,
        changeFrequency: page.changeFrequency,
        priority: page.priority,
        alternates: { languages },
      });
    }
  }

  const posts = isClientFeatureEnabled('isCloud') ? getBlogPosts() : [];
  if (posts.length > 0) {
    entries.push({
      url: `${baseUrl}/blog`,
      lastModified: posts[0].publishedAt,
      changeFrequency: 'weekly',
      priority: 0.7,
    });
  }
  for (const post of posts) {
    entries.push({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: post.updatedAt ?? post.publishedAt,
      changeFrequency: 'monthly',
      priority: 0.7,
    });
  }

  return entries;
}
