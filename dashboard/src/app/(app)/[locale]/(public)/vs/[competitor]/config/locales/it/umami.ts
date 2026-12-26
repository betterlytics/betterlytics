import { ComparisonLocaleContent } from '../..';

export const umami: ComparisonLocaleContent = {
  name: 'Umami',
  logo: '/tools/umami-logo.svg',
  seo: {
    title: 'Betterlytics vs Umami: Session replay e monitoraggio inclusi',
    description:
      'Confronta Betterlytics con Umami. Analytics privacy-first, più monitoraggio dell’uptime, pagine di stato e session replay in ogni piano. C’è un piano gratuito.',
  },
  hero: {
    title: 'Cerchi un’alternativa a Umami?',
    titleHighlight: 'alternativa',
    subtitle:
      'Ti piace la semplicità di Umami? Ottieni la stessa analytics leggera e privacy-first, più monitoraggio dell’uptime, pagine di stato e session replay in ogni piano.',
  },
  keyDifferentiators: [
    {
      title: 'Analisi del comportamento integrata',
      betterlytics:
        'Session replay e tracciamento dei percorsi utente ti mostrano esattamente come i visitatori interagiscono con il tuo sito. Entrambi inclusi in ogni piano, anche quello gratuito.',
      competitor:
        'Report sui percorsi utente in ogni piano. Su Umami Cloud, il session replay parte dal piano Business da $200/mese.',
    },
    {
      title: 'Monitoraggio dell’uptime integrato',
      betterlytics: 'Monitora Core Web Vitals e la disponibilità del sito dallo stesso dashboard delle analytics.',
      competitor: 'Misura i Core Web Vitals, ma non ha monitoraggio dell’uptime. Serve uno strumento separato.',
    },
    {
      title: 'Setup self-hosting più semplice',
      betterlytics: 'Distribuzione basata su Docker con configurazione minima. Operativo in pochi minuti.',
      competitor: 'Richiede PostgreSQL e diversi passaggi di configurazione manuale.',
    },
  ],
  comparison: {
    categories: [
      {
        name: 'Privacy e conformità',
        features: [
          { name: 'Tracciamento senza cookie', betterlytics: true, competitor: true },
          { name: 'GDPR-ready di default', betterlytics: true, competitor: true },
          { name: 'Nessun banner cookie necessario', betterlytics: true, competitor: true },
          { name: 'Hosting dei dati in UE', betterlytics: true, competitor: true },
          { name: 'Privacy-first di default', betterlytics: true, competitor: true },
          { name: 'Nessun tracciamento cross-site', betterlytics: true, competitor: true },
          { name: 'Open source', betterlytics: true, competitor: true },
        ],
      },
      {
        name: 'Performance e velocità',
        features: [
          { name: 'Dimensione dello script', betterlytics: '~3,5KB', competitor: '~4KB' },
          { name: 'Impatto sul caricamento', betterlytics: 'Minimo', competitor: 'Minimo' },
          { name: 'Funziona con ad blocker', betterlytics: true, competitor: true },
        ],
      },
      {
        name: 'Funzionalità di analytics',
        features: [
          { name: 'Dashboard in tempo reale', betterlytics: true, competitor: true },
          { name: 'Eventi personalizzati', betterlytics: true, competitor: true },
          { name: 'Proprietà globali', betterlytics: true, competitor: 'Tramite proprietà di sessione' },
          { name: 'Tracciamento campagne (UTM)', betterlytics: true, competitor: true },
          { name: 'Ricavi da Stripe e Polar', betterlytics: 'Da $9/mese', competitor: 'Solo Cloud, da $20/mese' },
          { name: 'Tracciamento link in uscita', betterlytics: true, competitor: true },
          { name: 'Analisi funnel', betterlytics: true, competitor: true },
          { name: 'Tracciamento dei percorsi utente', betterlytics: true, competitor: true },
          { name: 'Retention utenti', betterlytics: false, competitor: true },
          { name: 'Annotazioni', betterlytics: true, competitor: true },
          { name: 'Session replay', betterlytics: true, competitor: 'Da $200/mese' },
          { name: 'Heatmap', betterlytics: true, competitor: 'Da $200/mese' },
          { name: 'Monitoraggio performance', betterlytics: true, competitor: true },
          { name: 'Monitoraggio uptime', betterlytics: true, competitor: false },
          { name: 'Pagine di stato pubbliche', betterlytics: true, competitor: false },
          { name: 'Integrazioni di notifica (Slack, Discord, ecc.)', betterlytics: true, competitor: false },
        ],
      },
      {
        name: 'Facilità d’uso',
        features: [
          { name: 'Tempo di configurazione', betterlytics: '<5 minuti', competitor: '<5 minuti' },
          { name: 'Curva di apprendimento', betterlytics: 'Ridotta', competitor: 'Ridotta' },
          { name: 'Interfaccia semplice e intuitiva', betterlytics: true, competitor: true },
          { name: 'Conservazione dei dati', betterlytics: 'Fino a 5 anni', competitor: 'Da 6 mesi a 5 anni' },
        ],
      },
      {
        name: 'Prezzi e supporto',
        features: [
          { name: 'Piano gratuito disponibile', betterlytics: true, competitor: true },
          { name: 'Prezzi trasparenti', betterlytics: true, competitor: true },
          { name: 'Opzione self-hosting', betterlytics: true, competitor: true },
          { name: 'Supporto via email', betterlytics: true, competitor: 'Solo sui piani a pagamento' },
        ],
      },
      {
        name: 'AI e integrazioni',
        features: [
          { name: 'Server MCP', betterlytics: true, competitor: true },
        ],
      },
    ],
  },
  detailedComparison: [
    {
      title: 'Entrambi progettati per la privacy',
      content: `Umami e Betterlytics condividono lo stesso DNA: tracciamento senza cookie, conformità GDPR e nessun bisogno di banner per il consenso. Entrambi gli strumenti sono progettati per rispettare la privacy degli utenti fin dalle fondamenta.\n\nNessuno dei due richiede banner di consenso secondo il GDPR. Nessuno vende o condivide i tuoi dati. Se stai lasciando Google Analytics per motivi di privacy, entrambe sono ottime alternative. La scelta dipende dalle funzionalità di cui hai bisogno.`,
      icon: 'shield',
    },
    {
      title: 'Capire il “perché” dietro i numeri',
      content: `Umami mostra cosa è successo: visualizzazioni di pagina, referrer, eventi, conversioni e percorsi. Offre anche il session replay, ma su Umami Cloud parte dal piano Business da $200/mese.\n\nBetterlytics include il session replay in ogni piano, anche in quello gratuito. Puoi vedere come gli utenti interagiscono con il tuo sito, dove cliccano, quanto scorrono e dove incontrano frizioni. Ideale quando vuoi capire il comportamento, non solo contare le visite.`,
      icon: 'eye',
    },
    {
      title: 'Anticipa i problemi di downtime',
      content: `Umami misura i Core Web Vitals, ma non ha monitoraggio dell’uptime. Per controlli di uptime e avvisi è necessario uno strumento separato.\n\nBetterlytics include il monitoraggio dell’uptime e dei Core Web Vitals. Ricevi avvisi tramite Slack, Discord, Teams o webhook quando il sito è lento o non disponibile e puoi analizzare le performance insieme ai dati di traffico nello stesso dashboard.`,
      icon: 'gauge',
    },
    {
      title: 'Hosted o self-hosted',
      content: `Entrambi gli strumenti supportano il self-hosting. Umami utilizza PostgreSQL. Betterlytics utilizza Docker con ClickHouse.\n\nPer l’hosting gestito, entrambi hanno un piano gratuito. I piani a pagamento partono da $9/mese con Betterlytics e da $20/mese con Umami Cloud. Umami riserva il session replay al piano Business da $200/mese.`,
      icon: 'server',
    },
    {
      title: 'Dove Umami eccelle',
      content: `Umami è eccellente per un’analytics semplice e pulita. Offre report di retention utenti, dashboard pubbliche condivisibili e una solida community open source.\n\nBetterlytics è ideale se desideri anche monitoraggio dell’uptime, pagine di stato e session replay in ogni piano, insieme alle analytics. Stessa attenzione alla privacy, con qualche strumento in più incluso.`,
      icon: 'target',
    },
  ],
};
