import type { ChangelogEntryData } from '@/entities/system/changelog.entities';

const v170ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.7.0',
    releasedAt: '2026-12-26',
    title: 'Omsetning fra Stripe og Polar',
    summary:
      'Koble til Stripe eller Polar, og se hvilke kilder og kampanjer som gir betalende kunder, uten informasjonskapsler. Denne utgivelsen gjør også varmekart tilgjengelig på mobilen og viser den samme gjennomsnittlige besøksvarigheten overalt.',
  },
  sections: [
    {
      id: 'v170-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Koble til Stripe eller Polar, og se omsetningen din i oversikten, rett ved siden av trafikken.',
            'Henvisere og Kampanjer viser nå omsetning, nye kunder og hva et besøk er verdt for hver kilde og kampanje.',
            'Betalinger knyttes til besøk med en tilfeldig referanse som kassen din sender med. Det krever ingen informasjonskapsler, og navn, e-postadresser og kortopplysninger lagres aldri.',
            'Bare eiere og administratorer ser omsetningen, til en av dem viser den til alle medlemmer.',
            'Claude, Cursor og andre MCP-klienter kan svare på spørsmål om omsetningen din.',
            'Omsetning er inkludert fra Plus-planen og oppover, og når du hoster selv.',
          ],
        },
      ],
    },
    {
      id: 'v170-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Varmekart fungerer nå på mobilen.',
            'Administratorer av en selvhostet instans får nå beskjed når det finnes en nyere versjon av Betterlytics.',
            'Kosovo og Gibraltar har nå egne områder på verdenskartet.',
            'Diverse forbedringer i brukervennlighet på tvers av dashbordet.',
          ],
        },
      ],
    },
    {
      id: 'v170-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: ['Den gjennomsnittlige besøksvarigheten teller nå med alle sesjoner, så den er lik overalt.'],
        },
      ],
    },
    {
      id: 'v170-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Generelle sikkerhets- og avhengighetsoppdateringer for å holde Betterlytics stabilt og sikkert.',
          ],
        },
      ],
    },
  ],
};

const v170ChangelogModalNb: ChangelogEntryData = {
  metadata: v170ChangelogEntryNb.metadata,
  sections: [
    {
      id: 'v170-modal-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Koble til Stripe eller Polar under Innstillinger > Omsetning, og se hvilke kilder og kampanjer som gir betalende kunder.',
            'Det fungerer uten informasjonskapsler, og navn, e-postadresser og kortopplysninger lagres aldri.',
            'Omsetning er inkludert fra Plus-planen og oppover, og når du hoster selv.',
          ],
        },
      ],
    },
    {
      id: 'v170-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Varmekart fungerer nå på mobilen.',
            'Diverse forbedringer i brukervennlighet på tvers av dashbordet.',
          ],
        },
      ],
    },
    {
      id: 'v170-modal-fixes',
      title: 'Rettelser',
      blocks: [
        {
          type: 'list',
          items: ['Den gjennomsnittlige besøksvarigheten er nå lik overalt.'],
        },
      ],
    },
    {
      id: 'v170-modal-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Generelle sikkerhets- og avhengighetsoppdateringer for å holde Betterlytics stabilt og sikkert.',
          ],
        },
      ],
    },
  ],
};

const v161ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.6.1',
    releasedAt: '2026-12-12',
    title: 'Årlig betaling og et mer detaljert verdenskart',
    summary:
      'Plus og Business kan nå betales årlig med 2 måneder gratis. Denne utgivelsen legger også til dusinvis av land og områder som manglet på verdenskartet, viser landnavn når du filtrerer på land, og retter et par mindre feil.',
  },
  sections: [
    {
      id: 'v161-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: ['Du kan nå betale årlig for Plus og Business og få 2 måneder gratis.'],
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
            'Verdenskartet er tegnet på nytt med flere detaljer og viser nå dusinvis av land og områder som manglet før, for eksempel Hongkong, Singapore og mange øystater.',
            'Når du filtrerer på land, vises landene nå med navn og flagg i stedet for landkoder, og du kan søke på navn.',
            'Varmekart lagrer nå færre detaljer om hvert klikk.',
            'Diverse forbedringer i brukervennlighet på tvers av dashbordet.',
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
            'Når du bytter plan, tar e-postvarslene om forbruk nå utgangspunkt i den nye hendelsesgrensen din.',
            'Besøk fra in-app-nettlesere på iOS vises nå med Safari-ikonet i stedet for Chrome-ikonet, og TikToks in-app-nettleser har fått sitt eget ikon.',
          ],
        },
      ],
    },
    {
      id: 'v161-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Generelle sikkerhets- og avhengighetsoppdateringer for å holde Betterlytics stabilt og sikkert.',
          ],
        },
      ],
    },
  ],
};

const v161ChangelogModalNb: ChangelogEntryData = {
  metadata: v161ChangelogEntryNb.metadata,
  sections: [
    {
      id: 'v161-modal-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: ['Du kan nå betale årlig for Plus og Business og få 2 måneder gratis.'],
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
            'Verdenskartet viser nå dusinvis av land og områder som manglet før.',
            'Når du filtrerer på land, vises landene med navn og flagg i stedet for koder.',
            'Varmekart lagrer nå færre detaljer om hvert klikk.',
            'Diverse forbedringer i brukervennlighet på tvers av dashbordet.',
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
            'E-postvarsler om forbruk tar utgangspunkt i den nye hendelsesgrensen når du bytter plan.',
            'In-app-nettlesere på iOS vises med Safari-ikonet i stedet for Chrome-ikonet.',
          ],
        },
      ],
    },
    {
      id: 'v161-modal-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Generelle sikkerhets- og avhengighetsoppdateringer for å holde Betterlytics stabilt og sikkert.',
          ],
        },
      ],
    },
  ],
};

const v160ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.6.0',
    releasedAt: '2026-11-29',
    title: 'Varmekart for klikk og MCP-innlogging',
    summary:
      'Betterlytics har nå varmekart som viser hvor de besøkende klikker på hver side, og du kan koble til MCP-klienter som Claude og Cursor bare ved å logge inn. Denne utgivelsen gjør også MCP-nøkler om til personlige tilgangsnøkler som alle medlemmer kan opprette.',
  },
  sections: [
    {
      id: 'v160-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Varmekart er her. Se hvor de besøkende klikker på hver side, både på desktop, nettbrett og mobil.',
            'Varmekartet vises oppå et opptak av siden, som du tar direkte fra dashbordet, og du kan bytte mellom tidligere opptak.',
            'Du bestemmer selv om varmekart skal være slått på, og klikk knyttes ikke til enkeltbesøkende eller sesjoner.',
            'Koble Claude, Cursor og andre MCP-klienter til Betterlytics bare ved å logge inn, og velg hvilke dashbord de skal ha tilgang til.',
            'Administrer MCP-tilkoblingene dine under den nye MCP-fanen i brukerinnstillingene.',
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
            'MCP-nøkler er nå personlige tilgangsnøkler, og alle medlemmer, også de som bare har lesetilgang, kan opprette sine egne i brukerinnstillingene. En nøkkel kan bare se det samme som personen som opprettet den.',
            'Du kan endre hvilke dashbord en nøkkel har tilgang til, uten å måtte lage en ny.',
            'Eksisterende MCP-nøkler tilhører nå medlemmet som opprettet dem, og slutter å virke hvis vedkommende ikke lenger er medlem av dashbordet.',
            'Eiere og administratorer kan slå av MCP-tilgang for et dashbord og se alle tilkoblinger og nøkler som har tilgang til det.',
          ],
        },
      ],
    },
  ],
};

const v160ChangelogModalNb: ChangelogEntryData = {
  metadata: v160ChangelogEntryNb.metadata,
  sections: [
    {
      id: 'v160-modal-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Varmekart er her. Se hvor de besøkende klikker på hver side, både på desktop, nettbrett og mobil.',
            'Varmekartet vises oppå et opptak av siden, som du tar direkte fra dashbordet, og du kan bytte mellom tidligere opptak.',
            'Du bestemmer selv om varmekart skal være slått på, og klikk knyttes ikke til enkeltbesøkende eller sesjoner.',
            'Koble Claude, Cursor og andre MCP-klienter til Betterlytics bare ved å logge inn, og velg hvilke dashbord de skal ha tilgang til.',
            'Administrer MCP-tilkoblingene dine under den nye MCP-fanen i brukerinnstillingene.',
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
            'MCP-nøkler er nå personlige tilgangsnøkler, og alle medlemmer, også de som bare har lesetilgang, kan opprette sine egne i brukerinnstillingene. En nøkkel kan bare se det samme som personen som opprettet den.',
            'Du kan endre hvilke dashbord en nøkkel har tilgang til, uten å måtte lage en ny.',
            'Eksisterende MCP-nøkler tilhører nå medlemmet som opprettet dem, og slutter å virke hvis vedkommende ikke lenger er medlem av dashbordet.',
            'Eiere og administratorer kan slå av MCP-tilgang for et dashbord og se alle tilkoblinger og nøkler som har tilgang til det.',
          ],
        },
      ],
    },
  ],
};

const v154ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.4',
    releasedAt: '2026-11-25',
    title: 'Renere data og rettelser i kartet',
    summary:
      'Færre besøk fra bots havner i statistikken din, og ugyldige egenskaper på egendefinerte hendelser håndteres nå bedre. Denne utgivelsen gjør det også enklere å trekke tilbake samtykke til session replay og retter feil på verdenskartet og i nøkkeltallene under Henvisere.',
  },
  sections: [
    {
      id: 'v154-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Bot-filteret fanger nå opp flere automatiserte besøk.',
            'Ugyldige egenskaper på egendefinerte hendelser håndteres nå bedre.',
            'Når en besøkende trekker tilbake samtykket til session replay, stopper opptaket nå med en gang, også i andre åpne faner.',
            'Når du sletter et dashbord, blir adresser og egne domener for statussidene nå frigjort, slik at de kan brukes på nytt.',
            'Diverse forbedringer i brukervennlighet på tvers av dashbordet.',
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
            'Rettet et problem der land med besøkende av og til kunne vises i svart på verdenskartet.',
            'Nøkkeltallene under Henvisere teller ikke lenger den samme sesjonen flere ganger.',
          ],
        },
      ],
    },
    {
      id: 'v154-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Generelle sikkerhets- og avhengighetsoppdateringer for å holde Betterlytics stabilt og sikkert.',
          ],
        },
      ],
    },
  ],
};

