import { ComparisonLocaleContent } from '../..';

export const matomo: ComparisonLocaleContent = {
  name: 'Matomo Cloud',
  logo: '/tools/matomo-logo.svg',
  seo: {
    title: 'Betterlytics vs Matomo: Moderne og letvægts alternativ',
    description:
      'Sammenlign Betterlytics med Matomo Cloud. Moderne webanalyse uden kompleksitet, plugins eller serveradministration. Session replay og overvågning inkluderet. Gratis plan uden bindinger.',
  },

  hero: {
    title: 'Leder du efter et alternativ til Matomo?',
    titleHighlight: 'alternativ',
    subtitle:
      'Få moderne, lightweight analytics uden kompleksiteten. Ingen serveradministration og intet plugin-besvær.',
  },
  keyDifferentiators: [
    {
      title: 'Moderne arkitektur',
      betterlytics: 'Bygget fra bunden til det moderne web. Session replay og monitoring inkluderet som standard.',
      competitor: 'Startede i 2007 som Piwik. En moden platform med mange funktioner leveret via plugins.',
    },
    {
      title: 'Ingen plugins nødvendige',
      betterlytics:
        'Analytics, session replay, heatmaps og monitoring er inkluderet i alle planer og i den gratis self-hosted version.',
      competitor:
        'Heatmaps og session recordings er inkluderet i Cloud, men er betalte plugins, når du self-hoster.',
    },
    {
      title: 'Simpel prissætning',
      betterlytics: 'Gratis plan tilgængelig. Betalte planer fra $9/måned med alle moduler inkluderet.',
      competitor:
        'Self-hosted kræver infrastruktur og vedligeholdelse. Cloud starter fra €22/måned ($26) for 50.000 hits.',
    },
  ],
  comparison: {
    categories: [
      {
        name: 'Privatliv & compliance',
        features: [
          { name: 'Cookieless tracking', betterlytics: true, competitor: 'Valgfrit' },
          { name: 'GDPR-klar som standard', betterlytics: true, competitor: 'Med konfiguration' },
          { name: 'Ingen cookie-banner nødvendig', betterlytics: true, competitor: 'Med konfiguration' },
          { name: 'EU-hosting af data', betterlytics: true, competitor: true },
          { name: 'Privacy-first som standard', betterlytics: true, competitor: 'Valgfrit' },
          { name: 'Ingen cross-site tracking', betterlytics: true, competitor: true },
          { name: 'Fuld dataejerskab', betterlytics: true, competitor: true },
          { name: 'Open source', betterlytics: true, competitor: true },
          { name: 'Mulighed for self-hosting', betterlytics: true, competitor: true },
        ],
      },
      {
        name: 'Performance & hastighed',
        features: [
          { name: 'Script-størrelse', betterlytics: '~3,5KB', competitor: '~23KB' },
          { name: 'Indvirkning på sideindlæsning', betterlytics: 'Minimal', competitor: 'Moderat' },
          { name: 'Fungerer med ad blockers', betterlytics: true, competitor: 'Limited' },
        ],
      },
      {
        name: 'Analytics-funktioner',
        features: [
          { name: 'Real-time dashboard', betterlytics: true, competitor: true },
          { name: 'Custom events', betterlytics: true, competitor: true },
          { name: 'Global properties', betterlytics: true, competitor: 'Via brugerdefinerede dimensioner' },
          { name: 'Campaign tracking (UTM)', betterlytics: true, competitor: true },
          {
            name: 'Omsætning fra Stripe og Polar',
            betterlytics: 'Fra $9/måned',
            competitor: 'Via e-commerce-sporing',
          },
          { name: 'User journey tracking', betterlytics: true, competitor: true },
          { name: 'Funnel-analyse', betterlytics: true, competitor: true },
          { name: 'Session replay', betterlytics: true, competitor: true },
          { name: 'Heatmaps', betterlytics: true, competitor: true },
          { name: 'Performance monitoring', betterlytics: true, competitor: 'Kun sideindlæsningstider' },
          { name: 'Uptime monitoring', betterlytics: true, competitor: false },
          { name: 'Offentlige statussider', betterlytics: true, competitor: false },
          {
            name: 'Notifikationsintegrationer (Slack, Discord osv.)',
            betterlytics: true,
            competitor: 'E-mail, SMS, Slack',
          },
        ],
      },
      {
        name: 'Brugervenlighed',
        features: [
          { name: 'Opsætningstid', betterlytics: '<5 minutter', competitor: '<5 minutter' },
          { name: 'Indlæringskurve', betterlytics: 'Lav', competitor: 'Moderat' },
          { name: 'Simpelt og intuitivt interface', betterlytics: true, competitor: false },
          { name: 'Ingen kompleks konfiguration', betterlytics: true, competitor: false },
          { name: 'Dataopbevaring', betterlytics: 'Op til 5 år', competitor: '2 år rådata, rapporter for altid' },
        ],
      },
      {
        name: 'Pris & support',
        features: [
          { name: 'Gratis plan tilgængelig', betterlytics: true, competitor: false },
          { name: 'Transparent prissætning', betterlytics: true, competitor: 'Limited' },
          { name: 'Email-support', betterlytics: true, competitor: true },
        ],
      },
      {
        name: 'AI og integrationer',
        features: [
          { name: 'MCP-server', betterlytics: true, competitor: true },
        ],
      },
    ],
  },
  detailedComparison: [
    {
      title: 'Bygget til det moderne web',
      content: `Matomo startede som Piwik i 2007, hvor webbet så anderledes ud. Platformen er modnet over tid, men bærer stadig præg af ældre arkitektur. Funktioner er løbende blevet tilføjet, nogle som plugins og andre direkte i platformen.\n\nBetterlytics er designet fra bunden til det moderne web. Lightweight som standard, session replay inkluderet og optimeret til Core Web Vitals. Ingen legacy-kompleksitet, bare rene analytics bygget til nutidens web.`,
      icon: 'sparkles',
    },
    {
      title: 'Privatliv uden konfiguration',
      content: `Matomo kan konfigureres til cookieless tracking og GDPR-compliance. Det fungerer godt, når det er sat korrekt op. Men opsætningen kræver tid, og løbende compliance kræver vedligeholdelse.\n\nBetterlytics er privacy-first fra start. Cookieless som standard, GDPR-klar uden konfiguration og alt data er hostet i EU. Du får fordelene uden at skulle læse lange konfigurationsguides.`,
      icon: 'shield',
    },
    {
      title: 'Den reelle pris på "gratis"',
      content: `Matomos self-hosted version er gratis at downloade, men du betaler med serveromkostninger, vedligeholdelse og premium plugins som session recording. Matomo Cloud starter fra €22/måned ($26) for 50.000 hits og stiger med trafikken.\n\nBetterlytics tilbyder en gratis plan til mindre sites. Betalte planer starter fra $9/måned, og alle planer inkluderer session replay og monitoring uden add-on-gebyrer. Det, du ser, er det, du betaler.`,
      icon: 'dollar',
    },
    {
      title: 'Alt samlet ét sted',
      content: `Matomo Cloud dækker analytics og session recording, men har ingen uptime monitoring. Interfacet er kraftfuldt, men kan føles overvældende.\n\nBetterlytics samler analytics, session replay, uptime monitoring med advarsler via Slack, Discord og Teams, samt performance tracking ét sted. Ét overskueligt interface, og ingen plugins der skal købes.`,
      icon: 'layers',
    },
  ],
  cta: {
    eyebrow: 'Simplify Your Stack',
    title: 'Ready for Analytics Without the Complexity?',
    subtitle: 'No plugins. No server maintenance. Just clean analytics that works.',
    buttonText: 'Start Free Trial',
  },
};
