import type { MetadataRoute } from 'next';
import type { SEOConfig } from '@/lib/seo';

export type LlmsSection = 'Product' | 'Trust and source code';

export interface PublicPage {
  path: string;
  /** Where the page's title and description live in the messages */
  namespace: string;
  structuredDataType: SEOConfig['structuredDataType'];
  sitemap: { changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']; priority: number };
  /** Its line in llms.txt: the page's own title and description, unless overridden here. False leaves it out. */
  llms: { section: LlmsSection; title?: string; description?: string } | false;
}

/**
 * Every public page. Its metadata, sitemap entry and llms.txt line all come from here, so a page can't be added to
 * one and forgotten in the others. Comparison pages and blog posts are listed from their own content.
 */
export const PUBLIC_PAGES = {
  root: {
    path: '/',
    namespace: 'public.root.seo',
    structuredDataType: 'website',
    sitemap: { changeFrequency: 'monthly', priority: 1 },
    llms: false,
  },
  features: {
    path: '/features',
    namespace: 'public.features.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'monthly', priority: 0.8 },
    llms: { section: 'Product' },
  },
  replay: {
    path: '/features/session-replay',
    namespace: 'landing.replay.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'monthly', priority: 0.8 },
    llms: { section: 'Product' },
  },
  errors: {
    path: '/features/error-tracking',
    namespace: 'landing.errors.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'monthly', priority: 0.8 },
    llms: { section: 'Product' },
  },
  vitals: {
    path: '/features/core-web-vitals',
    namespace: 'landing.vitals.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'monthly', priority: 0.8 },
    llms: { section: 'Product' },
  },
  uptime: {
    path: '/features/uptime-monitoring',
    namespace: 'landing.uptime.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'monthly', priority: 0.8 },
    llms: { section: 'Product' },
  },
  mcpServer: {
    path: '/features/mcp',
    namespace: 'landing.mcpServer.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'monthly', priority: 0.8 },
    llms: { section: 'Product' },
  },
  pricing: {
    path: '/pricing',
    namespace: 'public.pricing.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'monthly', priority: 0.8 },
    llms: { section: 'Product' },
  },
  changelog: {
    path: '/changelog',
    namespace: 'public.changelog.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'weekly', priority: 0.8 },
    llms: false,
  },
  about: {
    path: '/about',
    namespace: 'public.about.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'yearly', priority: 0.8 },
    llms: false,
  },
  contact: {
    path: '/contact',
    namespace: 'public.contact.seo',
    structuredDataType: 'contact',
    sitemap: { changeFrequency: 'yearly', priority: 0.8 },
    llms: false,
  },
  privacy: {
    path: '/privacy',
    namespace: 'public.privacy.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'monthly', priority: 0.4 },
    llms: { section: 'Trust and source code', description: 'How the hosted service handles data.' },
  },
  subprocessors: {
    path: '/subprocessors',
    namespace: 'public.subprocessors.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'monthly', priority: 0.3 },
    llms: {
      section: 'Trust and source code',
      description: 'Every provider, its purpose and where it keeps data.',
    },
  },
  terms: {
    path: '/terms',
    namespace: 'public.terms.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'monthly', priority: 0.4 },
    llms: false,
  },
  dpa: {
    path: '/dpa',
    namespace: 'public.dpa.seo',
    structuredDataType: 'webpage',
    sitemap: { changeFrequency: 'monthly', priority: 0.4 },
    llms: false,
  },
} as const satisfies Record<string, PublicPage>;