const v154ChangelogModalNb: ChangelogEntryData = {
  metadata: v154ChangelogEntryNb.metadata,
  sections: [
    {
      id: 'v154-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Bot-filteret fanger nå opp flere automatiserte besøk.',
            'Ugyldige egenskaper på egendefinerte hendelser håndteres nå bedre.',
            'Når en besøkende trekker tilbake samtykket til session replay, stopper opptaket nå med en gang, også i andre åpne faner.',
            'Når du sletter et dashbord, blir adresser og egne domener for statussidene nå frigjort, slik at de kan brukes på nytt.',
            'Diverse forbedringer i brukervennlighet på tvers av dashbordet.',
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
            'Rettet et problem der land med besøkende av og til kunne vises i svart på verdenskartet.',
            'Nøkkeltallene under Henvisere teller ikke lenger den samme sesjonen flere ganger.',
          ],
        },
      ],
    },
    {
      id: 'v154-modal-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Generelle sikkerhets- og avhengighetsoppdateringer for å holde Betterlytics stabilt og sikkert.',
          ],
        },
      ],
    },
  ],
};

const v153ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.3',
    releasedAt: '2026-11-08',
    title: 'Bedre overvåking og et finpusset kart',
    summary:
      'Sidemenyen viser nå når en oppetidsmonitor er nede, og oppetidsprosentene er mer nøyaktige og like overalt der du ser dem. Denne utgivelsen blokkerer også en bølge av henvisningsspam, finpusser geografikartet og retter en håndfull feil i overvåkingen og under Henvisere.',
  },
  sections: [
    {
      id: 'v153-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Menypunktet Overvåking i sidemenyen viser nå en rød prikk så lenge en av monitorene dine er nede.',
            'Perioder der en monitor ikke ble sjekket, telles ikke lenger som oppetid eller nedetid.',
            'Når du sletter en monitor, får du nå en advarsel hvis den brukes på en statusside.',
            'Oppetidssjekker er nå mer pålitelige.',
            'Bot-filteret blokkerer nå en bølge av henvisningsspam som dukket opp som falske besøk blant henvisningene dine.',
            'Popup-vinduer og filtre på geografikartet skjules ikke lenger bak andre deler av siden.',
            'Diverse forbedringer i brukervennlighet på tvers av dashbordet.',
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
            'Rettet et problem der oppetidsprosentene kunne variere litt fra sted til sted.',
            'Besøkende fra Svalbard telles nå riktig med under Norge.',
            'Varselinnstillingene for en monitor viser nå riktig hvem e-postvarslene sendes til.',
            'Filtre på henvisningskilde viser nå riktig kategorinavn, for eksempel «AI» eller «Søk».',
            'Rader merket «Ukjent» i tabellen under Henvisere viser ikke lenger sammenligningsverdien som hører til direkte trafikk.',
          ],
        },
      ],
    },
  ],
};

const v153ChangelogModalNb: ChangelogEntryData = {
  metadata: v153ChangelogEntryNb.metadata,
  sections: [
    {
      id: 'v153-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'En rød prikk i sidemenyen viser når en monitor er nede.',
            'Perioder der en monitor ikke ble sjekket, teller ikke lenger med i oppetiden.',
            'Sletter du en monitor, får du en advarsel hvis den brukes på en statusside.',
            'Mer pålitelige oppetidssjekker.',
            'En bølge av henvisningsspam blir nå blokkert.',
            'Popup-vinduer og filtre på geografikartet skjules ikke lenger.',
            'Diverse forbedringer i brukervennlighet på tvers av dashbordet.',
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
            'Oppetidsprosentene er nå like overalt.',
            'Besøkende fra Svalbard telles riktig med under Norge.',
            'Varselinnstillingene for monitorer viser riktig e-postmottaker.',
            'Filtre på henvisningskilde viser riktig kategorinavn.',
            'Ukjente henvisninger viser ikke lenger sammenligningsverdien for direkte trafikk.',
          ],
        },
      ],
    },
  ],
};

const v152ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.2',
    releasedAt: '2026-10-28',
    title: 'AI-trafikk og registrering av raseriklikk',
    summary:
      'Besøk fra AI-assistenter som ChatGPT og Claude har nå sin egen trafikkategori, og session replay kan registrere raseriklikk, slik at du lettere finner frustrerte besøkende. Denne utgivelsen gir også smartere filterforslag, et nytt MCP-verktøy for sesjonsrelaterte måltall, tydeligere SSL-varsler og flere rettelser knyttet til tidssoner.',
  },
  sections: [
    {
      id: 'v152-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Besøk fra AI-assistenter som ChatGPT, Claude, Gemini, Perplexity og Copilot er nå flyttet til sin egen AI-kategori.',
            'Session replay registrerer nå raseriklikk, altså når en besøkende klikker på samme sted igjen og igjen i rask rekkefølge.',
            'Du kan nå skjule og vise merknader i oversiktsgrafen.',
            'Statussider kan nå bruke en gjennomsiktig header som går i ett med siden.',
            'Et nytt MCP-verktøy lar AI-assistenten din rapportere om fluktfrekvens, besøksvarighet, sider per sesjon og inngangs- og utgangssider, fordelt på enhet, geografi, henviser eller kampanje.',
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
            'Filterforslag viser nå opptil 200 verdier, med de vanligste først.',
            'Session replay lagrer ikke lenger spørrestrengen eller #-fragmentet i URL-ene til sidene.',
            'Session replay tar nå opp mer pålitelig når besøkende raskt bytter mellom sider.',
            'Avspilleren for session replay har fått et oppfrisket utseende, blant annet med ny markør og nye klikkanimasjoner.',
            'Når en oppetidsmonitor feiler på grunn av et problem med SSL-sertifikatet, oppgir varslene og hendelsene nå nøyaktig hva som er galt.',
            'Etter innlogging kommer du nå tilbake til siden du prøvde å åpne.',
            'Diverse forbedringer i brukervennlighet på tvers av dashbordet.',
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
            'Grafer følger nå den valgte tidssonen din mer konsekvent.',
            'Filtre behandler nå % og _ som vanlige tegn. Tidligere kunne de fungere som skjulte wildcards og gi treff på mer enn det du skrev inn. Bruk * som wildcard.',
            'Feil fra console.error viser nå den faktiske meldingen med stack trace i stedet for {} når innsamling av konsollfeil er slått på.',
          ],
        },
      ],
    },
  ],
};

const v152ChangelogModalNb: ChangelogEntryData = {
  metadata: v152ChangelogEntryNb.metadata,
  sections: [
    {
      id: 'v152-modal-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Besøk fra AI-assistenter har nå sin egen AI-kategori.',
            'Session replay registrerer nå raseriklikk.',
            'Vis eller skjul merknader i oversiktsgrafen.',
            'Statussider kan bruke en gjennomsiktig header.',
            'Nytt MCP-verktøy for sesjonsrelaterte måltall, som fluktfrekvens og besøksvarighet.',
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
            'Filterforslag viser de vanligste verdiene først.',
            'Session replay lagrer ikke lenger spørrestrenger eller fragmenter i URL-er.',
            'Session replay tar opp mer pålitelig ved rask navigering mellom sider.',
            'Oppfrisket utseende i avspilleren for session replay.',
            'SSL-varsler oppgir nå nøyaktig hva som er galt med sertifikatet.',
            'Etter innlogging kommer du tilbake til siden du prøvde å åpne.',
            'Diverse forbedringer i brukervennlighet på tvers av dashbordet.',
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
            'Grafer følger den valgte tidssonen din mer konsekvent.',
            'Filtre behandler % og _ som vanlige tegn.',
            'Innsamlede konsollfeil viser den faktiske meldingen med stack trace.',
          ],
        },
      ],
    },
  ],
};

const v151ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.1',
    releasedAt: '2026-10-18',
    title: 'Sikkerhetsoppdateringer og bedre brukervennlighet',
    summary:
      'Denne utgivelsen styrker sikkerheten rundt teaminvitasjoner, MCP-nøkler, oppetidsmonitorer og webhooks. Den inneholder også en håndfull brukervennlighetsforbedringer og rettelser i dashbordet og session replay.',
  },
  sections: [
    {
      id: 'v151-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Dialogen Bytt passord viser nå passordkravene i en sjekkliste som oppdateres mens du skriver.',
            'Diverse mindre forbedringer i brukervennlighet, blant annet nettleser- og operativsystemikoner som lastes med en gang, en tydelig «Overvåker ikke funnet»-side, en kontroll som sikrer at hver monitor har minst én akseptert statuskode, og oversettelser som manglet.',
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
            'Hvis du bytter dashbord mens du ser på en oppetidsmonitor, en statusside eller en feil, havner du ikke lenger på en feilside.',
            'Session replay tar nå opp som det skal på nettsteder som også bruker andre analyseskript.',
            'En utløpt invitasjon hindrer deg ikke lenger i å invitere den samme personen på nytt.',
            'Feilmeldinger ved innlogging er nå tydeligere og forteller deg hva som gikk galt.',
          ],
        },
      ],
    },
    {
      id: 'v151-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Bare eiere og administratorer av dashbordet kan nå opprette og slette MCP-nøkler.',
            'Teaminvitasjoner er nå sikrere. Lenker til ventende invitasjoner vises bare for medlemmer som selv kan invitere, og invitasjoner kobles først til kontoen din når e-postadressen din er bekreftet.',
            'Oppetidsmonitorer og webhooks kan ikke lenger nå private og interne adresser eller skyleverandørers metadataadresser.',
            'Sikkerhetsrettelser i innlogging og e-postbekreftelse.',
          ],
        },
      ],
    },
  ],
};

const v151ChangelogModalNb: ChangelogEntryData = {
  metadata: v151ChangelogEntryNb.metadata,
  sections: [
    {
      id: 'v151-modal-improvements',
      title: 'Forbedringer',
      blocks: [
        {
          type: 'list',
          items: [
            'Dialogen Bytt passord viser passordkravene mens du skriver.',
            'Mindre forbedringer i brukervennlighet på tvers av dashbordet.',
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
            'Bytter du dashbord mens du ser på en oppetidsmonitor, en statusside eller en feil, havner du ikke lenger på en feilside.',
            'Session replay tar opp som det skal på nettsteder som også bruker andre analyseskript.',
            'Utløpte invitasjoner hindrer deg ikke lenger i å invitere den samme personen på nytt.',
            'Tydeligere feilmeldinger ved innlogging.',
          ],
        },
      ],
    },
    {
      id: 'v151-modal-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Bare eiere og administratorer kan opprette og slette MCP-nøkler.',
            'Sikkerhetsforbedringer i teaminvitasjoner, innlogging, oppetidsmonitorer og webhooks.',
          ],
        },
      ],
    },
  ],
};

