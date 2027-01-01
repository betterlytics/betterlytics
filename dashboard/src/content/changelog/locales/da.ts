import type { ChangelogEntryData } from '@/entities/system/changelog.entities';

const v170ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.7.0',
    releasedAt: '2027-01-01',
    title: 'Stats-API & opdaterede MCP-forespørgsler',
    summary:
      'Du kan nu hente din statistik fra dine egne scripts med Stats-API. MCP-værktøjerne til forespørgsler bruger den samme motor, så nogle MCP-tal ændrer sig, og enkelte forespørgsler giver nu en fejl.',
  },
  sections: [
    {
      id: 'v170-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Med Stats-API kan dine egne scripts og værktøjer hente et dashboards statistik. Det er inkluderet i Plus, Business og Enterprise.',
            'Opret og tilbagekald API-nøgler under den nye API-fane i dashboardets indstillinger.',
            'MCP-forespørgsler kan nu gruppere data pr. minut, uge, måned og år, og brugerdefinerede perioder kan være op til 5 år lange.',
          ],
        },
      ],
    },
    {
      id: 'v170-mcp-changes',
      title: 'Ændringer i MCP-forespørgsler',
      blocks: [
        {
          type: 'list',
          items: [
            'Hvis du har gemte prompts eller rapporter, der bruger MCP, så tjek dem: Nogle af tallene ændrer sig. De gamle feltnavne virker stadig, bortset fra de to, der er nævnt nedenfor.',
            'Når du filtrerer på kanal, henvisning eller kampagne, tælles nu alle sidevisninger i de matchende sessioner, så antallet af sidevisninger kan være meget højere end før.',
            'Når du opdeler på kanal, tælles hver session nu under den kanal, der førte til besøget, så klik inde på dit website ikke længere tæller som en kanal for sig.',
            'Når du filtrerer en side fra og tæller besøgende, udelades nu alle sessioner, der har besøgt siden. Når du filtrerer på en side i query_sessions, tælles nu kun sidevisninger af den side.',
            'Perioden 1y dækker nu de 365 hele dage før i dag.',
            'Datoer bruger den tidszone, du beder om, i stedet for UTC, tal afrundes ikke længere, og rater uden data er tomme i stedet for 0.',
            'Disse forespørgsler giver nu en fejl, der fortæller, hvad du skal ændre: sidevisninger pr. kanal eller indgangsside, scrolldybde eller tid på siden uden en side, tidsserier med de nyeste først, timedata for mere end 7 dage og datoer sendt sammen med en fast periode.',
            'Felterne event_type og referrer_search_term er fjernet.',
            'MCP er nu begrænset til 600 forespørgsler i timen for hvert dashboard.',
          ],
        },
      ],
    },
  ],
};

const v170ChangelogModalDa: ChangelogEntryData = {
  metadata: v170ChangelogEntryDa.metadata,
  sections: [
    {
      id: 'v170-modal-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Med Stats-API kan dine egne scripts og værktøjer hente et dashboards statistik. Det er inkluderet i Plus, Business og Enterprise.',
            'Opret og tilbagekald API-nøgler under den nye API-fane i dashboardets indstillinger.',
            'MCP-forespørgsler kan nu gruppere data pr. minut, uge, måned og år, og brugerdefinerede perioder kan være op til 5 år lange.',
          ],
        },
      ],
    },
    {
      id: 'v170-modal-mcp-changes',
      title: 'Ændringer i MCP-forespørgsler',
      blocks: [
        {
          type: 'list',
          items: [
            'Nogle MCP-tal ændrer sig, så tjek dine gemte prompts og rapporter.',
            'Når du filtrerer på kanal, henvisning eller kampagne, tælles nu alle sidevisninger i de matchende sessioner.',
            'Nogle forespørgsler, f.eks. sidevisninger pr. kanal, giver nu en fejl, der fortæller, hvad du skal ændre. Se hele listen i vores changelog.',
          ],
        },
      ],
    },
  ],
};

const v161ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.6.1',
    releasedAt: '2026-12-12',
    title: 'Årlig betaling & et mere detaljeret verdenskort',
    summary:
      'Plus og Business kan nu betales årligt med 2 måneder gratis. Denne udgivelse tilføjer også snesevis af manglende lande og områder til verdenskortet, viser landenes navne, når du filtrerer på land, og retter et par mindre fejl.',
  },
  sections: [
    {
      id: 'v161-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: ['Du kan nu betale årligt for Plus og Business og få 2 måneder gratis.'],
        },
      ],
    },
    {
      id: 'v161-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Verdenskortet er blevet mere detaljeret og viser nu snesevis af lande og områder, der manglede før, f.eks. Hongkong, Singapore og mange østater.',
            'Når du filtrerer på land, vises landene nu med navn og flag i stedet for landekoder, og du kan søge på navn.',
            'Heatmaps gemmer nu færre detaljer om hvert klik.',
            'Diverse forbedringer af brugervenligheden på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v161-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Når du skifter plan, tager e-mailadvarslerne om dit forbrug nu udgangspunkt i din nye event-grænse.',
            'Besøg fra in-app-browsere på iOS vises nu med Safari-ikonet i stedet for Chrome, og TikToks in-app-browser har fået sit eget ikon.',
          ],
        },
      ],
    },
    {
      id: 'v161-security',
      title: 'Sikkerhed',
      blocks: [
        {
          type: 'list',
          items: ['Generelle sikkerheds- og afhængighedsopdateringer for at holde Betterlytics stabil og sikker.'],
        },
      ],
    },
  ],
};

const v161ChangelogModalDa: ChangelogEntryData = {
  metadata: v161ChangelogEntryDa.metadata,
  sections: [
    {
      id: 'v161-modal-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: ['Du kan nu betale årligt for Plus og Business og få 2 måneder gratis.'],
        },
      ],
    },
    {
      id: 'v161-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Verdenskortet viser nu snesevis af lande og områder, der manglede før.',
            'Når du filtrerer på land, vises landene med navn og flag i stedet for koder.',
            'Heatmaps gemmer nu færre detaljer om hvert klik.',
            'Diverse forbedringer af brugervenligheden på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v161-modal-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'E-mailadvarsler om forbrug tager udgangspunkt i din nye event-grænse, når du skifter plan.',
            'In-app-browsere på iOS vises med Safari-ikonet i stedet for Chrome.',
          ],
        },
      ],
    },
    {
      id: 'v161-modal-security',
      title: 'Sikkerhed',
      blocks: [
        {
          type: 'list',
          items: ['Generelle sikkerheds- og afhængighedsopdateringer for at holde Betterlytics stabil og sikker.'],
        },
      ],
    },
  ],
};

const v160ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.6.0',
    releasedAt: '2026-11-29',
    title: 'Klik-heatmaps & MCP-login',
    summary:
      'Betterlytics har nu heatmaps, der viser, hvor de besøgende klikker på hver side, og du kan forbinde MCP-klienter som Claude og Cursor blot ved at logge ind. Denne udgivelse gør også MCP-tokens til personlige adgangstokens, som alle medlemmer kan oprette.',
  },
  sections: [
    {
      id: 'v160-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Heatmaps er her. Se, hvor de besøgende klikker på hver side, både på computer, tablet og mobil.',
            'Heatmaps vises oven på en optagelse af siden, som du laver direkte fra dashboardet, og du kan skifte mellem tidligere optagelser.',
            'Du bestemmer selv, om heatmaps skal slås til, og klikkene bliver ikke koblet til den enkelte besøgende eller session.',
            'Forbind Claude, Cursor og andre MCP-klienter til Betterlytics blot ved at logge ind, og vælg, hvilke dashboards de skal have adgang til.',
            'Du kan administrere dine MCP-forbindelser under den nye MCP-fane i brugerindstillingerne.',
          ],
        },
      ],
    },
    {
      id: 'v160-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'MCP-tokens er nu personlige adgangstokens, som alle medlemmer selv kan oprette i deres brugerindstillinger, også dem, der kun har læseadgang. En token kan kun se det samme som den person, der har oprettet den.',
            'Du kan ændre, hvilke dashboards en token har adgang til, uden at skulle lave en ny.',
            'Eksisterende MCP-tokens tilhører nu det medlem, der har oprettet dem, og holder op med at virke, hvis vedkommende ikke længere er medlem af dashboardet.',
            'Ejere og administratorer kan slå MCP-adgang fra for et dashboard og se alle forbindelser og tokens, der har adgang til det.',
          ],
        },
      ],
    },
  ],
};

const v160ChangelogModalDa: ChangelogEntryData = {
  metadata: v160ChangelogEntryDa.metadata,
  sections: [
    {
      id: 'v160-modal-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Heatmaps er her. Se, hvor de besøgende klikker på hver side, både på computer, tablet og mobil.',
            'Heatmaps vises oven på en optagelse af siden, som du laver direkte fra dashboardet, og du kan skifte mellem tidligere optagelser.',
            'Du bestemmer selv, om heatmaps skal slås til, og klikkene bliver ikke koblet til den enkelte besøgende eller session.',
            'Forbind Claude, Cursor og andre MCP-klienter til Betterlytics blot ved at logge ind, og vælg, hvilke dashboards de skal have adgang til.',
            'Du kan administrere dine MCP-forbindelser under den nye MCP-fane i brugerindstillingerne.',
          ],
        },
      ],
    },
    {
      id: 'v160-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'MCP-tokens er nu personlige adgangstokens, som alle medlemmer selv kan oprette i deres brugerindstillinger, også dem, der kun har læseadgang. En token kan kun se det samme som den person, der har oprettet den.',
            'Du kan ændre, hvilke dashboards en token har adgang til, uden at skulle lave en ny.',
            'Eksisterende MCP-tokens tilhører nu det medlem, der har oprettet dem, og holder op med at virke, hvis vedkommende ikke længere er medlem af dashboardet.',
            'Ejere og administratorer kan slå MCP-adgang fra for et dashboard og se alle forbindelser og tokens, der har adgang til det.',
          ],
        },
      ],
    },
  ],
};

const v154ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.4',
    releasedAt: '2026-11-25',
    title: 'Renere data & rettelser til verdenskortet',
    summary:
      'Færre besøg fra bots ender i din statistik, og ugyldige egenskaber på brugerdefinerede hændelser håndteres nu bedre. Denne udgivelse gør det også nemmere at trække samtykke til session replay tilbage og retter fejl på verdenskortet og i nøgletallene under Henvisninger.',
  },
  sections: [
    {
      id: 'v154-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Bot-filteret fanger nu flere automatiserede besøg.',
            'Ugyldige egenskaber på brugerdefinerede hændelser håndteres nu bedre.',
            'Når en besøgende trækker sit samtykke til session replay tilbage, stopper optagelsen nu med det samme, også i andre åbne faner.',
            'Når du sletter et dashboard, bliver adresser og egne domæner til dets statussider nu frigivet, så de kan bruges igen.',
            'Diverse forbedringer af brugervenligheden på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v154-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Rettet et problem, hvor lande med besøgende nogle gange kunne blive vist som sorte på verdenskortet.',
            'Nøgletallene under Henvisninger tæller ikke længere den samme session flere gange.',
          ],
        },
      ],
    },
    {
      id: 'v154-security',
      title: 'Sikkerhed',
      blocks: [
        {
          type: 'list',
          items: ['Generelle sikkerheds- og afhængighedsopdateringer for at holde Betterlytics stabil og sikker.'],
        },
      ],
    },
  ],
};

