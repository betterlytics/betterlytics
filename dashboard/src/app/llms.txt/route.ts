import { getTranslations } from 'next-intl/server';
import { getCompetitorData, getCompetitorSlugs } from '@/app/(app)/[locale]/(public)/vs/[competitor]/config';
import { EVENT_STEPS, freePlan, listedPlans, offerFor } from '@/lib/billing/catalog';
import { isClientFeatureEnabled } from '@/lib/client-feature-flags';
import { env } from '@/lib/env';
import { PUBLIC_PAGES, type LlmsSection, type PublicPage } from '@/lib/public-pages';

export const dynamic = 'force-static';

const link = (title: string, path: string, description?: string) =>
  `- [${title}](${env.PUBLIC_BASE_URL}${path})${description ? `: ${description}` : ''}`;

async function pageLinks(section: LlmsSection) {
  const links = await Promise.all(
    Object.values(PUBLIC_PAGES).map(async ({ path, namespace, llms }) => {
      const entry: PublicPage['llms'] = llms;
      if (!entry || entry.section !== section) return [];
      const t = await getTranslations({ locale: 'en', namespace });
      // Page titles can end in the brand name, as in "Subprocessors | Betterlytics"
      return [link(entry.title ?? t('title').split(' | ')[0], path, entry.description ?? t('description'))];
    }),
  );
  return links.flat().join('\n');
}

const comparisonLinks = () =>
  getCompetitorSlugs()
    .map((slug) => {
      const competitor = getCompetitorData(slug);
      return link(`Betterlytics vs ${competitor?.name}`, `/vs/${slug}`, competitor?.seo?.description);
    })
    .join('\n');

function lowestPaidPrice() {
  const cents = listedPlans().flatMap((plan) => {
    const offer = offerFor(plan, EVENT_STEPS[0], 'USD');
    return offer.kind === 'paid' ? [offer.cents] : [];
  });
  return `$${Math.min(...cents) / 100}`;
}

async function llmsTxt() {
  const url = env.PUBLIC_BASE_URL;
  const freeEvents = freePlan().bands[0].events.toLocaleString('en-US');

  return `# Betterlytics

> Open-source, cookieless web analytics with session replay, error tracking, Core Web Vitals and uptime monitoring in one tool. Hosted in the EU or self-hosted.

- License: AGPL-3.0.
- Price: free plan with ${freeEvents} events a month; paid plans from ${lowestPaidPrice()} a month; self-hosting is free.
- AI access: an MCP server is included on every plan.
- Good fit: teams that want privacy-friendly analytics, session replay, errors and uptime in one place.
- Not a fit: teams that need feature flags, A/B tests, surveys, mobile app analytics, BigQuery export or reports on returning visitors.

## Product

${await pageLinks('Product')}

## Comparisons

${comparisonLinks()}

## Documentation

- [All documentation pages](${url}/docs/llms.txt): Index of every docs page.
- [Cloud quick start](${url}/docs/installation/cloud-hosting): Add the script tag or npm package and check the first data.
- [Self-hosting](${url}/docs/installation/self-hosting): Requirements, Docker setup and updates.
- [Custom events](${url}/docs/integration/custom-events): Send events with properties, with framework examples.
- [MCP setup](${url}/docs/dashboard/mcp): Server address, sign-in, tokens and example questions.
- [FAQ](${url}/docs/faq): Short answers on privacy, plans, the script and data retention.

## Trust and source code

- [How visitors are counted without cookies](${url}/blog/how-we-count-visitors-without-cookies): What is stored, for how long, and the known limits.
${await pageLinks('Trust and source code')}
- [Source code](https://github.com/betterlytics/betterlytics): Main repository.
`;
}

export async function GET() {
  if (!isClientFeatureEnabled('isCloud')) {
    // Next can't cache an empty body, so self-host would log a cache error on every request
    return new Response('Not Found', { status: 404 });
  }
  return new Response(await llmsTxt(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