const v150ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.0',
    releasedAt: '2026-09-27',
    title: 'Reservekoder for 2FA og raskere, mer pålitelig session replay',
    summary:
      'Tofaktorautentisering kommer nå med reservekoder, og session replay belaster nettstedet ditt mindre, er mer pålitelig og lastes raskere. Du kan nå også velge hvilken tidssone dashbordene dine vises i.',
  },
  sections: [
    {
      id: 'v150-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Tofaktorautentisering kommer nå med reservekoder til engangsbruk, slik at du fortsatt kan logge inn hvis du mister autentiseringsappen din.',
            'Under Innstillinger > Preferanser kan du velge hvilken tidssone dashbordene dine vises i. Standardvalget er fortsatt Oppdag automatisk.',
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
            'Session replay er optimalisert og belaster nå nettstedet ditt mindre.',
            'Session replay fanger nå langt mer pålitelig opp de siste par sekundene før en besøkende forlater siden.',
            'Opptakene i session replay lastes nå raskere i dashbordet, og avspillingen kommer fortere i gang.',
            'Mindre forbedringer i brukervennlighet på tvers av dashbordet.',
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
            'Rettet et problem der dashbordet ikke ble lastet inn i de sjeldne tilfellene der nettleseren ikke oppga en tidssone.',
          ],
        },
      ],
    },
  ],
};

const v150ChangelogModalNb: ChangelogEntryData = {
  metadata: v150ChangelogEntryNb.metadata,
  sections: [
    {
      id: 'v150-modal-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Tofaktorautentisering kommer nå med reservekoder til engangsbruk.',
            'Under Innstillinger > Preferanser kan du velge hvilken tidssone dashbordene dine vises i.',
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
            'Session replay belaster nå nettstedet ditt mindre.',
            'Session replay fanger nå pålitelig opp de siste par sekundene før en besøkende forlater siden.',
            'Opptakene i session replay lastes og kommer i gang raskere.',
            'Mindre forbedringer i brukervennlighet på tvers av dashbordet.',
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
          items: ['Dashbordet lastes nå selv når nettleseren ikke oppgir en tidssone.'],
        },
      ],
    },
  ],
};

const v149ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.9',
    releasedAt: '2026-09-06',
    title: 'Sterkere bot-filtrering og sikkerhetsoppdateringer',
    summary:
      'Den andre bølgen av bot-filtreringsreglene våre er nå live og fjerner crawlere og scraper-trafikk som tidligere ble telt som besøkende. Denne utgivelsen inneholder også store sikkerhetsoppdateringer i autentiseringen, sammen med en håndfull brukervennlighetsforbedringer og rettelser i filtre, trakter og teaminvitasjoner.',
  },
  sections: [
    {
      id: 'v149-bot-filtering',
      title: 'Sterkere bot-filtrering',
      blocks: [
        {
          type: 'text',
          body: 'I forrige utgivelse satte vi et stort sett med nye botgjenkjenningsregler i observasjonsmodus, der de flagget mistenkelig trafikk uten å røre tallene dine. Etter fire uker med måling mot ekte trafikk er reglene som viste seg å bare fange bots, nå aktivert.',
        },
        {
          type: 'text',
          body: 'Denne bølgen fjerner en gruppe navngitte crawlere, sammen med scraper-nettverk som går via proxyer på private hjemmenettverk, og som mange nettsteder har sett som uforklarlige besøk fra Vietnam, Brasil og Singapore. Bare regler som ikke viste noen reell interaksjon fra besøkende på tvers av tusenvis av sesjoner, ble aktivert, og de gjenværende reglene fortsetter i observasjonsmodus med tanke på kommende bølger.',
        },
      ],
    },
    {
      id: 'v149-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Når du klikker i dataene dine for å legge til et filter, får du nå et varsel om nøyaktig hva som ble endret, og du kan angre det.',
            'Teaminvitasjoner kommer nå med en lenke du kan dele, slik at du kan invitere folk via hvilken som helst kanal i stedet for å være avhengig av e-post.',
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
            'Ikoner for nettleser, operativsystem og enhet vises nå i nedtrekksmenyen for filtre, på aktive filter-chips og i trakttrinn.',
            'Mindre forbedringer i design og brukervennlighet på tvers av filtre og dashbordet.',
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
            'Redigering av en trakt kunne stokke om på trinnene ved lagring, noe som ubemerket endret både de viste trinnene og konverteringstallene. Rekkefølgen på trinnene bevares nå.',
            'Innloggede brukere får ikke lenger et glimt av knappene Logg inn og Kom i gang mens en side lastes.',
            'Lastelinjen øverst på siden blir ikke lenger stående og laste i det uendelige etter at du har åpnet en ekstern lenke i en ny fane eller klikket på en e-post- eller telefonlenke.',
          ],
        },
      ],
    },
    {
      id: 'v149-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Store sikkerhetsoppdateringer i autentisering og kontohåndtering, slik at kontoen og dataene dine forblir trygge.',
          ],
        },
      ],
    },
  ],
};

const v149ChangelogModalNb: ChangelogEntryData = {
  metadata: v149ChangelogEntryNb.metadata,
  sections: [
    {
      id: 'v149-modal-bot-filtering',
      title: 'Sterkere bot-filtrering',
      blocks: [
        {
          type: 'list',
          items: [
            'Den andre bølgen av bot-filtreringsregler er nå aktivert og fjerner navngitte crawlere og scraper-nettverk bak proxyer på private hjemmenettverk som tidligere ble telt som besøkende, inkludert den uforklarlige trafikken mange nettsteder så fra Vietnam, Brasil og Singapore.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Når du legger til et filter ved å klikke i dataene dine, vises nå hva som ble endret, og du kan angre det.',
            'Teaminvitasjoner kommer nå med en lenke du kan dele.',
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
            'Ikoner for nettleser, operativsystem og enhet vises nå i hele filterlinjen og i trakttrinn.',
            'Mindre forbedringer i design og brukervennlighet på tvers av dashbordet.',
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
            'Trakttrinn beholder rekkefølgen når en trakt redigeres.',
            'Innloggede brukere får ikke lenger et glimt av knappene for utloggede brukere i topplinjen mens en side lastes.',
            'Lastelinjen blir ikke lenger stående og laste i det uendelige etter at du har åpnet en ekstern lenke i en ny fane.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: ['Store sikkerhetsoppdateringer i autentisering og kontohåndtering.'],
        },
      ],
    },
  ],
};

const v148ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.8',
    releasedAt: '2026-08-16',
    title: 'Modernisert autentisering',
    summary:
      'Betterlytics kjører nå på et nytt system for kontoer og innlogging som vedlikeholdes aktivt og får løpende sikkerhetsoppdateringer. Alt fungerer som før, men tofaktorautentisering må settes opp på nytt.',
  },
  sections: [
    {
      id: 'v148-authentication',
      title: 'Modernisert autentisering',
      blocks: [
        {
          type: 'text',
          body: 'Vi har flyttet systemet som håndterer kontoen din, øktene dine og innloggingen, over på et moderne og aktivt utviklet fundament som får løpende sikkerhetsoppdateringer. Innlogging med e-post og passord, innlogging med Google og GitHub samt tofaktorautentisering fungerer som før, og passordet ditt, dashbordene dine, teammedlemmene dine og dataene dine er uendret.',
        },
        {
          type: 'list',
          items: [
            'Tofaktorautentisering må settes opp på nytt. Eksisterende oppsett kunne ikke flyttes med over til det nye systemet, og alle berørte har fått e-post.',
            'Du slår den på igjen ved å åpne Innstillinger i menyen ved profilbildet ditt og gå til Kontosikkerhet. Autentiseringsappen din får en ny QR-kode, og du kan slette den gamle Betterlytics-oppføringen.',
            'Du ble kanskje logget ut én gang da endringen ble rullet ut. Det skyldtes selve overgangen, ikke et problem med kontoen din.',
          ],
        },
      ],
    },
    {
      id: 'v148-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Når du slår på tofaktorautentisering, må du nå bekrefte passordet ditt før QR-koden vises.',
            'Når du slår av tofaktorautentisering, blir du nå bedt om passordet ditt i stedet for en kode fra autentiseringsappen.',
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
            'Det brukes nå færre ressurser på å bekrefte økten din, slik at det føles litt raskere å bevege seg rundt i dashbordet.',
          ],
        },
      ],
    },
  ],
};

const v147ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.7',
    releasedAt: '2026-08-09',
    title: 'Betterlytics-plugin for WordPress',
    summary:
      'Den offisielle WordPress-pluginen vår er nå ute: koble nettstedet ditt til rett fra wp-admin, uten å skrive en eneste linje kode. Denne utgivelsen gir deg også en forbruksoversikt under fakturering og første bølge av et mye sterkere bot-filter.',
  },
  sections: [
    {
      id: 'v147-wordpress',
      title: 'WordPress-plugin',
      blocks: [
        {
          type: 'text',
          body: 'Betterlytics har nå en offisiell WordPress-plugin, tilgjengelig i plugin-katalogen på WordPress.org. Installer den fra wp-admin, lim inn Site ID-en din, slå på sporing, og dataene begynner å komme inn. Du trenger ikke lime inn noe skript i temaet, og ingenting må gjøres på nytt etter en temaoppdatering.',
        },
        {
          type: 'list',
          items: [
            'Sidevisninger, besøkende, sesjoner, henvisninger, kampanjer, enheter og geografi, fra det øyeblikket du slår på sporing.',
            'Registrering av klikk på utgående lenker, Core Web Vitals og klikksporing på knapper og lenker, som alle slås på med ett enkelt valg.',
            'En veiviser inne i wp-admin som tar deg gjennom oppsettet.',
            'Alle innstillinger kan også styres fra WP-CLI, for nettsteder som rulles ut fra en pipeline.',
          ],
        },
        {
          type: 'text',
          body: 'Noen funksjoner settes opp direkte på sporingsskriptet og er ennå ikke en del av pluginen: session replay, feilsporing, dynamisk URL-gruppering og globale egenskaper. Foreløpig krever de at du legger inn sporingsskriptet manuelt. Dokumentasjonen vår har en egen WordPress-del som dekker oppsett, alle innstillinger og hva pluginen måler, og hva den ikke måler.',
        },
      ],
    },
    {
      id: 'v147-bot-filtering',
      title: 'Sterkere bot-filtrering',
      blocks: [
        {
          type: 'text',
          body: 'Automatisert trafikk er en av de største kildene til misvisende analyser, så vi har bygget om botgjenkjenningen vår fra grunnen av. Første bølge med nye regler er nå live og filtrerer bort flere bots, crawlere og henvisningsspam før de i det hele tatt når rapportene dine.',
        },
        {
          type: 'text',
          body: 'Parallelt kjører et mye større sett med regler i observasjonsmodus: de flagger mistenkelig bot-trafikk uten å påvirke tallene dine, slik at vi kan måle hver enkelt regel mot ekte trafikk før den begynner å filtrere. Det kommer flere bølger etter hvert som reglene viser seg å holde mål, og dataene dine blir litt renere for hver gang.',
        },
      ],
    },
    {
      id: 'v147-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Under fakturering finner du nå en forbruksoversikt som viser hvilke hendelsestyper det månedlige forbruket ditt består av, og hvor mye hvert av nettstedene dine bidrar med.',
            'Oversikten gjør det også tydelig hva som er gratis: tid på siden og rulledybde måles som separate hendelser, men teller ikke med i kvoten din.',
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
            'Hendelsespipelinen vår tåler nå utrullinger og driftsforstyrrelser bedre, slik at dataene dine fortsetter å komme inn som de skal.',
            'Mindre forbedringer i design og brukervennlighet på tvers av dashbordet.',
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
            'En gammel dashbord-lenke ender ikke lenger i en redirect-løkke. Du blir nå sendt videre til listen over dashbordene dine.',
          ],
        },
      ],
    },
    {
      id: 'v147-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Vi har sikret mottaket av hendelser bedre mot ugyldige og ondsinnede data, i tillegg til generelle sikkerhetsoppdateringer som holder Betterlytics stabil og sikker.',
          ],
        },
      ],
    },
  ],
};