const v154ChangelogModalDa: ChangelogEntryData = {
  metadata: v154ChangelogEntryDa.metadata,
  sections: [
    {
      id: 'v154-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Bot-filteret fanger nu flere automatiserede besøg.',
            'Ugyldige egenskaber på brugerdefinerede hændelser håndteres nu bedre.',
            'Når en besøgende trækker sit samtykke til session replay tilbage, stopper optagelsen nu med det samme, også i andre åbne faner.',
            'Når du sletter et dashboard, bliver adresser og egne domæner til dets statussider nu frigivet, så de kan bruges igen.',
            'Diverse forbedringer af brugervenligheden på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v154-modal-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Rettet et problem, hvor lande med besøgende nogle gange kunne blive vist som sorte på verdenskortet.',
            'Nøgletallene under Henvisninger tæller ikke længere den samme session flere gange.',
          ],
        },
      ],
    },
    {
      id: 'v154-modal-security',
      title: 'Sikkerhed',
      blocks: [
        {
          type: 'list',
          items: ['Generelle sikkerheds- og afhængighedsopdateringer for at holde Betterlytics stabil og sikker.'],
        },
      ],
    },
  ],
};

const v153ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.3',
    releasedAt: '2026-11-08',
    title: 'Forbedret overvågning & finpudset kort',
    summary:
      'Sidemenuen viser nu, når en monitor er nede, og oppetidsprocenterne er mere præcise og ens, uanset hvor du ser dem. Denne udgivelse blokerer også en bølge af referrer spam, finpudser geografikortet og retter en håndfuld fejl i overvågningen og under Henvisninger.',
  },
  sections: [
    {
      id: 'v153-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Menupunktet Overvågning i sidemenuen viser nu en rød prik, så længe en af dine monitorer er nede.',
            'Perioder, hvor en monitor ikke blev tjekket, tæller ikke længere med som oppetid eller nedetid.',
            'Når du sletter en monitor, får du nu en advarsel, hvis den bruges på en statusside.',
            'Uptime-tjek er nu mere pålidelige.',
            'Bot-filteret blokerer nu en bølge af referrer spam, der dukkede op som falske besøg blandt dine henvisninger.',
            'Pop op-vinduer og filtre på geografikortet bliver ikke længere skjult bag andre dele af siden.',
            'Diverse forbedringer af brugervenligheden på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v153-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Rettet et problem, hvor oppetidsprocenterne kunne variere en smule fra sted til sted.',
            'Besøgende fra Svalbard tælles nu korrekt med under Norge.',
            'Alarmindstillingerne på en monitor viser nu korrekt, hvem e-mailalarmerne sendes til.',
            'Filtre på henvisningskilde viser nu korrekt kategoriens navn, f.eks. "AI" eller "Søgning".',
            'Rækker med "Ukendt" i tabellen under Henvisninger viser ikke længere den sammenligningsværdi, der hører til direkte trafik.',
          ],
        },
      ],
    },
  ],
};

const v153ChangelogModalDa: ChangelogEntryData = {
  metadata: v153ChangelogEntryDa.metadata,
  sections: [
    {
      id: 'v153-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'En rød prik i sidemenuen viser, når en monitor er nede.',
            'Perioder, hvor en monitor ikke blev tjekket, tæller ikke længere med i oppetiden.',
            'Sletter du en monitor, får du en advarsel, hvis den bruges på en statusside.',
            'Mere pålidelige uptime-tjek.',
            'En bølge af referrer spam bliver nu blokeret.',
            'Pop op-vinduer og filtre på geografikortet bliver ikke længere skjult.',
            'Diverse forbedringer af brugervenligheden på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v153-modal-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Oppetidsprocenterne er nu ens overalt.',
            'Besøgende fra Svalbard tælles korrekt med under Norge.',
            'Alarmindstillingerne på monitorer viser den rigtige e-mailmodtager.',
            'Filtre på henvisningskilde viser det rigtige kategorinavn.',
            'Ukendte henvisninger viser ikke længere sammenligningsværdien for direkte trafik.',
          ],
        },
      ],
    },
  ],
};

const v152ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.2',
    releasedAt: '2026-10-28',
    title: 'AI-trafik & registrering af rage clicks',
    summary:
      'Besøg fra AI-assistenter som ChatGPT og Claude har nu deres egen trafikkategori, og session replay kan registrere rage clicks, så du nemmere kan finde frustrerede besøgende. Denne udgivelse indeholder også smartere filterforslag, et nyt MCP-værktøj til nøgletal for sessioner, tydeligere SSL-alarmer og en række tidszonerettelser.',
  },
  sections: [
    {
      id: 'v152-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Besøg fra AI-assistenter som ChatGPT, Claude, Gemini, Perplexity og Copilot er nu flyttet til deres egen AI-kategori.',
            'Session replay registrerer nu rage clicks (raseriklik), når en besøgende klikker på det samme sted igen og igen i hurtig rækkefølge.',
            'Du kan nu skjule og vise annotationer på oversigtsgrafen.',
            'Statussider kan nu bruge en gennemsigtig header, der går i ét med siden.',
            'Med et nyt MCP-værktøj kan din AI-assistent rapportere om afvisningsprocent, besøgstid, sider pr. session samt indgangs- og udgangssider, opdelt efter enhed, placering, henvisningskilde eller kampagne.',
          ],
        },
      ],
    },
    {
      id: 'v152-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Filterforslag viser nu op til 200 værdier med de hyppigste øverst.',
            "Session replays gemmer ikke længere query-strengen eller #-fragmentet i sidernes URL'er.",
            'Session replay optager nu mere pålideligt, når besøgende hurtigt skifter mellem sider.',
            'Afspilleren til session replay har fået et opfrisket udseende med blandt andet en ny markør og klikanimationer.',
            'Når en monitor fejler på grund af et problem med SSL-certifikatet, angiver dens alarmer og hændelser nu præcis, hvad der er galt.',
            'Når du logger ind, kommer du nu tilbage til den side, du prøvede at åbne.',
            'Diverse forbedringer af brugervenligheden på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v152-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Grafer følger nu din valgte tidszone mere konsekvent.',
            'Filtre behandler nu % og _ som almindelige tegn. Tidligere kunne tegnene fungere som skjulte wildcards og matche mere end det, du havde skrevet. Brug * som wildcard.',
            'Når opsamling af konsolfejl er slået til, vises fejl fra console.error nu med deres rigtige besked og stack trace i stedet for {}.',
          ],
        },
      ],
    },
  ],
};

const v152ChangelogModalDa: ChangelogEntryData = {
  metadata: v152ChangelogEntryDa.metadata,
  sections: [
    {
      id: 'v152-modal-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Besøg fra AI-assistenter har nu deres egen AI-kategori.',
            'Session replay registrerer nu rage clicks.',
            'Du kan nu skjule og vise annotationer på oversigtsgrafen.',
            'Statussider kan bruge en gennemsigtig header.',
            'Et nyt MCP-værktøj giver din AI-assistent adgang til nøgletal for sessioner, f.eks. afvisningsprocent og besøgstid.',
          ],
        },
      ],
    },
    {
      id: 'v152-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Filterforslag viser de hyppigste værdier først.',
            "Session replays gemmer ikke længere query-strenge eller fragmenter fra URL'er.",
            'Session replay optager mere pålideligt ved hurtig navigation mellem sider.',
            'Afspilleren til session replay har fået et opfrisket udseende.',
            'SSL-alarmer angiver nu præcis, hvad der er galt med certifikatet.',
            'Når du logger ind, kommer du tilbage til den side, du prøvede at åbne.',
            'Diverse forbedringer af brugervenligheden på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v152-modal-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Grafer følger din valgte tidszone mere konsekvent.',
            'Filtre behandler % og _ som almindelige tegn.',
            'Opsamlede konsolfejl viser deres rigtige besked og stack trace.',
          ],
        },
      ],
    },
  ],
};

const v151ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.1',
    releasedAt: '2026-10-18',
    title: 'Sikkerhedsopdateringer & bedre brugervenlighed',
    summary:
      'Denne udgivelse styrker sikkerheden omkring teaminvitationer, MCP-tokens, uptime-monitorer og webhooks. Den indeholder også en håndfuld forbedringer af brugervenligheden og rettelser på tværs af dashboardet og session replay.',
  },
  sections: [
    {
      id: 'v151-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Dialogen Skift adgangskode viser nu kravene til adgangskoden som en tjekliste, der opdateres, mens du skriver.',
            'Diverse mindre forbedringer af brugervenligheden, blandt andet browser- og styresystemikoner, der indlæses med det samme, en tydelig "Overvågning ikke fundet"-side, et krav om mindst én accepteret statuskode på hver monitor samt oversættelser, der manglede.',
          ],
        },
      ],
    },
    {
      id: 'v151-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Hvis du skifter dashboard, mens du ser en monitor, en statusside eller en fejl, ender du ikke længere på en fejlside.',
            'Session replay optager nu korrekt på websites, der også kører andre analysescripts.',
            'En udløbet invitation forhindrer ikke længere, at du inviterer den samme person igen.',
            'Fejlbeskeder ved login er nu tydeligere og fortæller dig, hvad der gik galt.',
          ],
        },
      ],
    },
    {
      id: 'v151-security',
      title: 'Sikkerhed',
      blocks: [
        {
          type: 'list',
          items: [
            'Kun dashboardets ejer og administratorer kan nu oprette og slette MCP-tokens.',
            'Teaminvitationer er nu sikrere. Links til afventende invitationer vises kun for medlemmer, der selv kan invitere, og invitationer kobles først til din konto, når din e-mailadresse er bekræftet.',
            'Uptime-monitorer og webhooks kan ikke længere tilgå private, interne eller cloud-metadata-adresser.',
            'Sikkerhedsrettelser i login og e-mailbekræftelse.',
          ],
        },
      ],
    },
  ],
};

const v151ChangelogModalDa: ChangelogEntryData = {
  metadata: v151ChangelogEntryDa.metadata,
  sections: [
    {
      id: 'v151-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Dialogen Skift adgangskode viser kravene til adgangskoden, mens du skriver.',
            'Mindre forbedringer af brugervenligheden på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v151-modal-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Skifter du dashboard, mens du ser en monitor, en statusside eller en fejl, ender du ikke længere på en fejlside.',
            'Session replay optager korrekt på websites, der også kører andre analysescripts.',
            'Udløbne invitationer forhindrer ikke længere, at du inviterer den samme person igen.',
            'Tydeligere fejlbeskeder ved login.',
          ],
        },
      ],
    },
    {
      id: 'v151-modal-security',
      title: 'Sikkerhed',
      blocks: [
        {
          type: 'list',
          items: [
            'Kun ejere og administratorer kan oprette og slette MCP-tokens.',
            'Sikkerhedsforbedringer til teaminvitationer, login, monitorer og webhooks.',
          ],
        },
      ],
    },
  ],
};

