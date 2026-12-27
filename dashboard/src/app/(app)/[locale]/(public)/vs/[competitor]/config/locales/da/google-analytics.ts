import { ComparisonLocaleContent } from '../..';

export const googleAnalytics: ComparisonLocaleContent = {
  name: 'Google Analytics',
  logo: '/tools/google_analytics-logo.svg',
  seo: {
    title: 'Betterlytics vs Google Analytics: open source-alternativ',
    description:
      'Sammenlign Betterlytics med Google Analytics 4. Cookiefrit, open source og hostet i EU, med session replay, fejlsporing og oppetid inkluderet.',
  },
  hero: {
    title: 'Leder du efter et alternativ til Google Analytics?',
    titleHighlight: 'alternativ',
    subtitle:
      'Et lightweight, privacy-first alternativ til Google Analytics. Ingen cookies, ingen bannere, ingen unødvendig kompleksitet.',
  },
  keyDifferentiators: [
    {
      title: 'Ingen cookie-bannere',
      betterlytics: 'Cookieless som standard. Dine besøgende kan browse frit uden afbrydelser.',
      competitor:
        'Kræver typisk samtykkebannere, hvilket kan skade brugeroplevelsen og reducere datakvaliteten, når brugere fravælger.',
    },
    {
      title: 'Lynhurtig',
      betterlytics: '3,5KB script der loader øjeblikkeligt uden påvirkning af sidens performance.',
      competitor: '~100KB+ script afhængigt af opsætning. Ofte blokeret af ad blockers.',
    },
    {
      title: 'Dine data, dine regler',
      betterlytics:
        'Du ejer dine data. De deles eller sælges aldrig. Hostet i EU med op til 5 års dataopbevaring.',
      competitor:
        'Google kan bruge aggregerede data til at forbedre annoncering og relaterede services. Explorations og funnel-rapporter går kun 14 måneder tilbage.',
    },
  ],
  comparison: {
    categories: [
      {
        name: 'Privatliv & compliance',
        features: [
          { name: 'Cookieless tracking', betterlytics: true, competitor: false },
          { name: 'GDPR-klar som standard', betterlytics: true, competitor: false },
          { name: 'Ingen cookie-banner nødvendig', betterlytics: true, competitor: false },
          { name: 'EU-hosting af data', betterlytics: true, competitor: false },
          { name: 'Privacy-first som standard', betterlytics: true, competitor: false },
          { name: 'Ingen cross-site tracking', betterlytics: true, competitor: false },
          { name: 'Fuld dataejerskab', betterlytics: true, competitor: false },
          { name: 'Open source', betterlytics: true, competitor: false },
        ],
      },
      {
        name: 'Performance & hastighed',
        features: [
          { name: 'Script-størrelse', betterlytics: '~3,5KB', competitor: '~100KB+' },
          { name: 'Indvirkning på sideindlæsning', betterlytics: 'Minimal', competitor: 'Mærkbar' },
          { name: 'Fungerer med ad blockers', betterlytics: true, competitor: false },
        ],
      },
      {
        name: 'Analytics-funktioner',
        features: [
          { name: 'Real-time dashboard', betterlytics: true, competitor: true },
          { name: 'Custom events', betterlytics: true, competitor: true },
          { name: 'Global properties', betterlytics: true, competitor: 'Via brugeregenskaber' },
          { name: 'Funnel-analyse', betterlytics: true, competitor: true },
          { name: 'User journey tracking', betterlytics: true, competitor: true },
          { name: 'Campaign tracking (UTM)', betterlytics: true, competitor: true },
          {
            name: 'Omsætning fra Stripe og Polar',
            betterlytics: 'Fra $9/måned',
            competitor: 'Via e-commerce-events',
          },
          { name: 'Udgående link tracking', betterlytics: true, competitor: true },
          { name: 'Session replay', betterlytics: true, competitor: false },
          { name: 'Heatmaps', betterlytics: true, competitor: false },
          { name: 'Performance monitoring', betterlytics: true, competitor: false },
          { name: 'Uptime monitoring', betterlytics: true, competitor: false },
          { name: 'Offentlige statussider', betterlytics: true, competitor: false },
          { name: 'Ingen data-sampling', betterlytics: true, competitor: false },
          { name: 'Notifikationsintegrationer (Slack, Discord osv.)', betterlytics: true, competitor: false },
        ],
      },
      {
        name: 'Brugervenlighed',
        features: [
          { name: 'Opsætningstid', betterlytics: '<5 minutter', competitor: '30+ minutter' },
          { name: 'Indlæringskurve', betterlytics: 'Lav', competitor: 'Stejl' },
          { name: 'Simpelt og intuitivt interface', betterlytics: true, competitor: false },
          { name: 'Ingen kompleks konfiguration', betterlytics: true, competitor: false },
          { name: 'Dataopbevaring', betterlytics: 'Op til 5 år', competitor: '14 måneder (explorations)' },
        ],
      },
      {
        name: 'Pris & support',
        features: [
          { name: 'Gratis plan tilgængelig', betterlytics: true, competitor: true },
          { name: 'Transparent prissætning', betterlytics: true, competitor: false },
          { name: 'Email-support', betterlytics: true, competitor: 'Limited' },
          { name: 'BigQuery-export', betterlytics: false, competitor: true },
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
      title: 'Privatliv der bare fungerer',
      content: `Google Analytics bruger cookies, kræver samtykkebannere under GDPR og har været genstand for afgørelser fra europæiske datatilsyn. Flere EU-myndigheder har rejst bekymringer om dataoverførsler til USA.\n\nBetterlytics er privacy-first fra dag ét. Ingen cookies og ingen samtykkebannere. Alle data hostes i EU. Du er GDPR-klar fra start.`,
      icon: 'shield',
    },
    {
      title: 'Sidehastighed betyder noget',
      content: `Google Analytics-scripts har en størrelse på over 130KB og laver ekstra requests, som kan gøre din side langsommere. Det kan påvirke både SEO og brugeroplevelsen. Det er ofte blokeret af ad blockers og privacy tools, så du mister data alligevel.\n\nVores script fylder ca. 3,5KB og er mere end 97% mindre. Det loader asynkront uden påvirkning af sidehastighed. Ad blockers blokerer os ikke, da vi ikke er en del af annonceindustrien, så du får mere komplet data.`,
      icon: 'zap',
    },
    {
      title: 'Din data forbliver din',
      content: `Når du bruger Google Analytics, fungerer Google som databehandler og kan anvende aggregerede data til at forbedre sine services. Hvis datadeling er slået til, hjælper din trafik også med at forbedre Googles annonceværktøjer.\n\nMed Betterlytics er din data din. Vi hverken deler, sælger eller bruger dem til andet end dine analytics. Vi er ikke i annoncebranchen. Du betaler for en service, og vi leverer den.`,
      icon: 'lock',
    },
    {
      title: 'Simpelt fra dag ét',
      content: `GA4 er komplekst. Datastrømme, events, konverteringer og et forvirrende interface. Indlæringskurven er stejl, og mange hjemmeside-ejere forstår aldrig deres egne analytics fuldt ud.\n\nOpsætning af Betterlytics tager 5 minutter. Tilføj scriptet, og du er i gang. Dashboardet viser de vigtigste metrics i et overskueligt interface. Ingen træning er nødvendigt for at forstå og anvende vores Dashboard.`,
      icon: 'sparkles',
    },
    {
      title: 'Ingen skjulte omkostninger',
      content: `Google Analytics er "gratis", men den skjulte pris er din data. Enterprise-funktioner? GA360 har ingen offentlig pris; du skal kontakte Googles salgsteam.\n\nBetterlytics er transparent og starter fra $9/måned med en gratis plan. Session replay, heatmaps, fejlsporing og monitoring er inkluderet i alle planer. Ingen overraskelser og ingen datamæssige kompromiser.`,
      icon: 'dollar',
    },
    {
      title: 'Mere end analytics',
      content: `GA fokuserer udelukkende på analytics. Du har brug for separate værktøjer til uptime monitoring, session replay og performance tracking. Flere værktøjer betyder mere kompleksitet.\n\nBetterlytics samler det hele. Analytics, session replay, uptime monitoring med advarsler via Slack, Discord og Teams, samt performance tracking. Ét dashboard og én privacy-first platform til alt, du har brug for.`,
      icon: 'layers',
    },
  ],
  cta: {
    eyebrow: 'Skift i dag',
    title: 'Klar til at forlade Google Analytics?',
    subtitle: 'Slut dig til tusindvis, der er skiftet til privacy-first analytics uden at miste indsigt.',
    buttonText: 'Start gratis prøveperiode',
  },
};