const v146ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.6',
    releasedAt: '2026-08-02',
    title: 'Filtre på hendelsesegenskaper og forbedret hendelsesside',
    summary:
      'Filtrer analysene dine på hvilken som helst egenskap du sender med egendefinerte hendelser, utforsk alle hendelsene dine med søk og sortering, og koble oppetidsmonitorer og statussider til AI-assistentene dine.',
  },
  sections: [
    {
      id: 'v146-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Du kan nå filtrere og segmentere alle rapporter på egenskapene du sender med de egendefinerte hendelsene dine.',
            'Hendelsessiden viser nå hele hendelseslisten din med søk og sortering.',
            'Nye filtre for nettleserversjon og OS-versjon.',
            'Oppetidsovervåking, statussider og Globale egenskaper er nå tilgjengelige via MCP-serveren.',
            'MCP-nøkler kan nå få en utløpsdato når du oppretter dem.',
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
            'Filtre som ikke kan brukes på den aktuelle siden, vises nå som utilgjengelige i stedet for bare å gi tomme resultater.',
            'Wildcard-tegnet "*" kan nå brukes alene for å filtrere på om et felt i det hele tatt har en verdi.',
            'Du kan nå klikke på henvisningsdomener under Trafikkilder på oversiktssiden for å filtrere på dem.',
            'Mindre forbedringer i design og brukervennlighet på tvers av filtre, hendelsessiden og hendelsesloggen.',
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
            'Filterverdier er nå uavhengige av store og små bokstaver overalt, slik at små bokstaver ikke lenger gir tomme kort for geografi og enheter.',
            '"Er ikke"-filtre fungerer nå riktig på sider som rapporterer på sesjonsnivå.',
            'Når du klikker på en by eller region, filtrerer du nå på hele det geografiske hierarkiet, slik at byer med samme navn ikke lenger slås sammen.',
            'Rettet et problem der oppetidsmonitorer ikke kunne lagres med sjekkintervall over 1 time.',
            'Et ugyldig filter i en delt URL tømmer ikke lenger hele filtersettet ditt.',
          ],
        },
      ],
    },
    {
      id: 'v146-security',
      title: 'Sikkerhet',
      blocks: [
        {
          type: 'list',
          items: ['Generelle sikkerhetsoppdateringer som holder Betterlytics stabil og sikker.'],
        },
      ],
    },
  ],
};

const v145ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.5',
    releasedAt: '2026-07-19',
    title: 'Offentlige statussider',
    summary:
      'Del oppetiden din med omverdenen. Bygg en offentlig statusside med din egen merkevare oppå oppetidsmonitorene dine — med oppetidshistorikk, kommunikasjon om hendelser og støtte for ditt eget domene.',
  },
  sections: [
    {
      id: 'v145-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'text',
          body: 'Du kan nå opprette offentlige statussider. En statusside bygger direkte på oppetidsmonitorene dine og gir brukerne dine en alltid oppdatert oversikt over tjenestene dine: gjeldende status, oppetidshistorikk per monitor og en tidslinje over hendelser.',
        },
        {
          type: 'list',
          items: [
            'Design siden din med live forhåndsvisning: velg hvilke monitorer som skal vises og i hvilken rekkefølge, og gi dem offentlige visningsnavn.',
            'Tilpass siden med din egen logo, favicon, aksentfarge og tema.',
            'Publiser siden på en Betterlytics-URL du selv velger, eller på ditt eget domene.',
            'Hold brukerne dine orientert under nedetid med hendelsesoppdateringer, og få forslag til hendelser når monitorene dine oppdager et avbrudd.',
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
            'Trakttrinn fremhever nå filtre med tomme verdier, slik at ufullstendige trinn er enklere å oppdage og rette.',
            'Dokumentasjonen er oppdatert med ny struktur, en utvidet FAQ og nye guider for statussider og eget domene.',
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
          items: ['Rettet ødelagte lenker til dokumentasjonen på feilsiden og i FAQ-en.'],
        },
      ],
    },
  ],
};

const v144ChangelogEntryNb: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.4',
    releasedAt: '2026-06-14',
    title: 'Trakter med flere kriterier, enklere betaling og styrket personvern',
    summary:
      'Bygg mer presise trakter med flere kriterier per trinn, nå også på mobil. Administrer abonnementet og fakturaene dine uten å forlate appen, og få enda bedre personvern for de besøkende.',
  },
  sections: [
    {
      id: 'v144-new-features',
      title: 'Nye funksjoner',
      blocks: [
        {
          type: 'list',
          items: [
            'Trakttrinn støtter nå flere kriterier. Hvert trinn kan kombinere flere filtre, for eksempel en bestemt side og en referrer, slik at du kan definere langt mer presise konverteringsstier.',
            'Du kan nå opprette og redigere trakter på mobil, slik at det fungerer problemfritt på både telefoner og nettbrett.',
            'Administrer abonnementet ditt uten å forlate Betterlytics. Du kan nå oppgradere, nedgradere eller bytte abonnement direkte i appen, med en tydelig oversikt over eventuelle forholdsmessige beløp eller tilgodebeløp før du bekrefter. Betalingen skjer også trygt i appen, uten omdirigering til en ekstern side.',
            'Se og åpne tidligere fakturaer direkte fra kontoinnstillingene dine.',
          ],
        },
      ],
    },
    {
      id: 'v144-privacy-security',
      title: 'Personvern og sikkerhet',
      blocks: [
        {
          type: 'list',
          items: [
            'Vi har ytterligere styrket anonymiseringen av besøksdata, noe som understreker vårt engasjement for å sette personvern først: analyser kan aldri spores tilbake til enkeltpersoner.',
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
            'Tilgodehavende for ubrukt abonnementstid vises nå i faktureringsinnstillingene dine og trekkes automatisk fra fremtidige fakturaer.',
            'Betalingsproblemer er nå tydeligere, med et varsel når en betaling er forfalt, og mulighet for å oppdatere betalingsmåten din med ett klikk.',
            'Prissiden er fornyet med et forslag til antall hendelser basert på estimert trafikk og en tydeligere oversikt over hva hvert abonnement inneholder.',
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
            'Rettet et kortvarig visuelt flimmer som kunne oppstå når dialoger ble lukket på tvers av appen.',
          ],
        },
      ],
    },
  ],
};

export const latestChangelogModalNb = v170ChangelogModalNb;