const v150ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.0',
    releasedAt: '2026-09-27',
    title: 'Backup-koder til 2FA & hurtigere, mere pålidelig session replay',
    summary:
      'Tofaktorgodkendelse kommer nu med backup-koder, og session replay belaster dit website mindre, er mere pålidelig og indlæses hurtigere. Du kan nu også vælge, hvilken tidszone dine dashboards vises i.',
  },
  sections: [
    {
      id: 'v150-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Tofaktorgodkendelse kommer nu med backup-koder til engangsbrug, så du stadig kan logge ind, hvis du mister din autentificeringsapp.',
            'Under Indstillinger > Præferencer kan du nu vælge, hvilken tidszone dine dashboards skal vises i. Standardvalget er fortsat Registrer automatisk.',
          ],
        },
      ],
    },
    {
      id: 'v150-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Session replay er blevet optimeret og belaster nu dit website mindre.',
            'Session replay optager nu langt mere pålideligt de sidste par sekunder, før en besøgende forlader siden.',
            'Session replays indlæses nu hurtigere i dashboardet, og afspilningen kommer hurtigere i gang.',
            'Mindre forbedringer af brugervenligheden på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v150-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Rettet et problem, hvor dashboardet ikke kunne indlæses i de sjældne tilfælde, hvor browseren ikke oplyste en tidszone.',
          ],
        },
      ],
    },
  ],
};

const v150ChangelogModalDa: ChangelogEntryData = {
  metadata: v150ChangelogEntryDa.metadata,
  sections: [
    {
      id: 'v150-modal-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Tofaktorgodkendelse kommer nu med backup-koder til engangsbrug.',
            'Under Indstillinger > Præferencer kan du nu vælge, hvilken tidszone dine dashboards skal vises i.',
          ],
        },
      ],
    },
    {
      id: 'v150-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Session replay belaster nu dit website mindre.',
            'Session replay fanger nu pålideligt de sidste par sekunder, før en besøgende forlader siden.',
            'Session replays indlæses og starter hurtigere.',
            'Mindre forbedringer af brugervenligheden på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v150-modal-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: ['Dashboardet indlæses nu, selv når browseren ikke oplyser en tidszone.'],
        },
      ],
    },
  ],
};

const v149ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.9',
    releasedAt: '2026-09-06',
    title: 'Stærkere bot-filtrering & sikkerhedsopdateringer',
    summary:
      'Anden bølge af vores bot-filtreringsregler er nu live og fjerner crawlere og scraper-trafik, der tidligere talte med som besøgende. Denne udgivelse indeholder også større sikkerhedsopdateringer til autentificering samt en håndfuld forbedringer af brugervenligheden og rettelser på tværs af filtre, funnels og teaminvitationer.',
  },
  sections: [
    {
      id: 'v149-bot-filtering',
      title: 'Stærkere bot-filtrering',
      blocks: [
        {
          type: 'text',
          body: 'I vores forrige udgivelse satte vi et stort sæt nye botgenkendelsesregler i observationstilstand, hvor de markerede formodet bot-trafik uden at påvirke dine tal. Efter fire ugers måling på rigtig trafik håndhæves nu de regler, der viste sig kun at fange bots.',
        },
        {
          type: 'text',
          body: 'Denne bølge fjerner en gruppe navngivne crawlere samt scraper-netværk, der kører gennem proxyer på private hjemmeforbindelser, og som på mange sites viste sig som uforklarlige besøg fra Vietnam, Brasilien og Singapore. Kun regler, der ikke viste nogen reel interaktion fra besøgende på tværs af tusindvis af sessioner, er blevet aktiveret, og de resterende regler fortsætter i observationstilstand frem mod kommende bølger.',
        },
      ],
    },
    {
      id: 'v149-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Når du klikker i dine data for at anvende et filter, vises nu en besked om, præcis hvad der blev ændret, og du kan fortryde det.',
            'Teaminvitationer kommer nu med et link, der kan deles, så du kan invitere folk via den kanal, du foretrækker, i stedet for at være afhængig af e-mail.',
          ],
        },
      ],
    },
    {
      id: 'v149-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Ikoner for browser, styresystem og enhed vises nu i filter-dropdownen, på aktive filter-chips og i funnel-trin.',
            'Diverse mindre forbedringer af design og brugervenlighed på tværs af filtre og dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v149-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Redigering af en funnel kunne bytte om på trinnene, når den blev gemt, hvilket i det skjulte ændrede både de viste trin og konverteringstallene. Rækkefølgen bevares nu.',
            'Brugere, der er logget ind, ser ikke længere kortvarigt knapperne Log ind og Kom i gang, mens en side indlæses.',
            'Indlæsningslinjen øverst på siden bliver ikke længere ved med at køre, efter at du har åbnet et eksternt link i en ny fane eller klikket på et e-mail- eller telefonlink.',
          ],
        },
      ],
    },
    {
      id: 'v149-security',
      title: 'Sikkerhed',
      blocks: [
        {
          type: 'list',
          items: [
            'Større sikkerhedsopdateringer til autentificering og kontohåndtering, så din konto og dine data forbliver sikre.',
          ],
        },
      ],
    },
  ],
};

const v149ChangelogModalDa: ChangelogEntryData = {
  metadata: v149ChangelogEntryDa.metadata,
  sections: [
    {
      id: 'v149-modal-bot-filtering',
      title: 'Stærkere bot-filtrering',
      blocks: [
        {
          type: 'list',
          items: [
            'Anden bølge af bot-filtreringsregler håndhæves nu og fjerner navngivne crawlere og scraper-netværk bag proxyer på private hjemmeforbindelser, der tidligere talte med som besøgende, herunder den uforklarlige trafik, som mange sites så fra Vietnam, Brasilien og Singapore.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Når du anvender et filter ved at klikke i dine data, kan du nu se, hvad der blev ændret, og fortryde det.',
            'Teaminvitationer kommer nu med et link, du kan dele.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Ikoner for browser, styresystem og enhed vises nu i hele filterlinjen og i funnel-trin.',
            'Diverse mindre forbedringer af design og brugervenlighed på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Funnel-trin beholder deres rækkefølge, når en funnel redigeres.',
            'Brugere, der er logget ind, ser ikke længere kortvarigt knapperne til ikke-indloggede brugere i topbaren, mens en side indlæses.',
            'Indlæsningslinjen bliver ikke længere ved med at køre, efter at du har åbnet et eksternt link i en ny fane.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-security',
      title: 'Sikkerhed',
      blocks: [
        {
          type: 'list',
          items: ['Større sikkerhedsopdateringer til autentificering og kontohåndtering.'],
        },
      ],
    },
  ],
};

const v148ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.8',
    releasedAt: '2026-08-16',
    title: 'Moderniseret autentificering',
    summary:
      'Betterlytics kører nu på et nyt system til konti og login, som bliver aktivt vedligeholdt og løbende får sikkerhedsopdateringer. Alt fungerer som før, men tofaktorgodkendelse skal sættes op igen.',
  },
  sections: [
    {
      id: 'v148-authentication',
      title: 'Moderniseret autentificering',
      blocks: [
        {
          type: 'text',
          body: 'Vi har flyttet det system, der håndterer din konto, dine sessioner og dit login, over på et moderne og aktivt udviklet fundament, som løbende får sikkerhedsopdateringer. Login med e-mail og adgangskode, login med Google og GitHub samt tofaktorgodkendelse fungerer som hidtil, og din adgangskode, dine dashboards, dine teammedlemmer og dine data er uændrede.',
        },
        {
          type: 'list',
          items: [
            'Tofaktorgodkendelse skal sættes op igen. Eksisterende opsætninger kunne ikke flyttes med over til det nye system, og alle berørte har fået en e-mail.',
            'Du slår den til igen ved at åbne Indstillinger i menuen ved dit profilbillede og gå til Kontosikkerhed. Din autentificeringsapp får en ny QR-kode, og du kan slette den gamle Betterlytics-post i appen.',
            'Du er muligvis blevet logget ud én gang, da ændringen blev rullet ud. Det skyldtes selve skiftet og ikke et problem med din konto.',
          ],
        },
      ],
    },
    {
      id: 'v148-security',
      title: 'Sikkerhed',
      blocks: [
        {
          type: 'list',
          items: [
            'Når du slår tofaktorgodkendelse til, skal du nu bekræfte din adgangskode, før QR-koden bliver vist.',
            'Når du slår tofaktorgodkendelse fra, bliver du nu bedt om din adgangskode i stedet for en kode fra din autentificeringsapp.',
          ],
        },
      ],
    },
    {
      id: 'v148-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Der bruges nu færre ressourcer på at bekræfte din session, så det føles en anelse hurtigere at bevæge sig rundt i dashboardet.',
          ],
        },
      ],
    },
  ],
};

const v147ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.7',
    releasedAt: '2026-08-09',
    title: 'Betterlytics-plugin til WordPress',
    summary:
      'Vores officielle WordPress-plugin er nu ude: kobl dit site til fra wp-admin uden at skrive en eneste linje kode. Denne udgivelse giver dig også et forbrugsoverblik under fakturering og første bølge af et markant stærkere bot-filter.',
  },
  sections: [
    {
      id: 'v147-wordpress',
      title: 'WordPress-plugin',
      blocks: [
        {
          type: 'text',
          body: 'Betterlytics har nu et officielt WordPress-plugin, som ligger i plugin-kataloget på WordPress.org. Installer det fra wp-admin, indsæt dit Site ID, slå tracking til, og dine analysedata begynder at komme ind. Der er ingen kode, du skal sætte ind i dit tema, og intet, der skal laves om efter en temaopdatering.',
        },
        {
          type: 'list',
          items: [
            'Sidevisninger, besøgende, sessioner, referrers, kampagner, enheder og geografi, fra det øjeblik, du slår tracking til.',
            'Registrering af klik på udgående links, Core Web Vitals og klik-tracking på knapper og links, som hver især slås til med ét flueben.',
            'En guide inde i wp-admin, der tager dig igennem opsætningen.',
            'Alle indstillinger kan også styres fra WP-CLI, hvis dit site bliver deployet fra en pipeline.',
          ],
        },
        {
          type: 'text',
          body: 'Enkelte funktioner sættes op direkte på tracking-scriptet og er endnu ikke en del af pluginet: session replay, fejlsporing, dynamisk URL-gruppering og globale egenskaber. De kræver indtil videre, at du selv indsætter tracking-scriptet. Vores dokumentation har et WordPress-afsnit, der gennemgår opsætning, alle indstillinger og hvad pluginet måler, og hvad det ikke måler.',
        },
      ],
    },
    {
      id: 'v147-bot-filtering',
      title: 'Stærkere bot-filtrering',
      blocks: [
        {
          type: 'text',
          body: 'Automatiseret trafik er en af de største kilder til misvisende analysedata, så vi har bygget vores botgenkendelse om fra bunden. Første bølge af nye regler er nu live og fanger flere bots, crawlere og referrer spam, før de overhovedet når frem til dine rapporter.',
        },
        {
          type: 'text',
          body: 'Sideløbende kører et langt større sæt regler i observationstilstand: de markerer formodet bot-trafik uden at påvirke dine tal, så vi kan måle hver enkelt regel på rigtig trafik, før den begynder at filtrere. Der kommer flere bølger, efterhånden som reglerne viser deres værd, og dine data bliver lidt renere for hver gang.',
        },
      ],
    },
    {
      id: 'v147-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Under fakturering finder du nu et forbrugsoverblik, der viser, hvilke typer events dit månedlige forbrug består af, og hvor meget hvert af dine sites bidrager med.',
            'Overblikket gør det også tydeligt, hvad der er gratis: tid på siden og scrolldybde måles som separate events, men tæller ikke med i din kvote.',
          ],
        },
      ],
    },
    {
      id: 'v147-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Vores event-pipeline er nu mere robust under udrulninger og driftsforstyrrelser, så dine data fortsat kommer ind, som de skal.',
            'Diverse mindre forbedringer af design og brugervenlighed på tværs af dashboardet.',
          ],
        },
      ],
    },
    {
      id: 'v147-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Et gammelt dashboard-link ender ikke længere i et redirect-loop. Du bliver nu sendt videre til listen over dine dashboards.',
          ],
        },
      ],
    },
    {
      id: 'v147-security',
      title: 'Sikkerhed',
      blocks: [
        {
          type: 'list',
          items: [
            'Modtagelsen af events er nu bedre sikret mod misdannede og ondsindede data, oven i generelle sikkerhedsopdateringer, der holder Betterlytics stabil og sikker.',
          ],
        },
      ],
    },
  ],
};

