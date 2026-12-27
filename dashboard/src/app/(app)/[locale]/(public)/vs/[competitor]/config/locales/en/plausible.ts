import { ComparisonLocaleContent } from '../..';

export const plausible: ComparisonLocaleContent = {
  name: 'Plausible',
  logo: '/tools/plausible-logo.png',
  seo: {
    title: 'Betterlytics vs Plausible: More Features, Same Privacy',
    description:
      'Compare Betterlytics to Plausible. Same privacy focus, plus session replay, uptime monitoring and user journeys on every plan. Free tier, paid plans from $9/month.',
  },
  hero: {
    title: 'Looking for a Plausible Alternative?',
    titleHighlight: 'Alternative',
    subtitle:
      'Same privacy-first approach as Plausible, plus session replay, uptime monitoring, and user journeys on every plan.',
  },
  keyDifferentiators: [
    {
      title: 'Session Replay Included',
      betterlytics: 'Watch real user sessions to understand behavior and fix issues.',
      competitor: 'No session replay. Privacy-focused, but limits behavioral insights.',
    },
    {
      title: 'User Journey Tracking',
      betterlytics: 'Visualize how users navigate through your site page by page. Included on every plan.',
      competitor: 'User journeys and funnels need the Business plan, from $19/month.',
    },
    {
      title: 'Built-in Monitoring',
      betterlytics: 'Uptime monitoring and performance tracking included.',
      competitor: 'Analytics only. Monitoring requires separate tools.',
    },
  ],
  comparison: {
    categories: [
      {
        name: 'Privacy & Compliance',
        features: [
          { name: 'Cookieless tracking', betterlytics: true, competitor: true },
          { name: 'GDPR-ready by default', betterlytics: true, competitor: true },
          { name: 'No cookie banner needed', betterlytics: true, competitor: true },
          { name: 'EU data hosting', betterlytics: true, competitor: true },
          { name: 'Privacy-first by default', betterlytics: true, competitor: true },
          { name: 'No cross-site tracking', betterlytics: true, competitor: true },
          { name: 'Open source', betterlytics: true, competitor: true },
        ],
      },
      {
        name: 'Performance & Speed',
        features: [
          { name: 'Script size', betterlytics: '~3.5KB', competitor: '~2.5KB' },
          { name: 'Page load impact', betterlytics: 'Minimal', competitor: 'Minimal' },
          { name: 'Works with ad blockers', betterlytics: true, competitor: 'Partial' },
        ],
      },
      {
        name: 'Analytics Features',
        features: [
          { name: 'Real-time dashboard', betterlytics: true, competitor: true },
          { name: 'Custom events', betterlytics: true, competitor: true },
          { name: 'Global properties', betterlytics: true, competitor: true },
          { name: 'Funnel analysis', betterlytics: true, competitor: true },
          { name: 'Campaign tracking (UTM)', betterlytics: true, competitor: true },
          {
            name: 'Revenue from Stripe and Polar',
            betterlytics: 'From $9/month',
            competitor: 'Via custom events, Business plan only',
          },
          { name: 'Outbound link tracking', betterlytics: true, competitor: true },
          { name: 'User journey tracking', betterlytics: true, competitor: 'Business plan only' },
          { name: 'Annotations', betterlytics: true, competitor: true },
          { name: 'Session replay', betterlytics: true, competitor: false },
          { name: 'Heatmaps', betterlytics: true, competitor: false },
          { name: 'Client-side error tracking', betterlytics: true, competitor: false },
          { name: 'Performance monitoring', betterlytics: true, competitor: false },
          { name: 'Uptime monitoring', betterlytics: true, competitor: false },
          { name: 'Public status pages', betterlytics: true, competitor: false },
          {
            name: 'Notification integrations (Slack, Discord, etc.)',
            betterlytics: true,
            competitor: 'Email/Slack reports',
          },
        ],
      },
      {
        name: 'Ease of Use',
        features: [
          { name: 'Setup time', betterlytics: '<5 minutes', competitor: '<5 minutes' },
          { name: 'Learning curve', betterlytics: 'Gentle', competitor: 'Gentle' },
          { name: 'Simple, intuitive interface', betterlytics: true, competitor: true },
          { name: 'No complex configuration', betterlytics: true, competitor: true },
          { name: 'Data retention', betterlytics: 'Up to 5 years', competitor: 'Unlimited' },
        ],
      },
      {
        name: 'Pricing & Support',
        features: [
          { name: 'Free tier available', betterlytics: true, competitor: false },
          { name: 'Transparent pricing', betterlytics: true, competitor: true },
          { name: 'Self-hosting option', betterlytics: true, competitor: true },
          { name: 'Email support', betterlytics: true, competitor: true },
        ],
      },
      {
        name: 'AI & Integrations',
        features: [
          { name: 'MCP server', betterlytics: true, competitor: false },
        ],
      },
    ],
  },
  detailedComparison: [
    {
      title: 'Same Values, Different Toolsets',
      content: `Plausible and Betterlytics share the same DNA: privacy-first, lightweight, no cookies, GDPR-ready out of the box. Both are great alternatives to Google Analytics if privacy matters to you.\n\nThe difference? Betterlytics includes session replay and monitoring, plus user journeys on every plan. Plausible keeps things minimal on purpose. If you need behavioral insights beyond pageviews and conversions, we've got you covered.`,
      icon: 'shield',
    },
    {
      title: 'Privacy-Safe Session Replay',
      content: `Plausible skips session replay entirely to stay maximally private. Fair choice. But it means you can't see where users click, where they get stuck, or why they leave.\n\nWe include session replay while staying cookieless and privacy-compliant. No cross-site tracking, you control what gets recorded. The behavioral insights you need with strong privacy safeguards.`,
      icon: 'eye',
    },
    {
      title: 'One Tool Instead of Three',
      content: `Plausible does core analytics really well: pageviews, referrers, conversions, funnels. Clean and focused. But when you need uptime monitoring or performance tracking, you're adding more tools.\n\nBetterlytics bundles analytics, session replay, user journeys, and monitoring with alerts via Slack, Discord, and more in one place. One dashboard, one bill, same privacy standards across everything.`,
      icon: 'layers',
    },
    {
      title: 'Pricing Breakdown',
      content: `Plausible starts at $9/month for 10,000 pageviews. No free tier on hosted, though self-hosting is free if you handle the infrastructure.\n\nBetterlytics paid plans also start at $9/month, and there's a free tier for smaller sites. You get session replay, monitoring, user journeys included. More features for the same price.`,
      icon: 'dollar',
    },
    {
      title: 'When Plausible Fits Better',
      content: `Plausible keeps its scope intentionally narrow: privacy-first traffic analytics with a famously minimalist UI. If you just need pageviews, referrers, and conversion goals with zero extra surface area, Plausible's focused product and established brand might be the more comfortable choice.\n\nBetterlytics adds session replay, performance insights, and monitoring without abandoning that privacy baseline. User journeys come with every plan. If you're ready for deeper behavior insight and fewer vendors, the extra capability is already built in; no extra tools to stitch together.`,
      icon: 'target',
    },
  ],
};