export const changelogEntriesNb: readonly ChangelogEntryData[] = [
  v170ChangelogEntryNb,
  v161ChangelogEntryNb,
  v160ChangelogEntryNb,
  v154ChangelogEntryNb,
  v153ChangelogEntryNb,
  v152ChangelogEntryNb,
  v151ChangelogEntryNb,
  v150ChangelogEntryNb,
  v149ChangelogEntryNb,
  v148ChangelogEntryNb,
  v147ChangelogEntryNb,
  v146ChangelogEntryNb,
  v145ChangelogEntryNb,
  v144ChangelogEntryNb,
  {
    metadata: {
      version: 'v1.4.3',
      releasedAt: '2026-05-24',
      title: 'Oppdaterte kontoinnstillinger og styrket sikkerhet',
      summary:
        'En redesignet dialog for brukerinnstillinger, nye muligheter for å administrere aktive økter, styrkede kontroller rundt tofaktorautentisering, samt en håndfull rettelser og finpussinger.',
    },
    sections: [
      {
        id: 'v143-security',
        title: 'Sikkerhet',
        blocks: [
          {
            type: 'list',
            items: [
              'Du kan nå logge ut av alle andre aktive økter direkte fra kontoinnstillingene dine.',
              'Deaktivering av tofaktorautentisering krever nå en gyldig TOTP-kode, noe som gir ekstra beskyttelse mot uautoriserte endringer.',
              'Tofaktorautentisering tilbys ikke lenger for kontoer som logger inn via Google eller GitHub, siden leverandøren allerede håndterer det.',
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
              'Dialogen for brukerinnstillinger er redesignet med et mer moderne og ryddig oppsett.',
              'Favicons for dashboard-domener hentes nå mer pålitelig for flere nettsteder.',
              'Mindre UI-finpussinger på tvers av dashbordet.',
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
              'Rettet et problem der brukere uten et navn på kontoen sin ikke kunne oppdatere innstillingene sine.',
              'Rettet et problem der det viste temaet ikke lenger samsvarte med den lagrede innstillingen hvis man avbrøt et temaskifte.',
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
      title: 'Globale egenskaper i trakter, filter for utgående lenker og smartere referrergruppering',
      summary:
        'Filtrer trakttrinn etter Globale egenskaper, segmenter analyser etter utgående lenke, og få mer presis gruppering av referrers. Denne utgivelsen hever også den korteste tillatte perioden for dataoppbevaring og retter en feil som gjorde at session replays ikke kunne spilles av.',
    },
    sections: [
      {
        id: 'v142-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Trakter støtter nå Globale egenskaper. Du kan nå filtrere trakttrinn etter alle de globale egenskapene du knytter til hendelsene dine — akkurat som andre steder i dashbordet.',
              'Et nytt filter for utgående lenker gjør det enkelt å filtrere og segmentere analyser etter hvilke eksterne URL-er besøkende har klikket på.',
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
              'Gruppering av referrers er nå betydelig mer presis, slik at trafikkilder samles på en mer enhetlig måte i hele dashbordet.',
              'Den korteste tillatte perioden for dataoppbevaring er hevet fra 3 til 6 måneder (session replay er fortsatt 2 måneder).',
              'Mindre forbedringer i brukeropplevelse og tilgjengelighet på tvers av filtre, dashboard-kort og innloggingsskjemaet.',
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
              'Rettet et problem der session replays ikke klarte å hente segmentene sine, slik at opptak ikke kunne spilles av.',
              'Ironisk nok rettet en feil der det å sende inn en feilrapport utenfor et dashboard selv slo feil.',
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
      title: 'Raskere sider, aktiv tid og innsikt i hendelsesegenskaper',
      summary:
        'Denne utgivelsen gjør Sider-rapporten raskere, forbedrer nøyaktigheten for tid på side med måling av aktiv tid, legger til innsikt om Globale egenskaper i Hendelser-tabellen på Oversikt-siden og retter noen irriterende detaljer i dashbordet.',
    },
    sections: [
      {
        id: 'v141-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Hendelser-tabellen på Oversikt-siden har nå en Globale egenskaper-fane, slik at det blir enklere å se hvilke egenskaper og verdier som forekommer blant unike besøkende.',
            ],
          },
        ],
      },
      {
        id: 'v141-performance',
        title: 'Ytelse',
        blocks: [
          {
            type: 'list',
            items: [
              'Sider-rapporten er kraftig optimalisert og bør nå lastes betydelig raskere, spesielt for større datasett.',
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
              'Tid på side er nå basert på aktiv tid i stedet for vanlig klokketid, slik at varighetsmålinger bedre gjenspeiler hvor lenge besøkende faktisk engasjerte seg med en side.',
              'Det valgte tidsrommet bevares nå når du bytter mellom dashboard.',
              'Inngangssider- og Utgangssider-rapportene fokuserer nå på målingene som passer best for disse visningene. Scroll-dybde er fjernet fra begge fanene, og fluktfrekvens er også fjernet fra Utgangssider.',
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
              'Rettet et problem der tooltips på verdenskartet kunne bli værende etter at markøren forlot kartet.',
              'Forbedret tidssonedeteksjon, slik at sider lastes mer pålitelig for besøkende i berørte miljøer.',
              'Rettet et Firefox-problem som gjorde enkelte tabellkolonner vanskelige å markere og kopiere.',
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
      title: 'Globale egenskaper og ytelsesforbedringer',
      summary:
        'Segmenter analysen din etter hvilken som helst dimensjon du bryr deg om med den nye Globale egenskaper-funksjonen, og opplev betydelig raskere lastetider i dashbordet takket være omfattende ytelsesforbedringer.',
    },
    sections: [
      {
        id: 'v140-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Globale egenskaper lar deg feste felles kontekst til hver eneste hendelse som sendes fra nettstedet ditt, for eksempel innloggingsstatus, abonnementsnivå eller brukerrolle. Det gjør det enkelt å segmentere enhver rapport etter disse egenskapene, for eksempel ved å sammenligne innloggede brukere med anonyme besøkende.',
            ],
          },
        ],
      },
      {
        id: 'v140-performance',
        title: 'Ytelse',
        blocks: [
          {
            type: 'list',
            items: [
              'Dashbord lastes nå betydelig raskere, med de største forbedringene på nettsteder med høy trafikk og lengre tidsintervaller.',
              'Grafer og tabeller lastes nå etter hvert som du scroller til dem, slik at dataene øverst på siden vises raskere i stedet for å vente på at hele siden blir ferdig.',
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
              'Sesjonsrelaterte måltall er nå mer nøyaktige, særlig for langvarige sesjoner. Antall sesjoner, bounce rate og tid på side gjenspeiler nå i større grad hva de besøkende faktisk gjorde på nettstedet ditt.',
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
        'Betterlytics sporer nå feil på klientsiden. Se hver feil med stack traces og breadcrumbs, følg trender over tid, og spill eventuelt av sesjonen som utløste feilen.',
    },
    sections: [
      {
        id: 'v139-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Client-side error tracking er her. Feil og console.error-kall kan nå fanges opp og grupperes etter fingerprint, slik at du kan se hvilke feil som rammer flest brukere og hvor ofte de oppstår.',
              'Hver feil inkluderer en stack trace og et breadcrumb-spor som viser hva brukeren gjorde før feilen oppsto. Aktiver session replay on error for også å fange opp en fullstendig avspilling av sesjonen.',
              'Feilene er fullt tilgjengelige via MCP-serveren, slik at AI-assistentene dine kan hente feildata og hjelpe deg med å forstå og feilsøke hva som forårsaker hver feil.',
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
      title: 'By- og regiongeolokasjon, ytelsesforbedringer og feilrettinger',
      summary:
        'Besøkendes plassering vises nå på by- og regionnivå. Store dashbord laster raskere takket være ytelsesforbedringer. En feil som hindret uptime-overvåkingssiden fra å laste for enkelte tidssoner, er nå rettet.',
    },
    sections: [
      {
        id: 'v138-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Geolokasjon inkluderer nå by- og regionnivå, slik at du får et mer detaljert bilde av hvor besøkende kommer fra.',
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
              'Forbedret ytelse for store dashbord, noe som reduserer lastetider for nettsteder med mye trafikk.',
            ],
          },
        ],
      },
      {
        id: 'v138-bug-fixes',
        title: 'Feilrettinger',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet en feil på uptime-overvåkingssiden som hindret den fra å laste for enkelte tidssoner.',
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
      title: 'MCP-server, smartere referrergruppering og varsellogger',
      summary:
        'Spørr analysedata direkte fra AI-agenter med den nye MCP-serveren. Referrerkilder grupperes nå mer nøyaktig og kan utvides i oversikten. Integrasjoner viser nå en komplett leveringslogg for varsler, og tallformatering er forbedret i hele dashbordet.',
    },
    sections: [
      {
        id: 'v137-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Lagt til en MCP-server (Model Context Protocol) som lar deg koble analysedata til AI-assistenter og -agenter. Du kan nå be AI-en din hente trafikkstatistikk, utforske brukerreiser eller analysere trakter — og kombinere disse innsiktene med annen kontekst, som din egen kodebase.',
              'Integrasjoner inkluderer nå en leveringslogg for varsler, slik at du kan se nøyaktig hvilke varsler som ble sendt, når de ble levert, og om noen mislyktes.',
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
              'Referrerkilder i oversiktstabellen kan nå utvides, slik at du raskt kan se fordelingen bak hver trafikkilde.',
              'Referrergruppering er forbedret slik at trafikk fra ulike underdomener av samme nettsted slås korrekt sammen under én kilde.',
              'Tall i hele dashbordet er nå konsekvent formatert i henhold til din region.',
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
      title: 'Varslingsintegrasjoner for oppetidsvarsler og norsk lokalisering',
      summary:
        'Oppetidsvarsler kan nå leveres til Slack, Discord, Teams, Pushover eller et valgfritt webhook. Dashbordet er også nå tilgjengelig på norsk, og flere stabilitetsrettinger forbedrer påliteligheten på tvers av plattformen.',
    },
    sections: [
      {
        id: 'v136-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Oppetidsvarsler kan nå sendes til Slack, Discord, Microsoft Teams, Pushover eller et valgfritt webhook-endepunkt. Konfigurer varslingskanaler fra Integrasjoner-siden i dashbordinnstillingene.',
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
              'Dashbordet er nå tilgjengelig på norsk.',
              'Løste et problem på serversiden som under visse betingelser kunne forårsake ustabilitet, noe som forbedrer den overordnede plattformstabiliteten.',
            ],
          },
        ],
      },
      {
        id: 'v136-security',
        title: 'Sikkerhet',
        blocks: [
          {
            type: 'list',
            items: [
              'Oppgraderte kjerneavhengigheter for å adressere en nylig offentliggjort sikkerhetssårbarhet, slik at dataene og kontoene dine forblir sikre.',
            ],
          },
        ],
      },
      {
        id: 'v136-fixes',
        title: 'Feilrettinger',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet et problem der sektordiagrammer kunne ødelegge dashbordoppsettet på visse visninger.',
              'Rettet et tilgjengelighetsproblem ved innlogging som påvirket tastaturnavigering og hjelpeteknologier.',
              'Rettet en feil der tidssonen kunne falle tilbake til en feil standardverdi.',
              'Rettet et problem der tilbakestillingsdagen for brukskvoten kunne vises som et negativt tall.',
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
      title: 'Nøkkelordovervåking og visuelle forbedringer',
      summary:
        'Oppetidsovervåkning kan nå varsle når forventede nøkkelord mangler på sidene dine, og dashbordene føles smidigere med animerte målere, tall og andre visuelle detaljer.',
    },
    sections: [
      {
        id: 'v135-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Oppetidsovervåkning kan nå sjekke etter et forventet nøkkelord i sideresponsen, og varsle deg hvis kritisk innhold mangler — selv når siden fortsatt returnerer status 200.',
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
              'Core Web Vitals-score vises nå i en animert måler, som gjør det enklere å lese ytelse med et raskt blikk.',
              'Diagramverktøytips forklarer nå når en uke- eller månedsbøtte bare delvis dekkes av valgt tidsrom.',
              'Tall, lasteindikatorer og andre små visuelle detaljer er forbedret for en jevnere og mer gjennomført opplevelse i hele dashbordet.',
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
      title: 'E-postrapporter og ukentlige og månedlige innsikter',
      summary:
        'Motta planlagte e-postrapporter for dashbordene dine og utforsk trender med uke- og månedsgranularitet for lengre tidsrom.',
    },
    sections: [
      {
        id: 'v134-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Planlegg e-postrapporter med analysesammendrag for dashbordene dine direkte fra innstillinger.',
              'Lengre tidsrom støtter nå ukentlig og månedlig granularitet, noe som gjør det enklere å oppdage langsiktige trender.',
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
              'Hendelser for spordybdesporing er nå inkludert uten ekstra kostnad og teller ikke mot din månedlige brukskvote.',
              'Filtervelgeren viser nå hvor mange filtre som er aktivt brukt.',
              'Tabellceller viser nå sammenligningsdata tydeligere når én periode ikke har data.',
            ],
          },
        ],
      },
      {
        id: 'v134-fixes',
        title: 'Feilrettinger',
        blocks: [
          {
            type: 'list',
            items: [
              'Løste et problem der sporingsskriptet kunne sende ugyldige data.',
              'Rettet et problem i datoberegning som kunne vise feil tidsrom.',
              'E-postverifisering trigges nå korrekt for OAuth-registreringer.',
              'Sammenligningsindikatorer viser nå riktige verdier når data er null eller uendret.',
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
      title: 'Spordybde og forbedret onboarding',
      summary:
        'Spor spordybde for å forstå engasjement og frafall, og kom raskere i gang med nye onboarding-guider for rammeverk.',
    },
    sections: [
      {
        id: 'v133-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Se hvor langt brukere skroller ned på sidene dine for bedre å forstå innholdsengasjement og skrolleadferd.',
              'Utvidede onboarding-guider med tydeligere, trinnvise installasjonsinstruksjoner for mange flere rammeverk.',
            ],
          },
        ],
      },
      {
        id: 'v133-improvements-and-ux',
        title: 'Forbedringer og UX',
        blocks: [
          {
            type: 'list',
            items: [
              'Sammenleggbar sidepanel: Kategorier i sidepanelet kan nå foldes sammen, slik at du får mer kontroll over navigasjonsområdet ditt.',
              'Forbedrede Core Web Vitals-indikatorer gjør det enklere å se når måltall går over til terskler for «Fair» eller «Poor».',
              'Tilbakestilling av brukskvote: Lagt til en tydelig etikett i brukssammendraget som viser når den månedlige kvoten nullstilles.',
              'UI-polering: Lagt til subtile animasjoner i hele appen for en jevnere og mer responsiv opplevelse.',
            ],
          },
        ],
      },
      {
        id: 'v133-fixes',
        title: 'Feilrettinger',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet et problem der Realtime ikke oppdaterte riktig, noe som førte til at utdaterte data ble vist.',
              'Rettet et problem der Session Replay noen ganger ikke klarte å lagre innspilte økter.',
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
      title: 'Feilrettinger og UI-polering',
      summary: 'En mindre utgivelse denne gangen! Vi har fikset noen feil og pusset opp grensesnittet.',
    },
    sections: [
      {
        id: 'v132-fixes',
        title: 'Feilrettinger',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet et problem der dashbordinnstillinger så redigerbare ut for teammedlemmer uten administratorrettigheter.',
              'Rettet et problem der søk i filtre sluttet å fungere etter at flere verdier ble valgt.',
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
            items: ['Ulike mindre UI-forbedringer for en mer gjennomført opplevelse.'],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.1',
      releasedAt: '2026-01-11',
      title: 'Teamsamarbeid og styrket sikkerhet',
      summary:
        'Inviter teammedlemmer til å samarbeide om dashbordene dine med rollebasert tilgang. Denne utgivelsen styrker også kontosikkerheten, forbedrer personvernisolasjon og legger til støtte for å endre dashborddomene.',
    },
    sections: [
      {
        id: 'v131-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Inviter teammedlemmer til dashbordet ditt som visningsbruker, redaktør eller administrator, med rollebaserte rettigheter for trygt samarbeid.',
              'Filtre støtter nå OR-logikk, slik at du kan matche flere verdier innenfor ett enkelt filter (for eksempel flere sider eller land).',
              'Du kan nå endre dashborddomenet ditt i innstillinger. Site ID og sporingsskript forblir uendret, så ingen kodeoppdateringer er nødvendige.',
            ],
          },
        ],
      },
      {
        id: 'v131-security',
        title: 'Sikkerhet',
        blocks: [
          {
            type: 'list',
            items: [
              'Endring av passord ugyldiggjør nå alle andre aktive økter.',
              'Tilbakestilling av passord logger nå ut alle eksisterende økter for ekstra beskyttelse.',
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
              'Forbedret personvern for å isolere besøksdata bedre mellom nettsteder.',
              'Rettet avstand i layouten i oppetidsovervåkningslisten på større skjermer.',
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
      title: 'Oppetids- og SSL-overvåking, tydeligere brukerreiser',
      summary:
        'Betterlytics hjelper deg nå med å overvåke nettstedets oppetid og SSL-status med varsler ved nedetid og utløp. Denne utgivelsen gjør også brukerreiser enklere å utforske og forbedrer nøyaktigheten på tvers av analysevisninger.',
    },
    sections: [
      {
        id: 'v130-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Overvåking av nettstedets oppetid er nå tilgjengelig. Spor oppetid, latenstid og hendelser for nettstedene dine, og få varsler når noe går galt.',
              'Overvåking av SSL-sertifikater er inkludert med oppetidsovervåking, slik at du varsles før sertifikater utløper eller blir ugyldige.',
              'Stier i brukerreiser kan nå låses i Sankey-diagrammet, noe som gjør det enklere å spore og følge spesifikke brukerflyter i komplekse reiser.',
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
              'Sankey-diagrammer for brukerreiser er ytterligere visuelt forbedret for å redusere støy og gjøre stier enklere å følge.',
              'Oppretting av trakter foreslår nå et mer komplett sett med filterverdier, som hjelper deg med å bygge nøyaktige trakter raskere.',
              'Rapportering for nettleser og enhet er forbedret med mer gjenkjennelige ikoner.',
              'Prissiden inneholder nå en tydeligere sammenligningstabell for planer, slik at forskjeller i funksjoner blir lettere å forstå.',
            ],
          },
        ],
      },
      {
        id: 'v130-fixes',
        title: 'Feilrettinger',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet et problem der enkelte kampanjemåltall var feilmerket.',
              'Forbedret skrolleatferd og ytelse i hendelsestabellen.',
            ],
          },
        ],
      },
      {
        id: 'v130-maintenance',
        title: 'Vedlikehold',
        blocks: [
          {
            type: 'list',
            items: [
              'Generelle sikkerhets- og avhengighetsoppdateringer for å holde Betterlytics stabilt og sikkert.',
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
      title: 'Lagrede filtre, vertsnavnfiltrering og forbedringer i brukerreiser',
      summary:
        'Lagre favorittfilterkombinasjonene dine for rask tilgang, filtrer analyse etter vertsnavn for oppsett med flere underdomener, og få siste finpuss i brukerreiser for smidigere store diagrammer.',
    },
    sections: [
      {
        id: 'v129-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Du kan nå lagre filterkombinasjoner og raskt bruke dem senere. Perfekt for ofte brukte visninger eller komplekse filteroppsett du vil bruke igjen.',
              'Vertsnavnfiltrering er her! Hvis du har flere underdomener som peker til samme dashbord, kan du nå filtrere analysen etter vertsnavn for å se data for spesifikke underdomener.',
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
              'Brukerreiser har fått noen siste forbedringer. Store diagrammer flyter nå smidigere og er enklere å følge med et raskt blikk.',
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
      title: 'Redesignet brukerreise, kloning av trakter og forbedret plattformstabilitet',
      summary:
        'Brukerreise får en komplett visuell oppfriskning, trakter kan nå klones, og forbedringer i stabilitet og nøyaktighet gir en bedre brukeropplevelse.',
    },
    sections: [
      {
        id: 'v128-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Visualiseringen av brukerreiser er redesignet med et friskt, moderne grensesnitt som gjør det enklere å forstå hvordan besøkende navigerer på nettstedet ditt.',
              'Du kan nå klone eksisterende trakter for raskt å lage varianter eller teste ulike konfigurasjoner uten å starte fra bunnen av.',
            ],
          },
        ],
      },
      {
        id: 'v128-security',
        title: 'Sikkerhet',
        blocks: [
          {
            type: 'list',
            items: [
              'Oppdaterte Next.js og React for å tette nylig offentliggjorte sikkerhetssårbarheter, slik at dataene og kontoene dine forblir sikre.',
            ],
          },
        ],
      },
      {
        id: 'v128-improvements-and-fixes',
        title: 'Forbedringer og feilrettinger',
        blocks: [
          {
            type: 'list',
            items: [
              'Nøyaktigheten i data for brukerreiser er forbedret for mer pålitelige innsikter i besøksstier.',
              'Farger i geografikart og ukentlig varmekart er oppdatert for bedre å fremheve forskjeller i antall besøkende, slik at mønstre blir lettere å oppdage.',
              'Rettet et problem der passordendringer ikke fungerte for kontoer som logget inn med e-post og passord i stedet for sosiale innloggingsleverandører.',
              'Endringer i innstillinger krever nå at du klikker "Lagre" før de trer i kraft, for å unngå utilsiktede endringer.',
              'Rettet en feil der verktøytips for sammenligningsintervall viste feil datoer.',
              'Løste et problem der diagramannotasjoner kunne hindre diagrammer i å rendres riktig.',
              'Introduserte et nytt /event-endepunkt for sporing med tydeligere semantikk og bedre tilpasning til vår personvernfokuserte arkitektur. Eksisterende /track-integrasjoner fortsetter å fungere uten endringer.',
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
      title: 'Diagramannotasjoner, kampanje-først-visning og styrket sikkerhet',
      summary:
        'Kampanjesiden fokuserer nå på navngitte UTM-kampanjer, hoveddiagrammer støtter annotasjoner, autentisering er styrket, og flere stabilitetsrettinger forbedrer nøyaktighet og sikkerhet.',
    },
    sections: [
      {
        id: 'v127-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Kampanjesiden er bygget helt om for å fokusere på navngitte UTM-kampanjer, og gir tydeligere og mer meningsfulle innsikter enn den tidligere aggregerte visningen.',
              'Du kan nå legge til annotasjoner i hoveddiagrammer for å fremheve viktige hendelser, lanseringer eller trafikkendringer.',
              'Sletting av dashbord inkluderer nå en kort sikkerhetsnedtelling for å hindre utilsiktet fjerning.',
            ],
          },
        ],
      },
      {
        id: 'v127-security-auth',
        title: 'Sikkerhet og autentisering',
        blocks: [
          {
            type: 'list',
            items: [
              'Autentisering er styrket, med bedre øktintegritet og beskyttelse.',
              'Tettet den nylige sårbarheten i React Server Components (CVE-2025-66478) ved å oppdatere til nyeste sikre Next.js-utgivelse.',
            ],
          },
        ],
      },
      {
        id: 'v127-improvements-and-fixes',
        title: 'Forbedringer og feilrettinger',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet en race condition som kunne opprette dupliserte abonnementer når nye kontoer ble opprettet.',
              'Korrigerte beregninger av sider per økt i Sider-visningen, slik at måltall nå gjenspeiler faktisk bruk mer nøyaktig.',
              'Kontoverifisering gir nå tydeligere tilbakemelding under verifiseringsprosessen.',
              'Oppsettet i popup-vinduet for endringslogg er nå optimalisert for små skjermer, som forbedrer lesbarheten på mobile enheter.',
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
      title: 'Redesignede trakter og smartere kart',
      summary:
        'Trakter er fullstendig redesignet med forbedrede visualiseringer. Interaksjoner i verdenskartet inkluderer nå sammenligningsfunksjoner og bedre verktøytips. Denne utgivelsen inkluderer også feilrettinger og oppdaterte oversettelser.',
    },
    sections: [
      {
        id: 'v126-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Traktsiden har fått en helt ny visuell layout som er enklere å bruke og forstå.',
              'Verdenskartet støtter nå periode-over-periode-sammenligninger.',
              'Verktøytips i verdenskartet viser nå tydeligere innsikt med forbedret ytelse.',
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
            items: [
              'La til manglende oversettelser slik at brukere over hele verden får en smidigere opplevelse.',
            ],
          },
        ],
      },
      {
        id: 'v126-bug-fixes',
        title: 'Feilrettinger',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet dupliserte varsler ved overskridelse av plangrenser.',
              'Rettet lasteproblemer ved valg av fremtidige datointervaller.',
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
      title: 'Mer presise data, mer kontroll',
      summary:
        'Forbedret dataintegritet, strengere kontroll av innkommende trafikk og en rekke stabilitetsrettinger.',
    },
    sections: [
      {
        id: 'v125-new-features',
        title: 'Nye funksjoner',
        blocks: [
          {
            type: 'list',
            items: [
              'Sammenlign data over valgte perioder direkte i visualiseringen av verdenskartet.',
              'Blokker hendelser fra spesifikke IP-adresser for å unngå skjev eller uønsket trafikk (f.eks. dine egne besøk).',
              'Avvis automatisk hendelser fra domener som ikke samsvarer med dashborddomenet ditt.',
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
              'Etiketter for Core Web Vitals er finjustert for tydeligere forståelse.',
              'Antarktis skjules fra verdenskartet med mindre det finnes besøksdata.',
              'La til en "Rapporter en feil"-knapp i appen for rask innsending av tilbakemeldinger.',
              'La til favikoner for dashborddomener.',
            ],
          },
        ],
      },
      {
        id: 'v125-bug-fixes',
        title: 'Feilrettinger',
        blocks: [
          {
            type: 'list',
            items: [
              'Rettet et problem som gjorde at siden for Core Web Vitals ikke lastet.',
              'Løste problemer med sommertid som påvirket vist analyse.',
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
      title: 'Live demo-arbeidsområde og oppfrisket landingsside',
      summary:
        'Denne oppdateringen introduserer et nytt live demo-arbeidsområde, en redesignet landingsside og forbedret intern ytelsesovervåking for å holde dashbord raske og pålitelige.',
    },
    sections: [
      {
        id: 'v124-live-demo-workspace',
        title: 'Live demo-arbeidsområde',
        blocks: [
          {
            type: 'text',
            body: 'Du kan nå utforske Betterlytics med et fullt interaktivt demo-arbeidsområde.',
          },
          {
            type: 'list',
            items: [
              'Utforsk dashbord, trakter og tabeller med forhåndsutfylte eksempeldata',
              'Test filtre, oppdelinger og sammenligninger uten å berøre produksjonsdata',
              'Del demoen med teammedlemmer for å forhåndsvise plattformens muligheter',
            ],
          },
        ],
      },
      {
        id: 'v124-redesigned-landing-page',
        title: 'Redesignet landingsside',
        blocks: [
          {
            type: 'text',
            body: 'Det offentlige nettstedet er oppdatert med tydeligere budskap, nye visuelle elementer og forbedret navigasjon for å hjelpe besøkende å forstå hva Betterlytics tilbyr.',
          },
          {
            type: 'list',
            items: [
              'Oppdatert tekst som fremhever kjernefunksjoner som analyse, trakter og session replay',
              'Nye skjermbilder som gjenspeiler dagens produkt i mobilvisning',
            ],
          },
        ],
      },
      {
        id: 'v124-performance-monitoring',
        title: 'Forbedret ytelsesovervåking',
        blocks: [
          {
            type: 'text',
            body: 'Vi har styrket plattformens interne ytelsestelemetri for å oppdage treghet tidligere og holde dashbord responsive.',
          },
          {
            type: 'list',
            items: [
              'Raskere identifisering av problemer som påvirker spørringstid eller lastehastighet',
              'Bedre innsikt i miljøatferd for en mer stabil opplevelse',
              'Et sterkere fundament for kontinuerlige ytelsesforbedringer',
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
      title: 'Smartere søk, tydeligere filtre og stabilitetsforbedringer',
      summary:
        'Denne oppdateringen introduserer forbedret søk og filtrering, mer informative visualiseringer, bedre kontroller for session replay og flere forbedringer i stabilitet og brukeropplevelse.',
    },
    sections: [
      {
        id: 'v123-search-filters',
        title: 'Forbedret søk og filtre',
        blocks: [
          {
            type: 'text',
            body: 'Søk og filtrering skalerer nå bedre med store datasett, noe som gjør det enklere å finne informasjonen du trenger.',
          },
          {
            type: 'list',
            items: [
              'Rikere søkealternativer for raskt å finne nøkkelhendelser, sider og egenskaper',
              'Mer responsive oversiktstabeller med fornuftige grenser for store arbeidsområder',
              'Filterinnstillinger gjenspeiles nå i URL-en, som gjør filtrerte visninger enkle å bokmerke og dele',
              'Rettelser i filtervalg og hierarkiske tabeller for mer pålitelige oppdelinger',
            ],
          },
        ],
      },
      {
        id: 'v123-visual-context',
        title: 'Mer kontekst i visualiseringer',
        blocks: [
          {
            type: 'text',
            body: 'Flere visuelle komponenter viser nå ekstra detaljer for å hjelpe deg med å tolke trender raskere og med færre klikk.',
          },
          {
            type: 'list',
            items: [
              'Utvidbare enhetsdetaljer som viser spesifikke nettlesere og plattformer',
              'Ukentlige varmekart med verktøytips ved hover for eksakte tellinger og tidspunkter',
              '"Ingen endring"-sammendrag som tydelig fremhever stabile sammenligningsperioder',
            ],
          },
        ],
      },
      {
        id: 'v123-session-replay',
        title: 'Forbedringer i Session Replay',
        blocks: [
          {
            type: 'text',
            body: 'Session replay er nå mer pålitelig og nøyaktig, slik at du trygt kan gjennomgå brukerinteraksjoner uten å gå glipp av nøkkelhendelser eller møte inkonsistenser.',
          },
          {
            type: 'list',
            items: [
              'Mer pålitelige og nøyaktige opptak av brukerinteraksjoner',
              'Forbedret avspilling av økter slik at nøkkelhandlinger fanges korrekt',
            ],
          },
        ],
      },
      {
        id: 'v123-timezone-alignment',
        title: 'Tilpasning av dashbordtidssone',
        blocks: [
          {
            type: 'text',
            body: 'Dashbord gjenspeiler nå hver brukers lokale tid for mer intuitiv rapportering.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.2',
      releasedAt: '2025-10-20',
      title: 'Personvernfokusert Session Replay og raskere dashbord',
      summary:
        'Denne utgivelsen introduserer anonymisert session replay, ytelsesforbedringer på tvers av dashbord og oppdaterte oversettelser for en smidigere global opplevelse.',
    },
    sections: [
      {
        id: 'v122-session-replay',
        title: 'Personvernfokusert Session Replay',
        blocks: [
          {
            type: 'text',
            body: 'Session replay er nå tilgjengelig, slik at du kan se anonymiserte opptak av hvordan besøkende samhandler med nettstedet ditt. Sensitiv informasjon, som tekst, skjemainndata og bilder, maskeres automatisk for å beskytte brukernes personvern.',
          },
          {
            type: 'list',
            items: [
              'Forstå hvor brukere nøler, skroller eller faller fra',
              'Identifiser frustrasjonssignaler som rage clicks',
              'Del avspillinger med teamet ditt uten å eksponere personopplysninger',
            ],
          },
        ],
      },
      {
        id: 'v122-faster-dashboards',
        title: 'Raskere og smidigere dashbord',
        blocks: [
          {
            type: 'text',
            body: 'Vi har redusert unødvendige re-renders i kjernevisninger, slik at dashbord føles raskere, spesielt i større arbeidsområder. Navigering mellom rapporter og bruk av filtre skal nå oppleves mer responsivt.',
          },
        ],
      },
      {
        id: 'v122-translation-improvements',
        title: 'Forbedrede oversettelser',
        blocks: [
          {
            type: 'text',
            body: 'Manglende oversettelser og inkonsekvente formuleringer er oppdatert, noe som gir en mer gjennomført opplevelse for internasjonale team.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.1',
      releasedAt: '2025-09-22',
      title: 'Smartere tidsrom og mer nøyaktige oversiktsmåltall',
      summary:
        'Denne utgivelsen legger til rikere tids- og sammenligningsintervaller, retter inkonsistenser i oversiktsmåltall og forbedrer tilgjengelighet og brukervennlighet på mobil.',
    },
    sections: [
      {
        id: 'v121-time-comparison',
        title: 'Smartere tids- og sammenligningsintervaller',
        blocks: [
          {
            type: 'text',
            body: 'Kontroller for tidsrom tilbyr nå flere forhåndsvalg og tydeligere sammenligningsvalg, som hjelper deg å svare raskere på vanlige rapporteringsspørsmål.',
          },
          {
            type: 'list',
            items: [
              'Bytt raskt til intervaller som siste 24 timer, siste 7 dager, siste 14 dager eller forrige kvartal',
              'Sammenlign ytelse med forrige periode eller i fjor, med mulighet for å justere ukedager for renere sammenligninger',
              'Velgerne for tid og sammenligning er nå separate for bedre tydelighet og kontroll',
            ],
          },
        ],
      },
      {
        id: 'v121-overview-metrics',
        title: 'Mer nøyaktige oversiktsmåltall',
        blocks: [
          {
            type: 'text',
            body: 'Flere nøyaktighetsforbedringer sikrer mer pålitelig rapportering på oversiktssiden.',
          },
          {
            type: 'list',
            items: [
              'Verdier i sammendragskort holder seg nå fullt synkronisert med underliggende diagrammer og tabeller',
              'Telling av sidevisninger er forbedret slik at inaktive bakgrunnsfaner ikke lenger blåser opp totaler',
            ],
          },
        ],
      },
      {
        id: 'v121-accessibility',
        title: 'Forbedret tilgjengelighet og mobil brukervennlighet',
        blocks: [
          {
            type: 'text',
            body: 'Vi har fortsatt å forbedre den generelle brukervennligheten i Betterlytics, særlig for innlogging og for team som jobber på mindre skjermer.',
          },
          {
            type: 'list',
            items: [
              'Innloggingsskjemaer fungerer nå smidigere med tastaturnavigering og hjelpeteknologier',
              'Mobiloppsett er forbedret for enklere samhandling med dashbord og kontroller på mindre skjermer',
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
      title: 'Ukentlig varmekart, full redesign av nettstedet og Core Web Vitals',
      summary:
        'Denne oppdateringen introduserer en full redesign av Betterlytics-nettstedet, et ukentlig engasjementsvarmekart, oppdaterte oversiktsmåltall, guidet onboarding for nye arbeidsområder og sporing av Core Web Vitals fra reelle brukere.',
    },
    sections: [
      {
        id: 'v120-redesign',
        title: 'Full redesign av nettsted og dashbord',
        blocks: [
          {
            type: 'text',
            body: 'Hele nettstedet og alle dashbord er oppdatert med et fornyet visuelt tema, samkjørte farger, konsistent typografi og forbedret layout. Navigasjon, tabeller, diagrammer, dialoger og verktøytips er finjustert for en renere og mer intuitiv opplevelse på både desktop og mobil.',
          },
        ],
      },
      {
        id: 'v120-weekly-heatmap',
        title: 'Ukentlig engasjementsvarmekart',
        blocks: [
          {
            type: 'text',
            body: 'Oversiktssiden inkluderer nå et ukentlig varmekart som viser trafikkmønstre per dag og time. Oppdag raskt toppperioder, rolige timer og uvanlige aktivitetsøkninger med et blikk.',
          },
        ],
      },
      {
        id: 'v120-overview-context',
        title: 'Mer kontekst i oversiktsdiagrammer',
        blocks: [
          {
            type: 'text',
            body: 'To nye måltallskort er lagt til i oversiktsdiagrammet: totalt antall økter og gjennomsnittlig besøksvarighet. Dette gjør det enklere å koble overordnede trafikktrender med hvor lenge folk faktisk blir på nettstedet ditt.',
          },
        ],
      },
      {
        id: 'v120-sparkline-trends',
        title: 'Mer detaljerte sparkline-trender',
        blocks: [
          {
            type: 'text',
            body: 'Sparklines i sammendragskort støtter nå mer finmaskede tidsbøtter, som gir deg en tydeligere visning av hvordan måltall beveger seg innenfor et valgt område. Korte topper og daler er enklere å oppdage uten å åpne en full rapport.',
          },
        ],
      },
      {
        id: 'v120-guided-onboarding',
        title: 'Guidet onboarding for nye brukere',
        blocks: [
          {
            type: 'text',
            body: 'Nye kontoer får nå en trinnvis onboardingflyt som dekker innlegging av sporingsskript og utforsking av kjerne-dashbord, noe som gjør oppsettet raskere og mer tilgjengelig.',
          },
        ],
      },
      {
        id: 'v120-core-web-vitals',
        title: 'Core Web Vitals fra reelle brukere',
        blocks: [
          {
            type: 'text',
            body: 'Betterlytics samler nå inn Core Web Vitals direkte fra reelle besøksøkter, som gir deg et presist bilde av ytelsen i praksis. Bruk disse måltallene for å identifisere og rette regresjoner før de påvirker konverteringer.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.1.1',
      releasedAt: '2025-08-24',
      title: 'Sporing av utgående lenker, raskere tidsrom og italiensk lokalisering',
      summary:
        'Du kan nå spore klikk på utgående lenker, bruke nye raske tidsromsalternativer for raskere analyse, og bruke Betterlytics på italiensk.',
    },
    sections: [
      {
        id: 'v111-outbound-links',
        title: 'Sporing av utgående lenker',
        blocks: [
          {
            type: 'text',
            body: 'Sporing av utgående lenker er nå tilgjengelig og viser hvilke eksterne destinasjoner som får mest engasjement. Dette hjelper deg med å måle effekten av CTA-er som leder til partnere, dokumentasjon eller andre eksterne nettsteder.',
          },
        ],
      },
      {
        id: 'v111-time-range-shortcuts',
        title: 'Raskere tidsromssnarveier',
        blocks: [
          {
            type: 'text',
            body: 'Tidsromsvelgeren inkluderer nå flere hurtigalternativer og granulære intervaller, som gjør det enklere å hoppe til vanlige rapporteringsvinduer eller zoome inn på trender uten manuell datovelging.',
          },
        ],
      },
      {
        id: 'v111-italian-localization',
        title: 'Italiensk lokalisering',
        blocks: [
          {
            type: 'text',
            body: 'Dashbordet er nå tilgjengelig på italiensk og gir en mer naturlig opplevelse for italiensktalende team på tvers av navigasjon, rapporter og innstillinger.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.1.0',
      releasedAt: '2025-08-15',
      title: 'Lokaliserte dashbord, smartere kart og rikere sammenligninger',
      summary:
        'Dashbord er nå tilgjengelige på flere språk, verdenskartet er mer intuitivt å utforske, og sammenligningsverdier vises i flere diagrammer og fremdriftsindikatorer.',
    },
    sections: [
      {
        id: 'v110-dashboard-localization',
        title: 'Dashbordlokalisering',
        blocks: [
          {
            type: 'text',
            body: 'Alle hovedsidene i dashbordet er nå lokalisert, slik at team kan bruke navigasjon, etiketter og måltall på sitt foretrukne språk.',
          },
        ],
      },
      {
        id: 'v110-world-map',
        title: 'Forbedrede interaksjoner i verdenskartet',
        blocks: [
          {
            type: 'text',
            body: 'Verdenskartet er forbedret for å gjøre regioner enklere å holde over, velge og sammenligne. Mindre og tettpakkede områder reagerer nå smidigere, og regionale grupperinger er tydeligere med et raskt blikk.',
          },
        ],
      },
      {
        id: 'v110-comparison-values',
        title: 'Utvidede sammenligningsverdier',
        blocks: [
          {
            type: 'text',
            body: 'Flere diagrammer og fremdriftslinjer inkluderer nå verktøytips ved hover med sammenligningsverdier, som gjør det enklere å se hvordan nåværende ytelse står seg mot grunnlinjen uten å bytte visning.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.2',
      releasedAt: '2025-08-13',
      title: 'Renere verdenskartdata og mer nøyaktig hendelsessporing',
      summary:
        'Denne oppdateringen forbedrer tydeligheten i verdenskartvisualiseringen og introduserer smartere URL-normalisering for mer nøyaktig hendelsesrapportering.',
    },
    sections: [
      {
        id: 'v102-world-map',
        title: 'Forbedringer i verdenskartet',
        blocks: [
          {
            type: 'text',
            body: 'Verdenskartet er oppdatert med tydeligere grafikk og landsflagg, noe som gjør det enklere å skanne og forstå hvor trafikken din kommer fra. Kontrast og ikonografi er forbedret for bedre lesbarhet.',
          },
        ],
      },
      {
        id: 'v102-cleaner-urls',
        title: 'Renere hendelses-URL-er',
        blocks: [
          {
            type: 'text',
            body: 'Hendelses-URL-er normaliseres nå automatisk ved å fjerne variasjoner som avsluttende skråstreker eller "www", slik at lignende trafikk grupperes riktig for mer konsistent rapportering.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.1',
      releasedAt: '2025-08-11',
      title: 'Sosial innlogging, trakter og Gravatar-avatarer',
      summary:
        'Denne oppdateringen introduserer innlogging med Google og GitHub, nye traktanalyser for å spore frafall og valgfrie Gravatar-baserte avatarer for arbeidsområder.',
    },
    sections: [
      {
        id: 'v101-social-login',
        title: 'Google- og GitHub-innlogging',
        blocks: [
          {
            type: 'text',
            body: 'Brukere kan nå logge inn med Google eller GitHub for enklere onboarding og en raskere registreringsprosess.',
          },
        ],
      },
      {
        id: 'v101-funnels',
        title: 'Trakter for frafallsanalyse',
        blocks: [
          {
            type: 'text',
            body: 'Trakter er nå tilgjengelige, slik at du kan visualisere hvordan brukere beveger seg gjennom flertrinnsreiser og hvor de faller fra. Bruk dette til å optimalisere registreringsflyter, onboarding og andre nøkkelkonverteringer.',
          },
        ],
      },
      {
        id: 'v101-gravatar',
        title: 'Gravatar-avatarer',
        blocks: [
          {
            type: 'text',
            body: 'Brukere kan nå aktivere Gravatar-baserte profilbilder, som gir enkle og gjenkjennelige avatarer uten behov for opplasting.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.0',
      releasedAt: '2025-08-01',
      title: 'Lansering av Betterlytics 1.0 + tofaktorautentisering',
      summary:
        'Den første stabile utgivelsen av Betterlytics introduserer en pålitelig analyseopplevelse sammen med valgfri tofaktorautentisering (TOTP) for styrket kontosikkerhet.',
    },
    sections: [
      {
        id: 'v100-launch',
        title: 'Betterlytics 1.0',
        blocks: [
          {
            type: 'text',
            body: 'Versjon 1.0 markerer den første stabile utgivelsen av Betterlytics, og samler kjerneopplevelsen i dashbordet til et produksjonsklart produkt for team som bryr seg om personvernvennlig analyse.',
          },
        ],
      },
      {
        id: 'v100-totp',
        title: 'Tofaktorautentisering (TOTP)',
        blocks: [
          {
            type: 'text',
            body: 'Brukere kan nå aktivere tidsbaserte engangspassord (TOTP) for kontoene sine, som legger til et ekstra sikkerhetslag i tillegg til passord. En hvilken som helst standard autentiseringsapp kan brukes.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v0.1.0',
      releasedAt: '2025-04-25',
      title: 'Tidlige grunnpilarer i Betterlytics',
      summary:
        'Vi begynte å bygge Betterlytics med fokus på personvernvennlig analyse, et intuitivt dashbord og en rask og pålitelig hendelsespipeline.',
    },
    sections: [
      {
        id: 'v010-project-kickoff',
        title: 'Prosjektoppstart',
        blocks: [
          {
            type: 'text',
            body: 'Utviklingen startet med en liten intern prototype som kombinerte en hendelsespipeline, et første dashbord og tidlige eksperimenter med diagrammer. Fra dag én var målet å gjøre produkt- og markedsanalyse pålitelig, handlingsrettet og personvernkompatibel (GDPR-klar).',
          },
        ],
      },
      {
        id: 'v010-performance-architecture',
        title: 'Ytelsesfokusert arkitektur',
        blocks: [
          {
            type: 'text',
            body: 'I motsetning til mange åpen kildekode-plattformer for analyse bygget i JavaScript eller lignende språk, prioriterte vi hastighet og skalerbarhet. Tidlige valg inkluderte bruk av Rust for effektiv beregning og ClickHouse for høyytelses datalagring, slik at plattformen kunne håndtere store datasett uten å bli treg.',
          },
        ],
      },
      {
        id: 'v010-foundations',
        title: 'Grunnmur, ikke funksjoner',
        blocks: [
          {
            type: 'text',
            body: 'I denne pre-1.0-perioden var fokuset å bygge den underliggende arkitekturen fremfor offentlige funksjoner: utforming av lagring, utvikling av datamodellen og forbedring av spørringsytelse før bredere tilgang ble åpnet.',
          },
        ],
      },
    ],
  },
] as const;