const v146ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.6',
    releasedAt: '2026-08-02',
    title: 'Filtre på hændelsesegenskaber og en forbedret hændelsesside',
    summary:
      'Filtrer dine analysedata på enhver egenskab fra dine brugerdefinerede hændelser, udforsk alle dine hændelser med søgning og sortering, og forbind dine uptime-monitorer og statussider til dine AI-assistenter.',
  },
  sections: [
    {
      id: 'v146-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Du kan nu filtrere og segmentere alle rapporter på de egenskaber, du sender med dine brugerdefinerede hændelser.',
            'Hændelsessiden viser nu alle dine hændelser med søgning og sortering.',
            'Nye filtre på browserversion og OS-version.',
            'Oppetidsovervågning, statussider og globale egenskaber er nu tilgængelige via MCP-serveren.',
            'Du kan nu sætte en udløbsdato på dine MCP-tokens, når du opretter dem.',
          ],
        },
      ],
    },
    {
      id: 'v146-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Filtre, der ikke kan bruges på den aktuelle side, vises nu som utilgængelige i stedet for bare at give tomme resultater.',
            'Du kan nu bruge "*" alene som wildcard til at filtrere på, om et felt overhovedet har en værdi.',
            'Du kan nu klikke på henvisningsdomæner under Trafikkilder på oversigtssiden for at filtrere på dem.',
            'Diverse mindre forbedringer af design og brugervenlighed i filtrene, på hændelsessiden og i hændelsesloggen.',
          ],
        },
      ],
    },
    {
      id: 'v146-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Filterværdier skelner ikke længere mellem store og små bogstaver, så værdier med små bogstaver ikke giver tomme kort for geografi og enheder.',
            'Filtre med "er ikke" virker nu korrekt på sider, der rapporterer på sessionsniveau.',
            'Når du klikker på en by eller region, filtreres der nu på hele det geografiske hierarki, så byer med samme navn ikke længere slås sammen.',
            'Rettet et problem, hvor uptime-monitorer ikke kunne gemme tjekintervaller på over 1 time.',
            'Et ugyldigt filter i en delt URL rydder ikke længere hele dit filtersæt.',
          ],
        },
      ],
    },
    {
      id: 'v146-security',
      title: 'Sikkerhed',
      blocks: [
        {
          type: 'list',
          items: ['Generelle sikkerhedsopdateringer, der holder Betterlytics stabil og sikker.'],
        },
      ],
    },
  ],
};

const v145ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.5',
    releasedAt: '2026-07-19',
    title: 'Offentlige statussider',
    summary:
      'Del din oppetid med omverdenen. Byg en offentlig statusside med dit eget brand oven på dine uptime-monitorer — med oppetidshistorik, kommunikation om hændelser og mulighed for at bruge dit eget domæne.',
  },
  sections: [
    {
      id: 'v145-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'text',
          body: 'Du kan nu oprette offentlige statussider. En statusside bygger direkte oven på dine uptime-monitorer og giver dine brugere et løbende opdateret overblik over dine tjenester: aktuel status, oppetidshistorik for hver monitor og en tidslinje over hændelser.',
        },
        {
          type: 'list',
          items: [
            'Design din side med live forhåndsvisning: vælg hvilke monitorer der skal vises og i hvilken rækkefølge, og giv dem offentlige visningsnavne.',
            'Tilpas siden med dit logo, favicon, accentfarve og tema.',
            'Udgiv siden på en Betterlytics-URL, du selv vælger, eller på dit eget domæne.',
            'Hold dine brugere orienteret under nedetid med hændelsesopdateringer, og få forslag til hændelser, når dine monitorer registrerer et nedbrud.',
          ],
        },
      ],
    },
    {
      id: 'v145-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Funnel-trin fremhæver nu filtre med tomme værdier, så ufuldstændige trin er nemmere at få øje på og rette.',
            'Dokumentationen er blevet opdateret med en ny struktur, en udvidet FAQ og nye guides til statussider og eget domæne.',
          ],
        },
      ],
    },
    {
      id: 'v145-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: ["Rettet ødelagte links til dokumentationen på fejlsiden og i FAQ'en."],
        },
      ],
    },
  ],
};

const v144ChangelogEntryDa: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.4',
    releasedAt: '2026-06-14',
    title: 'Funnels med flere kriterier, nemmere betaling og styrket privatliv',
    summary:
      'Byg mere præcise funnels med flere kriterier for hvert trin, nu også på mobil. Administrer dit abonnement og dine fakturaer uden at forlade appen, og få endnu bedre beskyttelse af besøgendes privatliv.',
  },
  sections: [
    {
      id: 'v144-new-features',
      title: 'Nye funktioner',
      blocks: [
        {
          type: 'list',
          items: [
            'Funnel-trin understøtter nu flere kriterier. Hvert trin kan kombinere flere filtre, for eksempel en bestemt side og en referrer, så du kan definere langt mere præcise konverteringsstier.',
            'Du kan nu oprette og redigere funnels på mobil, så det fungerer problemfrit på både telefoner og tablets.',
            'Administrer dit abonnement uden at forlade Betterlytics. Du kan nu opgradere, nedgradere eller skifte abonnement direkte i appen, med et tydeligt overblik over eventuelle forholdsmæssige beløb eller tilgodehavender, før du bekræfter. Betalingen gennemføres også sikkert i appen, uden omdirigering til en ekstern side.',
            'Se og åbn dine tidligere fakturaer direkte fra dine kontoindstillinger.',
          ],
        },
      ],
    },
    {
      id: 'v144-privacy-security',
      title: 'Privatliv og sikkerhed',
      blocks: [
        {
          type: 'list',
          items: [
            'Vi har yderligere styrket anonymiseringen af besøgendes data, hvilket understreger vores engagement i at sætte privatliv først: analyser kan aldrig føres tilbage til enkeltpersoner.',
          ],
        },
      ],
    },
    {
      id: 'v144-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Tilgodehavende for ubrugt abonnementstid vises nu i dine faktureringsindstillinger og trækkes automatisk fra fremtidige fakturaer.',
            'Betalingsproblemer er nu tydeligere, med en besked, når en betaling er forfalden, og mulighed for at opdatere din betalingsmetode med ét klik.',
            'Prissiden er blevet fornyet med et foreslået antal events baseret på din anslåede trafik og et tydeligere overblik over, hvad hver plan indeholder.',
          ],
        },
      ],
    },
    {
      id: 'v144-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: [
            'Rettet et kortvarigt visuelt flimmer, der kunne opstå, når dialoger blev lukket på tværs af appen.',
          ],
        },
      ],
    },
  ],
};

export const latestChangelogModalDa = v170ChangelogModalDa;

