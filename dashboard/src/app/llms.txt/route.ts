import { getCompetitorData, getCompetitorSlugs } from '@/app/(app)/[locale]/(public)/vs/[competitor]/config';
import { EVENT_STEPS, freePlan, listedPlans, offerFor } from '@/lib/billing/catalog';
import { isClientFeatureEnabled } from '@/lib/client-feature-flags';
import { env } from '@/lib/env';

export const dynamic = 'force-static';

/** One plain line per comparison page: the pages' own descriptions are for search results and have prices typed in. */
const COMPARISON_NOTES: Record<string, string> = {
  'google-analytics': 'Consent, script size, data ownership, ease of use and cost.',
  matomo: 'Setup, privacy configuration, plugins and cost.',
  umami: 'Session replay, uptime monitoring, hosting options, and where Umami is stronger.',
  posthog: 'Scope, script size, cookies, pricing, and where PostHog does more.',
  plausible: 'Shared privacy approach, session replay, monitoring, pricing, and when Plausible fits better.',
  'fathom-analytics': 'Shared privacy approach, session replay, funnels, pricing, and where Fathom does more.',
};

function comparisonLinks() {
  return getCompetitorSlugs()
    .map((slug) => {
      const link = `- [Betterlytics vs ${getCompetitorData(slug)?.name}](${env.PUBLIC_BASE_URL}/vs/${slug})`;
      return COMPARISON_NOTES[slug] ? `${link}: ${COMPARISON_NOTES[slug]}` : link;
    })
    .join('\n');
}

function lowestPaidPrice() {
  const cents = listedPlans().flatMap((plan) => {
    const offer = offerFor(plan, EVENT_STEPS[0], 'USD');
    return offer.kind === 'paid' ? [offer.cents] : [];
  });
  return `$${Math.min(...cents) / 100}`;
}

function llmsTxt() {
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

- [Features](${url}/features): Full feature list, grouped by area.
- [Pricing](${url}/pricing): Plans, limits and billing questions.
- [MCP server](${url}/features/mcp): Ask Claude, Cursor and other AI tools about your own data.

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
- [Privacy policy](${url}/privacy): How the hosted service handles data.
- [Subprocessors](${url}/subprocessors): Every provider, its purpose and where it keeps data.
- [Source code](https://github.com/betterlytics/betterlytics): Main repository.
`;
}

export function GET() {
  if (!isClientFeatureEnabled('isCloud')) {
    // Next can't cache an empty body, so self-host would log a cache error on every request
    return new Response('Not Found', { status: 404 });
  }
  return new Response(llmsTxt(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