export const changelogEntriesDa: readonly ChangelogEntryData[] = [
  v170ChangelogEntryDa,
  v161ChangelogEntryDa,
  v160ChangelogEntryDa,
  v154ChangelogEntryDa,
  v153ChangelogEntryDa,
  v152ChangelogEntryDa,
  v151ChangelogEntryDa,
  v150ChangelogEntryDa,
  v149ChangelogEntryDa,
  v148ChangelogEntryDa,
  v147ChangelogEntryDa,
  v146ChangelogEntryDa,
  v145ChangelogEntryDa,
  v144ChangelogEntryDa,
  {
    metadata: {
      version: 'v1.4.3',
      releasedAt: '2026-05-24',
      title: 'Opdaterede kontoindstillinger og styrket sikkerhed',
      summary:
        'En redesignet dialog for brugerindstillinger, nye muligheder for at administrere aktive sessioner, styrkede kontroller omkring tofaktorgodkendelse samt en håndfuld rettelser og finpudsninger.',
    },
    sections: [
      {
        id: 'v143-security',
        title: 'Sikkerhed',
        blocks: [
          {
            type: 'list',
            items: [
              'Du kan nu logge ud af alle andre aktive sessioner direkte fra dine kontoindstillinger.',
              'Deaktivering af tofaktorgodkendelse kræver nu en gyldig TOTP-kode, hvilket giver ekstra beskyttelse mod uautoriserede ændringer.',
              'Tofaktorgodkendelse tilbydes ikke længere for konti, der logger ind via Google eller GitHub, da udbyderen allerede håndterer det.',
            ],
          },
        ],
      },
      {
        id: 'v143-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'Dialogen for brugerindstillinger er blevet redesignet med et mere moderne og overskueligt layout.',
              'Favicons for dashboard-domæner hentes nu mere pålideligt for flere websteder.',
              'Mindre UI-finpudsninger på tværs af dashboardet.',
            ],
          },
        ],
      },
      {
        id: 'v143-fixes',
        title: 'Rettelser',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet et problem, hvor brugere uden et navn på deres konto ikke kunne opdatere deres indstillinger.',
              'Rettet et problem, hvor det viste tema ikke længere stemte overens med den gemte indstilling, hvis man annullerede et temaskifte.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.4.2',
      releasedAt: '2026-05-17',
      title: 'Globale egenskaber i funnels, filter for udgående links og smartere referrergruppering',
      summary:
        'Filtrér funnel-trin efter Globale egenskaber, segmentér analyser efter udgående links, og få mere præcis gruppering af referrers. Denne udgivelse hæver også den korteste tilladte periode for dataopbevaring og retter en fejl, der gjorde session replays uafspilelige.',
    },
    sections: [
      {
        id: 'v142-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Funnels understøtter nu Globale egenskaber. Du kan nu filtrere funnel-trin efter alle de globale egenskaber, du knytter til dine events — præcis som andre steder i dashboardet.',
              "Et nyt filter for udgående links gør det muligt at filtrere og segmentere analyser efter, hvilke eksterne URL'er besøgende har klikket på.",
            ],
          },
        ],
      },
      {
        id: 'v142-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'Gruppering af referrers er nu markant mere præcis, så trafikkilder samles mere ensartet i hele dashboardet.',
              'Den korteste tilladte periode for dataopbevaring er hævet fra 3 til 6 måneder (session replay er fortsat 2 måneder).',
              'Mindre forbedringer i brugeroplevelse og tilgængelighed på tværs af filtre, dashboard-kort og login-formularen.',
            ],
          },
        ],
      },
      {
        id: 'v142-fixes',
        title: 'Rettelser',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet et problem, hvor session replays ikke kunne hente deres segmenter, så optagelser ikke kunne afspilles.',
              'Ironisk nok rettet en fejl, hvor det at indsende en fejlrapport uden for et dashboard selv slog fejl.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.4.1',
      releasedAt: '2026-05-05',
      title: 'Hurtigere sider, aktiv tid og indsigt i hændelsesegenskaber',
      summary:
        'Denne release gør Sider-rapporten hurtigere, forbedrer nøjagtigheden af tid på siden med måling af aktiv tid, tilføjer indsigter om Globale egenskaber til Hændelser-tabellen på Oversigt-siden og retter et par irriterende detaljer i dashboardet.',
    },
    sections: [
      {
        id: 'v141-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Hændelser-tabellen på Oversigt-siden har nu en Globale egenskaber-fane, så det er nemmere at se, hvilke egenskaber og værdier der optræder på tværs af unikke besøgende.',
            ],
          },
        ],
      },
      {
        id: 'v141-performance',
        title: 'Ydeevne',
        blocks: [
          {
            type: 'list',
            items: [
              'Sider-rapporten er blevet optimeret markant og bør nu indlæses betydeligt hurtigere, især ved større datasæt.',
            ],
          },
        ],
      },
      {
        id: 'v141-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'Tid på siden er nu baseret på aktiv tid i stedet for almindelig klokketid, så varighedsmålinger bedre afspejler, hvor længe besøgende faktisk var engagerede på en side.',
              'Din valgte tidsperiode bevares nu, når du skifter mellem dashboards.',
              'Indgangssider- og Udgangssider-rapporterne fokuserer nu på de målinger, der passer til visningerne. Scroll-dybde er fjernet fra begge faner, og afvisningsprocent er også fjernet fra Udgangssider.',
            ],
          },
        ],
      },
      {
        id: 'v141-fixes',
        title: 'Rettelser',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet en fejl, hvor tooltips på verdenskortet kunne forblive synlige, efter markøren havde forladt kortet.',
              'Forbedret registrering af tidszone, så sider indlæses mere stabilt for besøgende i berørte miljøer.',
              'Rettet et Firefox-problem, der gjorde visse tabelkolonner svære at markere og kopiere.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.4.0',
      releasedAt: '2026-04-19',
      title: 'Globale egenskaber og ydeevneforbedringer',
      summary:
        'Segmentér dine analyser efter enhver dimension, du har brug for, med den nye Globale egenskaber-funktion, og oplev markant hurtigere indlæsningstider i dashboardet takket være omfattende ydeevneforbedringer.',
    },
    sections: [
      {
        id: 'v140-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Globale egenskaber lader dig tilføje fælles kontekst til hver eneste event, der sendes fra dit website, såsom logget ind-status, abonnementsniveau eller brugerrolle. Det gør det nemt at segmentere enhver rapport efter disse egenskaber, for eksempel ved at sammenligne loggede ind-brugere med anonyme besøgende.',
            ],
          },
        ],
      },
      {
        id: 'v140-performance',
        title: 'Ydeevne',
        blocks: [
          {
            type: 'list',
            items: [
              'Dashboards indlæses nu markant hurtigere, med de største forbedringer på sider med høj trafik og længere tidsintervaller.',
              'Grafer og tabeller indlæses nu, som du scroller hen til dem, så dataene øverst på siden vises hurtigere i stedet for at vente på, at hele siden bliver færdig.',
            ],
          },
        ],
      },
      {
        id: 'v140-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'Sessionsrelaterede målinger er nu mere præcise, især for langvarige sessioner. Antal sessioner, bounce rate og tid på siden afspejler nu i højere grad, hvad de besøgende faktisk foretog sig på dit website.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.9',
      releasedAt: '2026-03-29',
      title: 'Client-Side Error Tracking',
      summary:
        'Betterlytics sporer nu fejl på klientsiden. Se hver fejl med stack traces og breadcrumbs, følg trends over tid, og afspil eventuelt den session, der udløste fejlen.',
    },
    sections: [
      {
        id: 'v139-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Client-side error tracking er her. Fejl og console.error-kald kan nu fanges og grupperes efter fingerprint, så du kan se hvilke fejl der rammer flest brugere, og hvor ofte de opstår.',
              'Hver fejl inkluderer et stack trace og et breadcrumb-spor, der viser hvad brugeren foretog sig op til fejlen. Aktivér session replay on error for også at optage en fuld genafspilning af sessionen.',
              'Fejl er fuldt tilgængelige via MCP-serveren, så dine AI-assistenter kan forespørge fejldata og hjælpe dig med at forstå og debugge, hvad der forårsager hver fejl.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.8',
      releasedAt: '2026-03-22',
      title: 'By- og regiongeolokation, forbedret ydeevne og fejlrettelser',
      summary:
        'Besøgendes placering vises nu på by- og regionniveau. Store dashboards loader hurtigere takket være forbedringer af ydeevnen. En fejl, der forhindrede uptime-monitoreringssiden i at loade for visse tidszoner, er nu rettet.',
    },
    sections: [
      {
        id: 'v138-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Geolokation inkluderer nu by- og regionniveau, så du får et mere detaljeret billede af, hvor dine besøgende kommer fra.',
            ],
          },
        ],
      },
      {
        id: 'v138-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'Forbedret ydeevne for store dashboards, hvilket reducerer indlæsningstider for sites med meget trafik.',
            ],
          },
        ],
      },
      {
        id: 'v138-bug-fixes',
        title: 'Fejlrettelser',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet en fejl på uptime-monitoreringssiden, der forhindrede den i at loade for visse tidszoner.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.7',
      releasedAt: '2026-03-08',
      title: 'MCP-server, smartere referrergruppering og notifikationslogger',
      summary:
        'Forespørg dine analysedata direkte fra AI-agenter med den nye MCP-server. Referrerkilder er nu grupperet mere præcist og kan udvides i oversigten. Integrationer viser nu en komplet leveringslog for notifikationer, og talformatering er forbedret på tværs af dashboardet.',
    },
    sections: [
      {
        id: 'v137-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Tilføjet en MCP-server (Model Context Protocol), der lader dig forbinde dine analysedata til AI-assistenter og -agenter. Du kan nu bede din AI om at hente trafikstatistik, udforske User Journeys eller analysere funnels — og kombinere disse indsigter med anden kontekst, f.eks. din egen kodebase.',
              'Integrationer inkluderer nu en notifikationsleveringslog, så du kan se præcis hvilke notifikationer der blev sendt, hvornår de blev leveret, og om nogen fejlede — herunder årsagen hvis noget gik galt.',
            ],
          },
        ],
      },
      {
        id: 'v137-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'Referrerkilder i oversigtstabellen kan nu udvides, så du med ét blik kan se fordelingen bag hver trafikkilde.',
              'Referrergruppering er forbedret, så trafik fra forskellige subdomæner på samme site nu korrekt slås sammen under én kilde.',
              'Tal på tværs af dashboardet er nu konsekvent formateret i henhold til din region.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.6',
      releasedAt: '2026-03-01',
      title: 'Notifikationsintegrationer til uptime-advarsler og norsk lokalisering',
      summary:
        'Advarsler fra uptime-overvågning kan nu leveres til Slack, Discord, Teams, Pushover eller et valgfrit webhook. Dashboardet er desuden nu tilgængeligt på norsk, og flere stabilitetsrettelser forbedrer pålideligheden på platformen.',
    },
    sections: [
      {
        id: 'v136-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Advarsler fra uptime-overvågning kan nu sendes til Slack, Discord, Microsoft Teams, Pushover eller et valgfrit webhook-endpoint. Konfigurér dine notifikationskanaler fra Integrationer-siden i dine dashboard-indstillinger.',
            ],
          },
        ],
      },
      {
        id: 'v136-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'Dashboardet er nu tilgængeligt på norsk.',
              'Løst et problem på serversiden, der under visse betingelser kunne forårsage ustabilitet, og dermed forbedret den overordnede platformstabilitet.',
            ],
          },
        ],
      },
      {
        id: 'v136-security',
        title: 'Sikkerhed',
        blocks: [
          {
            type: 'list',
            items: [
              'Opdateret centrale afhængigheder for at adressere en nyligt offentliggjort sikkerhedssårbarhed, så dine data og konti forbliver sikre.',
            ],
          },
        ],
      },
      {
        id: 'v136-fixes',
        title: 'Fejlrettelser',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet et problem med cirkeldiagrammer, der kunne bryde layoutet på visse dashboard-visninger.',
              'Rettet et tilgængelighedsproblem ved login, der påvirkede tastaturnavigation og hjælpeteknologier.',
              'Rettet en fejl, hvor tidszonen kunne falde tilbage til en forkert standardværdi.',
              'Rettet et problem, hvor kvotens nulstillingsdato kunne vises som et negativt tal.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.5',
      releasedAt: '2026-02-19',
      title: 'Nøgleordsovervågning & visuelle forbedringer',
      summary:
        'Uptime-monitorer kan nu give besked, hvis et forventet nøgleord mangler på dine sider. Dashboardet føles desuden glattere med animerede målere, tal og andre visuelle detaljer.',
    },
    sections: [
      {
        id: 'v135-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Uptime-monitorer kan nu kontrollere, om et forventet nøgleord findes i sidens svar, og advare dig hvis vigtigt indhold mangler — selv når siden returnerer en 200-statuskode.',
            ],
          },
        ],
      },
      {
        id: 'v135-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'Core Web Vitals-scorer vises nu i en animeret måler, så du hurtigere kan aflæse din sides ydeevne.',
              'Tooltips i grafer viser nu tydeligt, når en uge- eller månedsperiode kun er delvist dækket af det valgte tidsinterval.',
              'Tal, indlæsningsindikatorer og andre små visuelle detaljer er finpudset for en glattere og mere poleret oplevelse på tværs af dashboardet.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.4',
      releasedAt: '2026-02-08',
      title: 'E-mailrapporter & ugentlige og månedlige indsigter',
      summary:
        'Modtag planlagte e-mailrapporter for dine dashboards og analysér langsigtede trends med ugentlig og månedlig visning.',
    },
    sections: [
      {
        id: 'v134-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Planlæg e-mailrapporter med overblik over dine dashboards direkte fra indstillingerne.',
              'Ved længere tidsperioder kan data nu vises med ugentlig og månedlig opdeling, hvilket gør det lettere at identificere langsigtede trends.',
            ],
          },
        ],
      },
      {
        id: 'v134-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'Scroll depth-events er nu inkluderet uden ekstra omkostninger og tæller ikke med i dit månedlige forbrug.',
              'Filtervælgeren viser nu, hvor mange filtre der er aktive.',
              'Tabelceller viser nu sammenligningsdata tydeligere, når der mangler data for én af perioderne.',
            ],
          },
        ],
      },
      {
        id: 'v134-fixes',
        title: 'Fejlrettelser',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet et problem, hvor tracking-scriptet i visse tilfælde kunne sende ugyldige data.',
              'Rettet et problem i datoberegningen, som kunne medføre forkerte tidsperioder.',
              'Rettet en fejl, hvor e-mailbekræftelse ikke blev sendt korrekt ved tilmelding via OAuth.',
              'Rettet visning af sammenligningsindikatorer, når data manglede eller var uændrede.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.3',
      releasedAt: '2026-01-26',
      title: 'Scroll Depth & Forbedret onboarding',
      summary:
        'Spor scroll-dybde for at forstå engagement og frafald, og kom hurtigere i gang med nye onboarding-guides til flere frameworks.',
    },
    sections: [
      {
        id: 'v133-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Scroll Depth Tracking: Se hvor langt brugere scroller ned på dine sider for bedre at forstå engagement og scroll-adfærd.',
              'Udvidede onboarding-guides: Vi har forbedret onboarding med klare, trin-for-trin installationsinstruktioner til mange flere frameworks.',
            ],
          },
        ],
      },
      {
        id: 'v133-improvements-and-ux',
        title: 'Forbedringer & UX',
        blocks: [
          {
            type: 'list',
            items: [
              'Sammenklappelig sidebar: Sidebar-kategorier kan nu foldes sammen, så du får mere kontrol over navigationen.',
              'Forbedrede Core Web Vitals-indikatorer gør det lettere at se, når metrics krydser "Middel" eller "Dårlig"-grænser.',
              'Brugsgrænse nulstilles: Tilføjet en tydelig label i brugsoverblikket, der viser, hvornår din månedlige kvote nulstilles.',
              'UI-polering: Tilføjet subtile animationer i appen for en mere flydende og responsiv oplevelse.',
            ],
          },
        ],
      },
      {
        id: 'v133-fixes',
        title: 'Fixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fixet et problem, hvor Realtime ikke blev opdateret korrekt, hvilket resulterede i, at der blev vist forældede data.',
              'Fixet et problem, hvor Session Replay nogle gange ikke gemte optagede sessioner.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.2',
      releasedAt: '2026-01-19',
      title: 'Fejlrettelser og UI-forbedringer',
      summary: 'En mindre opdatering denne gang! Vi har rettet nogle fejl og pudset brugerfladen.',
    },
    sections: [
      {
        id: 'v132-fixes',
        title: 'Rettelser',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet et problem, hvor dashboard-indstillinger så ud til at kunne redigeres af teammedlemmer uden administratorrettigheder.',
              'Rettet et problem, hvor søgning i filtre stoppede med at virke efter valg af flere værdier.',
            ],
          },
        ],
      },
      {
        id: 'v132-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: ['Diverse mindre UI-forbedringer for en mere poleret oplevelse.'],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.1',
      releasedAt: '2026-01-11',
      title: 'Teamsamarbejde og styrket sikkerhed',
      summary:
        'Inviter teammedlemmer til at samarbejde på dine dashboards med rollebaseret adgang. Denne opdatering styrker også kontosikkerheden, forbedrer privatlivsisoleringen og gør det muligt at ændre dit dashboard-domæne.',
    },
    sections: [
      {
        id: 'v131-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Inviter teammedlemmer til dit dashboard som Tilskuer, Redaktør eller Administrator med rollebaserede rettigheder til sikkert samarbejde.',
              'Filtre understøtter nu OR-logik, så du kan matche flere værdier i ét filter (f.eks. flere sider eller lande).',
              'Du kan nu ændre dit dashboard-domæne under indstillinger. Dit Site ID og tracking-script forbliver uændret, så ingen kodeopdateringer er nødvendige.',
            ],
          },
        ],
      },
      {
        id: 'v131-security',
        title: 'Sikkerhed',
        blocks: [
          {
            type: 'list',
            items: [
              'Ændring af din adgangskode logger nu alle andre aktive sessioner ud.',
              'Nulstilling af adgangskode logger nu alle eksisterende sessioner ud for ekstra beskyttelse.',
            ],
          },
        ],
      },
      {
        id: 'v131-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'Forbedret privatlivsbeskyttelse til bedre at adskille besøgsdata mellem websites.',
              'Rettet layout-problemer i uptime-overvågningslisten på større skærme.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.0',
      releasedAt: '2026-01-04',
      title: 'Uptime- & SSL-overvågning, klarere User Journeys',
      summary:
        'Betterlytics hjælper dig nu med at overvåge oppetid og SSL-sikkerhed for dine websites med notifikationer ved nedetid og udløb. Denne release gør også User Journeys nemmere at udforske og forbedrer nøjagtigheden på tværs af analyser.',
    },
    sections: [
      {
        id: 'v130-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Uptime-overvågning er nu tilgængelig. Følg oppetid, svartider og hændelser for dine websites, og få besked når noget går galt.',
              'SSL-certifikat-overvågning er inkluderet i uptime-overvågning, så du får advarsler før certifikater udløber eller bliver ugyldige.',
              'User Journey-stier kan nu låses i Sankey-diagrammet, hvilket gør det nemmere at følge og analysere specifikke brugerflows i komplekse journeys.',
            ],
          },
        ],
      },
      {
        id: 'v130-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'User Journey Sankey-diagrammer er yderligere visuelt forfinet for at reducere støj og gøre flows nemmere at følge.',
              'Ved oprettelse af funnels foreslås nu et mere komplet sæt filterværdier, så du hurtigere kan opbygge præcise funnels.',
              'Browser- og enhedsrapportering er forbedret med flere genkendelige ikoner.',
              'Prissiden indeholder nu en tydeligere plansammenligning, som gør det nemmere at se forskelle mellem abonnementer.',
            ],
          },
        ],
      },
      {
        id: 'v130-fixes',
        title: 'Rettelser',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet et problem hvor visse kampagnemetrikker var fejlmærket.',
              'Forbedret scroll-adfærd og ydeevne i events-tabellen.',
            ],
          },
        ],
      },
      {
        id: 'v130-maintenance',
        title: 'Vedligeholdelse',
        blocks: [
          {
            type: 'list',
            items: [
              'Generelle sikkerheds- og afhængighedsopdateringer for at holde Betterlytics stabil og sikker.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.9',
      releasedAt: '2025-12-21',
      title: 'Gemte filtre, hostname-filtrering og forbedringer af User Journey',
      summary:
        'Gem dine foretrukne filterkombinationer for hurtig adgang, filtrer analyser efter hostname til multi-subdomæne-opsætninger, og User Journey får de sidste finpudsninger for mere flydende store diagrammer.',
    },
    sections: [
      {
        id: 'v129-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Du kan nu gemme filterkombinationer og hurtigt anvende dem senere – perfekt til ofte brugte visninger eller komplekse filteropsætninger.',
              'Hostname-filtrering er her! Hvis du har flere subdomæner, der peger på samme dashboard, kan du nu filtrere dine analyser efter hostname for at se data for specifikke subdomæner.',
            ],
          },
        ],
      },
      {
        id: 'v129-improvements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'User Journey har fået de sidste finpudsninger. Store diagrammer er nu mere jævne og nemmere at følge.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.8',
      releasedAt: '2025-12-14',
      title: 'Redesignet User Journey, kloning af funnels og forbedret platformstabilitet',
      summary:
        'User Journey har fået et komplet visuelt løft, funnels kan nu klones, og forbedringer i stabilitet og datanøjagtighed giver en bedre brugeroplevelse.',
    },
    sections: [
      {
        id: 'v128-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Visualiseringen af User Journey er blevet redesignet med en moderne brugerflade, der gør det nemmere at forstå, hvordan besøgende navigerer på dit website.',
              'Du kan nu klone eksisterende funnels for hurtigt at oprette variationer eller teste forskellige konfigurationer uden at starte forfra.',
            ],
          },
        ],
      },
      {
        id: 'v128-security',
        title: 'Sikkerhed',
        blocks: [
          {
            type: 'list',
            items: [
              'Next.js og React er blevet opdateret for at rette nyligt offentliggjorte sikkerhedssårbarheder og sikre dine data og konti.',
            ],
          },
        ],
      },
      {
        id: 'v128-improvements-and-fixes',
        title: 'Forbedringer & rettelser',
        blocks: [
          {
            type: 'list',
            items: [
              'Datanøjagtigheden i User Journey er forbedret for at give mere pålidelige indsigter i besøgendes adfærd.',
              'Farverne på verdenskortet og det ugentlige heatmap er opdateret for tydeligere at fremhæve forskelle i besøgsantal.',
              'Rettet et problem, hvor ændring af adgangskode ikke virkede for konti, der logger ind med e-mail og adgangskode.',
              'Ændringer i indstillinger kræver nu, at der klikkes på "Gem", før de træder i kraft, for at forhindre utilsigtede ændringer.',
              'Rettet en fejl, hvor tooltips for sammenligningsperioder viste forkerte datoer.',
              'Løst et problem, hvor diagramannotationer kunne forhindre diagrammer i at blive vist korrekt.',
              'Introduceret et nyt /event tracking-endpoint med tydeligere semantik og et navn, der bedre afspejler vores privacy-first arkitektur. Eksisterende /track-integrationer fungerer fortsat uden ændringer.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.7',
      releasedAt: '2025-12-07',
      title: 'Diagramannoteringer, kampagne-fokuseret visning og sikkerhedsstyrkelse',
      summary:
        'Kampagnesiden fokuserer nu på navngivne UTM-kampagner, hoveddiagrammer understøtter annotationer, autentificering er styrket, og flere pålidelighedsrettelser forbedrer nøjagtighed og sikkerhed.',
    },
    sections: [
      {
        id: 'v127-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Kampagnesiden er fuldstændig genopbygget med fokus på navngivne UTM-kampagner, hvilket giver tydeligere og mere meningsfuld indsigt end den tidligere aggregerede visning.',
              'Du kan nu tilføje annotationer til hoveddiagrammer for at fremhæve vigtige begivenheder, udgivelser eller trafikændringer.',
              'Sletning af et dashboard inkluderer nu en kort sikkerhedsnedtælling for at forhindre utilsigtet fjernelse.',
            ],
          },
        ],
      },
      {
        id: 'v127-security-auth',
        title: 'Sikkerhed & Autentificering',
        blocks: [
          {
            type: 'list',
            items: [
              'Autentificering er styrket, hvilket forbedrer sessionernes integritet og beskyttelse.',
              'Patchet den seneste React Server Components-sårbarhed (CVE-2025-66478) ved at opdatere til den seneste sikre Next.js-udgivelse.',
            ],
          },
        ],
      },
      {
        id: 'v127-improvements-and-fixes',
        title: 'Forbedringer & Rettelser',
        blocks: [
          {
            type: 'list',
            items: [
              'Fikset en race condition, der kunne oprette dublerede abonnementer, når nye konti blev oprettet.',
              'Korrigerede side-per-session-beregninger i Pages-visningen, så metrikkerne nu nøjagtigt afspejler faktisk brug.',
              'Kontoverificering giver nu klarere feedback under verifikationsprocessen.',
              'Changelog-popup-layoutet er nu optimeret til små skærme, hvilket forbedrer læsbarheden på mobile enheder.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.6',
      releasedAt: '2025-12-01',
      title: 'Redesignet Funnels og Smartere Kort',
      summary:
        'Funnels er fuldt redesignet med bedre visualiseringer. Verdenskortet understøtter nu sammenligninger og har forbedrede tooltips. Denne udgivelse inkluderer også fejlrettelser og opdaterede oversættelser.',
    },
    sections: [
      {
        id: 'v126-new-features',
        title: 'Nye Funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Funnels-siden har et helt nyt, visuelt layout, der er lettere at bruge og forstå.',
              'Verdenskortet understøtter nu sammenligninger mellem forskellige perioder.',
              'Tooltips på verdenskortet giver nu klarere indsigt og bedre ydeevne.',
            ],
          },
        ],
      },
      {
        id: 'v126-enhancements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: ['Manglende oversættelser er tilføjet, så brugere verden over får en mere ensartet oplevelse.'],
          },
        ],
      },
      {
        id: 'v126-bug-fixes',
        title: 'Fejlrettelser',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettede dublerede notifikationer ved overskridelse af planbegrænsninger.',
              'Rettede indlæsningsproblemer ved valg af fremtidige datointervaller.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.5',
      releasedAt: '2025-11-24',
      title: 'Mere præcis data og mere kontrol',
      summary:
        'Forbedret dataintegritet, strammere kontrol over indgående trafik og en række stabilitetsforbedringer.',
    },
    sections: [
      {
        id: 'v125-new-features',
        title: 'Nye funktioner',
        blocks: [
          {
            type: 'list',
            items: [
              'Sammenlign perioder direkte i verdenskort-visualiseringen.',
              'Bloker events fra specifikke IP-adresser for at undgå skæve eller uønskede besøg (fx dine egne).',
              'Afvis automatisk events fra domæner, der ikke matcher dit dashboard-domæne.',
            ],
          },
        ],
      },
      {
        id: 'v125-enhancements',
        title: 'Forbedringer',
        blocks: [
          {
            type: 'list',
            items: [
              'Core Web Vitals-labels er gjort klarere og mere forståelige.',
              'Antarktis skjules fra verdenskortet, medmindre der er besøgsdata.',
              'Tilføjet en "Rapportér en bug"-knap direkte i appen.',
              'Favicons er blevet tilføjet til dashboards.',
            ],
          },
        ],
      },
      {
        id: 'v125-bug-fixes',
        title: 'Bugfixes',
        blocks: [
          {
            type: 'list',
            items: [
              'Fikset et problem, der kunne forhindre Core Web Vitals-siden i at loade.',
              'Løst sommertid-problemer, der påvirkede viste analyser.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.4',
      releasedAt: '2025-11-16',
      title: 'Live Demo Workspace & Opdateret Landing Page',
      summary:
        'Denne opdatering introducerer et nyt live demo workspace, en redesignet landing page og forbedret intern performance-monitorering for hurtigere og mere stabile dashboards.',
    },
    sections: [
      {
        id: 'v124-live-demo-workspace',
        title: 'Live Demo Workspace',
        blocks: [
          {
            type: 'text',
            body: 'Du kan nu udforske Betterlytics via et fuldt interaktivt demo workspace.',
          },
          {
            type: 'list',
            items: [
              'Gennemse dashboards, funnels og tabeller med præ-udfyldte eksempeldata',
              'Test filtre, opdelinger og sammenligninger uden at røre produktionsdata',
              'Del demoen med kolleger for at vise platformens muligheder',
            ],
          },
        ],
      },
      {
        id: 'v124-redesigned-landing-page',
        title: 'Redesignet Landing Page',
        blocks: [
          {
            type: 'text',
            body: 'Den offentlige hjemmeside er opdateret med klarere budskaber, nye visuals og forbedret navigation, så besøgende nemmere kan forstå, hvad Betterlytics tilbyder.',
          },
          {
            type: 'list',
            items: [
              'Opdateret tekst, der fremhæver kernemuligheder som analytics, funnels og session replay',
              'Nye screenshots, der afspejler produktet korrekt, også på mobil',
            ],
          },
        ],
      },
      {
        id: 'v124-performance-monitoring',
        title: 'Forbedret Performance-Monitorering',
        blocks: [
          {
            type: 'text',
            body: 'Platformens interne performance-telemetri er blevet styrket for hurtigere at opdage problemer og holde dashboards responsive.',
          },
          {
            type: 'list',
            items: [
              'Hurtigere identifikation af problemer, der påvirker forespørgsler eller loading-tid',
              'Mere indsigt i miljøadfærd for en mere stabil oplevelse',
              'Et stærkere fundament for løbende performance-forbedringer',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.3',
      releasedAt: '2025-10-26',
      title: 'Smartere Søgning, Klarere Filtre & Stabilitetsforbedringer',
      summary:
        'Denne opdatering introducerer forbedret søgning og filtrering, mere informative visualiseringer, bedre session replay og flere stabilitets- og UX-forbedringer.',
    },
    sections: [
      {
        id: 'v123-search-filters',
        title: 'Forbedret Søgning & Filtre',
        blocks: [
          {
            type: 'text',
            body: 'Søgning og filtrering skalerer nu bedre med store datasæt, hvilket gør det nemmere at finde den information, du har brug for.',
          },
          {
            type: 'list',
            items: [
              'Rige søgefunktioner til hurtigt at finde vigtige events, sider og egenskaber',
              'Mere responsive oversigtstabeller med passende begrænsninger for store workspaces',
              'Filtre gemmes i URL’en, så filtrerede visninger nemt kan bogmærkes og deles',
              'Rettelser til filtervalg og hierarkiske tabeller for mere pålidelige opdelinger',
            ],
          },
        ],
      },
      {
        id: 'v123-visual-context',
        title: 'Mere Kontekst i Visualiseringer',
        blocks: [
          {
            type: 'text',
            body: 'Flere visuelle komponenter viser nu ekstra detaljer, så du kan tolke trends hurtigere og med færre klik.',
          },
          {
            type: 'list',
            items: [
              'Udvidelige enhedsdetaljer med specifikke browsere og platforme',
              'Ugentlige heatmaps med hover-værktøjstip, der viser præcise tal og tidspunkter',
              '"Ingen ændring"-resuméer, der tydeligt fremhæver stabile sammenligningsperioder',
            ],
          },
        ],
      },
      {
        id: 'v123-session-replay',
        title: 'Forbedringer af Session Replay',
        blocks: [
          {
            type: 'text',
            body: 'Session replays er nu mere pålidelige og præcise, så du trygt kan gennemgå brugerinteraktioner uden at misse vigtige handlinger.',
          },
          {
            type: 'list',
            items: [
              'Mere pålidelige og nøjagtige optagelser af brugerinteraktioner',
              'Forbedret afspilning af sessioner, så vigtige handlinger fanges korrekt',
            ],
          },
        ],
      },
      {
        id: 'v123-timezone-alignment',
        title: 'Tidszonejustering af Dashboards',
        blocks: [
          {
            type: 'text',
            body: 'Dashboards viser nu hver brugers lokale tid for mere intuitiv rapportering.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.2',
      releasedAt: '2025-10-20',
      title: 'Privatlivsfokuseret Session Replay & Hurtigere Dashboards',
      summary:
        'Denne opdatering introducerer anonymiseret session replay, forbedret ydeevne på dashboards og opdaterede oversættelser for en bedre global oplevelse.',
    },
    sections: [
      {
        id: 'v122-session-replay',
        title: 'Privatlivsfokuseret Session Replay',
        blocks: [
          {
            type: 'text',
            body: 'Session replay er nu tilgængelig og viser anonymiserede optagelser af, hvordan besøgende interagerer med dit site. Følsomme oplysninger som tekst, formularfelter og billeder maskeres automatisk for at beskytte brugerens privatliv.',
          },
          {
            type: 'list',
            items: [
              'Se, hvor brugerne tøver, scroller eller forlader siden',
              'Identificer frustrationer som rage clicks',
              'Del optagelser med dit team uden at eksponere personlige data',
            ],
          },
        ],
      },
      {
        id: 'v122-faster-dashboards',
        title: 'Hurtigere og Smidigere Dashboards',
        blocks: [
          {
            type: 'text',
            body: 'Vi har reduceret unødvendige gen-renderinger i kernesiderne, så dashboards føles hurtigere, især i større workspaces. Navigering mellem rapporter og brug af filtre er nu mere responsivt.',
          },
        ],
      },
      {
        id: 'v122-translation-improvements',
        title: 'Forbedrede Oversættelser',
        blocks: [
          {
            type: 'text',
            body: 'Manglende oversættelser og inkonsekvent tekst er blevet opdateret, hvilket giver en mere poleret og ensartet oplevelse for internationale teams.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.1',
      releasedAt: '2025-09-22',
      title: 'Smartere Tidsintervaller & Mere Præcise Oversigtsmålinger',
      summary:
        'Denne opdatering tilføjer flere tids- og sammenligningsmuligheder, retter inkonsekvenser i oversigtsmålinger og forbedrer tilgængelighed samt mobilbrugervenlighed.',
    },
    sections: [
      {
        id: 'v121-time-comparison',
        title: 'Smartere Tids- & Sammenligningsintervaller',
        blocks: [
          {
            type: 'text',
            body: 'Tidsintervaller tilbyder nu flere forudindstillede muligheder og tydeligere sammenligningsvalg, så du kan besvare almindelige rapporteringsspørgsmål hurtigere.',
          },
          {
            type: 'list',
            items: [
              'Skift hurtigt til intervaller som sidste 24 timer, sidste 7 dage, sidste 14 dage eller sidste kvartal',
              'Sammenlign ydeevne med foregående periode eller sidste år, med mulighed for at justere ugedage for renere sammenligninger',
              'Tids- og sammenligningsvælgere er nu separate for bedre klarhed og kontrol',
            ],
          },
        ],
      },
      {
        id: 'v121-overview-metrics',
        title: 'Mere Præcise Oversigtsmålinger',
        blocks: [
          {
            type: 'text',
            body: 'Flere forbedringer sikrer mere pålidelige rapporter på oversigtssiden.',
          },
          {
            type: 'list',
            items: [
              'Summary-kort viser nu værdier fuldt synkroniseret med underliggende diagrammer og tabeller',
              'Pageview-tælling er blevet forbedret, så inaktive faner i baggrunden ikke længere øger totalsummen',
            ],
          },
        ],
      },
      {
        id: 'v121-accessibility',
        title: 'Forbedret Tilgængelighed & Mobilbrugervenlighed',
        blocks: [
          {
            type: 'text',
            body: 'Vi har fortsat med at forbedre den samlede brugervenlighed i Betterlytics, især for login og for teams på mindre skærme.',
          },
          {
            type: 'list',
            items: [
              'Login-formularer fungerer nu bedre med tastaturnavigation og hjælpemidler',
              'Mobil-layouts er forbedret, så dashboards og kontroller er lettere at bruge på små skærme',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.0',
      releasedAt: '2025-09-14',
      title: 'Ugentligt Heatmap, Nyt UI & Core Web Vitals',
      summary:
        'Denne opdatering introducerer en komplet redesign af Betterlytics-websitet, et ugentligt engagement-heatmap, opdaterede oversigtsmålinger, guidet onboarding for nye workspaces og Core Web Vitals baseret på rigtige brugere.',
    },
    sections: [
      {
        id: 'v120-redesign',
        title: 'Komplet Website- & Dashboard-Redesign',
        blocks: [
          {
            type: 'text',
            body: 'Hele websitet og alle dashboards er blevet opdateret med et nyt visuelt tema, ensartede farver, konsekvent typografi og forbedret layout. Navigation, tabeller, diagrammer, dialoger og værktøjstip er blevet finjusteret for en renere og mere intuitiv oplevelse på både desktop og mobil.',
          },
        ],
      },
      {
        id: 'v120-weekly-heatmap',
        title: 'Ugentligt Engagement-Heatmap',
        blocks: [
          {
            type: 'text',
            body: 'Oversigtssiden inkluderer nu et ugentligt heatmap, der viser trafikmønstre efter dag og time. Spot hurtigt spidsperioder, stille timer og usædvanlige aktivitetstoppe.',
          },
        ],
      },
      {
        id: 'v120-overview-context',
        title: 'Mere Kontekst i Oversigtsdiagrammer',
        blocks: [
          {
            type: 'text',
            body: 'To nye målekort er blevet tilføjet til oversigtsdiagrammet: samlet sessionsantal og gennemsnitlig besøgsvarighed. Det gør det nemmere at koble højniveau trafiktrends med, hvor længe folk faktisk bliver på dit site.',
          },
        ],
      },
      {
        id: 'v120-sparkline-trends',
        title: 'Mere Detaljerede Sparkline-Trends',
        blocks: [
          {
            type: 'text',
            body: 'Sparkline-grafik i oversigtskortene understøtter nu mere finmasket tidsintervaller, hvilket giver et klarere overblik over, hvordan målinger bevæger sig inden for det valgte interval. Korte udsving og fald er lettere at spotte uden at åbne en fuld rapport.',
          },
        ],
      },
      {
        id: 'v120-guided-onboarding',
        title: 'Guidet Onboarding for Nye Brugere',
        blocks: [
          {
            type: 'text',
            body: 'Nye konti får nu en trin-for-trin onboarding, der dækker tilføjelse af tracking-scriptet og udforskning af kernedashboards, hvilket gør opsætning hurtigere og mere overskuelig.',
          },
        ],
      },
      {
        id: 'v120-core-web-vitals',
        title: 'Core Web Vitals fra Rigtige Brugere',
        blocks: [
          {
            type: 'text',
            body: 'Betterlytics indsamler nu Core Web Vitals direkte fra rigtige besøgs-sessioner, hvilket giver et nøjagtigt billede af site-performance. Brug disse målinger til at opdage og rette regressionsproblemer, før de påvirker konverteringer.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.1.1',
      releasedAt: '2025-08-24',
      title: 'Sporing af Udgående Links, Hurtigere Tidsintervaller & Italiensk Lokalisation',
      summary:
        'Du kan nu spore klik på udgående links, bruge nye hurtige tidsintervaller til hurtigere analyse og få adgang til Betterlytics på italiensk.',
    },
    sections: [
      {
        id: 'v111-outbound-links',
        title: 'Sporing af Udgående Links',
        blocks: [
          {
            type: 'text',
            body: 'Udgående link-sporing er nu tilgængelig og viser, hvilke eksterne destinationer der får mest engagement. Dette hjælper dig med at måle, hvordan CTA’er mod partnere, dokumentation eller andre eksterne sider præsterer.',
          },
        ],
      },
      {
        id: 'v111-time-range-shortcuts',
        title: 'Hurtigere Tidsintervalgenveje',
        blocks: [
          {
            type: 'text',
            body: 'Tidsvælgeren indeholder nu flere hurtige muligheder og mere detaljerede intervaller, så du nemt kan hoppe til almindelige rapporteringsvinduer eller zoome ind på trends uden manuel datovalg.',
          },
        ],
      },
      {
        id: 'v111-italian-localization',
        title: 'Italiensk Lokalisation',
        blocks: [
          {
            type: 'text',
            body: 'Dashboardet er nu tilgængeligt på italiensk, hvilket giver en mere naturlig oplevelse for italiensktalende teams i navigation, rapporter og indstillinger.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.1.0',
      releasedAt: '2025-08-15',
      title: 'Lokaliserede Dashboards, Smartere Kort & Flere Sammenligninger',
      summary:
        'Dashboards er nu tilgængelige på flere sprog, verdenskortet er lettere at udforske, og sammenligningsværdier vises i flere diagrammer og fremdriftsindikatorer.',
    },
    sections: [
      {
        id: 'v110-dashboard-localization',
        title: 'Dashboard Lokalisering',
        blocks: [
          {
            type: 'text',
            body: 'Alle hovedsider i dashboardet er nu lokaliserede, så teams kan navigere, læse etiketter og se metrics på deres foretrukne sprog.',
          },
        ],
      },
      {
        id: 'v110-world-map',
        title: 'Forbedrede Verdenskort-Interaktioner',
        blocks: [
          {
            type: 'text',
            body: 'Verdenskortet er blevet forbedret, så regioner er lettere at holde musen over, vælge og sammenligne. Mindre eller tæt pakkede områder reagerer nu mere jævnt, og regionale grupperinger er tydeligere ved første blik.',
          },
        ],
      },
      {
        id: 'v110-comparison-values',
        title: 'Udvidede Sammenligningsværdier',
        blocks: [
          {
            type: 'text',
            body: 'Flere diagrammer og fremdriftsbjælker inkluderer nu hover-værktøjer med sammenligningsværdier, så det er nemmere at se, hvordan den aktuelle performance står i forhold til baseline uden at skifte visning.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.2',
      releasedAt: '2025-08-13',
      title: 'Rydigere Verdenskort & Mere Præcis Eventsporing',
      summary:
        'Denne opdatering forbedrer læsbarheden af verdenskortet og introducerer smartere URL-normalisering for mere præcis event-rapportering.',
    },
    sections: [
      {
        id: 'v102-world-map',
        title: 'Forbedringer af Verdenskort',
        blocks: [
          {
            type: 'text',
            body: 'Verdenskortet er opdateret med klarere visuelle elementer og landeflag, hvilket gør det lettere at overskue og forstå, hvor trafikken kommer fra. Kontrast og ikonografi er forbedret for bedre læsbarhed.',
          },
        ],
      },
      {
        id: 'v102-cleaner-urls',
        title: 'Rydigere Event-URLs',
        blocks: [
          {
            type: 'text',
            body: 'Event-URLs normaliseres nu automatisk, så variationer som trailing slashes eller "www" fjernes, og lignende trafik grupperes korrekt for mere konsekvent rapportering.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.1',
      releasedAt: '2025-08-11',
      title: 'Social Login, Funnels & Gravatar Avatars',
      summary:
        'Denne opdatering introducerer login med Google og GitHub, nye funnel-analyser til at spore frafald, og valgfri Gravatar-avatarer til arbejdsområder.',
    },
    sections: [
      {
        id: 'v101-social-login',
        title: 'Login med Google & GitHub',
        blocks: [
          {
            type: 'text',
            body: 'Brugere kan nu logge ind med Google eller GitHub for lettere onboarding og hurtigere oprettelse af konto.',
          },
        ],
      },
      {
        id: 'v101-funnels',
        title: 'Funnels til Frafaldsanalyse',
        blocks: [
          {
            type: 'text',
            body: 'Funnels er nu tilgængelige, så du kan visualisere, hvordan brugere bevæger sig gennem flertrinsrejser, og hvor de falder fra. Brug dette til at optimere tilmeldingsflows, onboarding og andre nøglekonverteringer.',
          },
        ],
      },
      {
        id: 'v101-gravatar',
        title: 'Gravatar Avatarer',
        blocks: [
          {
            type: 'text',
            body: 'Brugere kan nu aktivere Gravatar-baserede profilbilleder, hvilket giver simple og genkendelige avatarer uden behov for upload.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.0',
      releasedAt: '2025-08-01',
      title: 'Betterlytics 1.0 Lancering + To-Faktor Autentifikation',
      summary:
        'Den første stabile version af Betterlytics introducerer en pålidelig analysetjeneste samt valgfri to-faktor autentifikation (TOTP) for øget kontosikkerhed.',
    },
    sections: [
      {
        id: 'v100-launch',
        title: 'Betterlytics 1.0',
        blocks: [
          {
            type: 'text',
            body: 'Version 1.0 markerer den første stabile udgivelse af Betterlytics og samler kerneoplevelsen af dashboardet i et produkt klar til produktion for teams, der værdsætter privatlivsvenlig analyse.',
          },
        ],
      },
      {
        id: 'v100-totp',
        title: 'To-Faktor Autentifikation (TOTP)',
        blocks: [
          {
            type: 'text',
            body: 'Brugere kan nu aktivere tidsbaserede engangskoder (TOTP) for deres konti, hvilket giver et ekstra sikkerhedslag oven på adgangskoder. Enhver standard autentifikationsapp kan bruges.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v0.1.0',
      releasedAt: '2025-04-25',
      title: 'Tidlige Fundamenter for Betterlytics',
      summary:
        'Vi begyndte at bygge Betterlytics med fokus på privatlivsvenlig analyse, et intuitivt dashboard og en hurtig og pålidelig event-pipeline.',
    },
    sections: [
      {
        id: 'v010-project-kickoff',
        title: 'Projektstart',
        blocks: [
          {
            type: 'text',
            body: 'Udviklingen startede med en lille intern prototype, der kombinerede en event-pipeline, et tidligt dashboard og de første charting-eksperimenter. Fra dag ét var målet at gøre produkt- og marketinganalyse pålidelig, handlingsorienteret og GDPR-kompatibel.',
          },
        ],
      },
      {
        id: 'v010-performance-architecture',
        title: 'Performance-Fokuseret Arkitektur',
        blocks: [
          {
            type: 'text',
            body: 'I modsætning til mange open-source analysetjenester bygget i JavaScript eller lignende sprog, prioriterede vi hastighed og skalerbarhed. Tidlige beslutninger inkluderede brug af Rust til effektiv beregning og ClickHouse til højtydende datalagring, hvilket sikrer, at platformen kan håndtere store datasæt uden at blive langsom.',
          },
        ],
      },
      {
        id: 'v010-foundations',
        title: 'Fundamenter, Ikke Funktioner',
        blocks: [
          {
            type: 'text',
            body: 'I denne pre-1.0-periode fokuserede vi på den underliggende arkitektur frem for offentlige funktioner: design af lagring, formning af datamodellen og optimering af forespørgselsydelse, inden vi åbnede adgang bredere.',
          },
        ],
      },
    ],
  },
] as const;
