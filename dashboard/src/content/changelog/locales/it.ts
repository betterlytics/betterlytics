import type { ChangelogEntryData } from '@/entities/system/changelog.entities';

const v170ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.7.0',
    releasedAt: '2027-01-01',
    title: 'API delle statistiche e query MCP aggiornate',
    summary:
      "Ora puoi leggere le tue statistiche dai tuoi script con l'API delle statistiche. Gli strumenti di query MCP usano lo stesso motore, quindi alcuni numeri MCP cambiano e alcune query ora restituiscono un errore.",
  },
  sections: [
    {
      id: 'v170-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            "Con l'API delle statistiche i tuoi script e strumenti possono leggere le statistiche di una dashboard. È inclusa nei piani Plus, Business ed Enterprise.",
            'Crea e revoca le chiavi API dalla nuova scheda API nelle impostazioni della dashboard.',
            'Le query MCP ora possono raggruppare i dati per minuto, settimana, mese e anno, e gli intervalli personalizzati possono arrivare a 5 anni.',
          ],
        },
      ],
    },
    {
      id: 'v170-mcp-changes',
      title: 'Modifiche alle query MCP',
      blocks: [
        {
          type: 'list',
          items: [
            'Se hai prompt o report salvati che usano MCP, controllali: alcuni numeri cambieranno. I vecchi nomi dei campi funzionano ancora, tranne i due indicati sotto.',
            'Quando filtri per canale, referrer o campagna, ora vengono contate tutte le visualizzazioni di pagina delle sessioni corrispondenti, quindi il numero può essere molto più alto di prima.',
            "Nella suddivisione per canale, ogni sessione ora è attribuita al canale che l'ha portata, quindi i clic all'interno del tuo sito non contano più come un canale a sé.",
            "Quando escludi una pagina e conti i visitatori, ora vengono escluse tutte le sessioni che l'hanno visitata. Quando filtri per una pagina in query_sessions, ora vengono contate solo le visualizzazioni di quella pagina.",
            "L'intervallo 1y ora copre i 365 giorni interi prima di oggi.",
            'Le date usano il fuso orario richiesto invece di UTC, i numeri non vengono più arrotondati e i tassi senza dati sono vuoti invece di 0.',
            'Queste query ora restituiscono un errore che spiega cosa cambiare: visualizzazioni di pagina per canale o pagina di ingresso, profondità di scorrimento o tempo sulla pagina senza una pagina, serie temporali dalla più recente, dati orari per più di 7 giorni e date inviate insieme a un intervallo predefinito.',
            'I campi event_type e referrer_search_term sono stati rimossi.',
            "MCP ora è limitato a 600 richieste all'ora per ogni dashboard.",
          ],
        },
      ],
    },
  ],
};

const v170ChangelogModalIt: ChangelogEntryData = {
  metadata: v170ChangelogEntryIt.metadata,
  sections: [
    {
      id: 'v170-modal-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            "Con l'API delle statistiche i tuoi script e strumenti possono leggere le statistiche di una dashboard. È inclusa nei piani Plus, Business ed Enterprise.",
            'Crea e revoca le chiavi API dalla nuova scheda API nelle impostazioni della dashboard.',
            'Le query MCP ora possono raggruppare i dati per minuto, settimana, mese e anno, e gli intervalli personalizzati possono arrivare a 5 anni.',
          ],
        },
      ],
    },
    {
      id: 'v170-modal-mcp-changes',
      title: 'Modifiche alle query MCP',
      blocks: [
        {
          type: 'list',
          items: [
            'Alcuni numeri MCP cambiano, quindi controlla i prompt e i report salvati.',
            'Quando filtri per canale, referrer o campagna, ora vengono contate tutte le visualizzazioni di pagina delle sessioni corrispondenti.',
            "Alcune query, come le visualizzazioni di pagina per canale, ora restituiscono un errore che spiega cosa cambiare. Trovi l'elenco completo nel changelog.",
          ],
        },
      ],
    },
  ],
};

const v161ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.6.1',
    releasedAt: '2026-12-12',
    title: 'Fatturazione annuale e una mappa mondiale più dettagliata',
    summary:
      'I piani Plus e Business ora sono disponibili anche con fatturazione annuale e 2 mesi gratis. Questa versione aggiunge inoltre decine di paesi e territori mancanti alla mappa mondiale, mostra i nomi dei paesi quando filtri per paese e corregge un paio di piccoli problemi.',
  },
  sections: [
    {
      id: 'v161-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: ['I piani Plus e Business ora sono disponibili anche con fatturazione annuale e 2 mesi gratis.'],
        },
      ],
    },
    {
      id: 'v161-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'La mappa mondiale è stata ridisegnata con più dettagli e ora include decine di paesi e territori che prima mancavano, come Hong Kong, Singapore e molti stati insulari.',
            'Quando filtri per paese, ora vedi nomi e bandiere invece dei codici, e puoi cercare un paese per nome.',
            'Le heatmap ora salvano meno dettagli su ogni clic.',
            'Vari miglioramenti di usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v161-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            "Quando cambi piano, le email di avviso sull'utilizzo ora si basano sul nuovo limite di eventi.",
            "Le visite dai browser in-app su iOS ora compaiono con l'icona di Safari invece di quella di Chrome, e il browser in-app di TikTok ha un'icona tutta sua.",
          ],
        },
      ],
    },
    {
      id: 'v161-security',
      title: 'Sicurezza',
      blocks: [
        {
          type: 'list',
          items: [
            'Aggiornamenti generali di sicurezza e delle dipendenze per mantenere Betterlytics stabile e sicuro.',
          ],
        },
      ],
    },
  ],
};

const v161ChangelogModalIt: ChangelogEntryData = {
  metadata: v161ChangelogEntryIt.metadata,
  sections: [
    {
      id: 'v161-modal-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: ['I piani Plus e Business ora sono disponibili anche con fatturazione annuale e 2 mesi gratis.'],
        },
      ],
    },
    {
      id: 'v161-modal-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'La mappa mondiale ora include decine di paesi e territori che prima mancavano.',
            'Quando filtri per paese, vedi nomi e bandiere invece dei codici.',
            'Le heatmap ora salvano meno dettagli su ogni clic.',
            'Vari miglioramenti di usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v161-modal-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            "Gli avvisi sull'utilizzo si basano sul nuovo limite di eventi quando cambi piano.",
            "I browser in-app su iOS compaiono con l'icona di Safari invece di quella di Chrome.",
          ],
        },
      ],
    },
    {
      id: 'v161-modal-security',
      title: 'Sicurezza',
      blocks: [
        {
          type: 'list',
          items: [
            'Aggiornamenti generali di sicurezza e delle dipendenze per mantenere Betterlytics stabile e sicuro.',
          ],
        },
      ],
    },
  ],
};

const v160ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.6.0',
    releasedAt: '2026-11-29',
    title: 'Heatmap dei clic e login MCP',
    summary:
      "Betterlytics ora include le heatmap, che mostrano dove cliccano i visitatori in ogni pagina, e i client MCP come Claude e Cursor possono collegarsi semplicemente effettuando l'accesso. Questa versione trasforma anche i token MCP in token di accesso personali, che qualsiasi membro può creare.",
  },
  sections: [
    {
      id: 'v160-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            'Sono arrivate le heatmap. Scopri dove cliccano i visitatori in ogni pagina, su desktop, tablet e mobile.',
            'Le heatmap vengono sovrapposte a una cattura della pagina che crei direttamente dalla dashboard, e puoi scegliere tra le catture precedenti.',
            'Le heatmap si attivano solo se lo decidi tu e i clic non vengono collegati a singoli visitatori o sessioni.',
            "Collega Claude, Cursor e altri client MCP a Betterlytics semplicemente effettuando l'accesso, e scegli quali dashboard possono consultare.",
            'Gestisci le tue connessioni MCP dalla nuova scheda MCP nelle impostazioni utente.',
          ],
        },
      ],
    },
    {
      id: 'v160-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            "I token MCP ora sono token di accesso personali e qualsiasi membro, anche chi ha accesso in sola lettura, può crearne uno dalle proprie impostazioni utente. Ogni token può leggere solo ciò che vede chi l'ha creato.",
            'Puoi cambiare le dashboard a cui accede un token senza doverlo sostituire.',
            'I token MCP esistenti ora appartengono al membro che li ha creati e smettono di funzionare se quel membro non fa più parte della dashboard.',
            "Proprietari e amministratori possono disattivare l'accesso MCP per una dashboard e vedere tutte le connessioni e i token che vi hanno accesso.",
          ],
        },
      ],
    },
  ],
};

const v160ChangelogModalIt: ChangelogEntryData = {
  metadata: v160ChangelogEntryIt.metadata,
  sections: [
    {
      id: 'v160-modal-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            'Sono arrivate le heatmap. Scopri dove cliccano i visitatori in ogni pagina, su desktop, tablet e mobile.',
            'Le heatmap vengono sovrapposte a una cattura della pagina che crei direttamente dalla dashboard, e puoi scegliere tra le catture precedenti.',
            'Le heatmap si attivano solo se lo decidi tu e i clic non vengono collegati a singoli visitatori o sessioni.',
            "Collega Claude, Cursor e altri client MCP a Betterlytics semplicemente effettuando l'accesso, e scegli quali dashboard possono consultare.",
            'Gestisci le tue connessioni MCP dalla nuova scheda MCP nelle impostazioni utente.',
          ],
        },
      ],
    },
    {
      id: 'v160-modal-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            "I token MCP ora sono token di accesso personali e qualsiasi membro, anche chi ha accesso in sola lettura, può crearne uno dalle proprie impostazioni utente. Ogni token può leggere solo ciò che vede chi l'ha creato.",
            'Puoi cambiare le dashboard a cui accede un token senza doverlo sostituire.',
            'I token MCP esistenti ora appartengono al membro che li ha creati e smettono di funzionare se quel membro non fa più parte della dashboard.',
            "Proprietari e amministratori possono disattivare l'accesso MCP per una dashboard e vedere tutte le connessioni e i token che vi hanno accesso.",
          ],
        },
      ],
    },
  ],
};

const v154ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.4',
    releasedAt: '2026-11-25',
    title: 'Dati più puliti e correzioni alla mappa',
    summary:
      'Meno visite di bot finiscono nelle tue statistiche e le proprietà non valide degli eventi personalizzati vengono ora gestite meglio. Questa versione semplifica anche la revoca del consenso al session replay e corregge alcuni problemi relativi alla mappa mondiale e alle metriche di riepilogo del report Siti di riferimento.',
  },
  sections: [
    {
      id: 'v154-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'Il filtro anti-bot ora intercetta più visite automatizzate.',
            'Le proprietà non valide degli eventi personalizzati vengono ora gestite meglio.',
            'Quando un visitatore revoca il consenso al session replay, la registrazione ora si interrompe subito, anche nelle altre schede aperte.',
            'Quando elimini una dashboard, gli indirizzi e i domini personalizzati delle sue pagine di stato vengono ora liberati, così puoi riutilizzarli.',
            'Vari miglioramenti di usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v154-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            'Risolto un problema per cui i paesi con visitatori a volte potevano apparire neri sulla mappa mondiale.',
            'Le metriche di riepilogo del report Siti di riferimento ora contano ogni sessione una sola volta.',
          ],
        },
      ],
    },
    {
      id: 'v154-security',
      title: 'Sicurezza',
      blocks: [
        {
          type: 'list',
          items: [
            'Aggiornamenti generali di sicurezza e delle dipendenze per mantenere Betterlytics stabile e sicuro.',
          ],
        },
      ],
    },
  ],
};

const v154ChangelogModalIt: ChangelogEntryData = {
  metadata: v154ChangelogEntryIt.metadata,
  sections: [
    {
      id: 'v154-modal-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'Il filtro anti-bot ora intercetta più visite automatizzate.',
            'Le proprietà non valide degli eventi personalizzati vengono ora gestite meglio.',
            'Quando un visitatore revoca il consenso al session replay, la registrazione ora si interrompe subito, anche nelle altre schede aperte.',
            'Quando elimini una dashboard, gli indirizzi e i domini personalizzati delle sue pagine di stato vengono ora liberati, così puoi riutilizzarli.',
            'Vari miglioramenti di usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v154-modal-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            'Risolto un problema per cui i paesi con visitatori a volte potevano apparire neri sulla mappa mondiale.',
            'Le metriche di riepilogo del report Siti di riferimento ora contano ogni sessione una sola volta.',
          ],
        },
      ],
    },
    {
      id: 'v154-modal-security',
      title: 'Sicurezza',
      blocks: [
        {
          type: 'list',
          items: [
            'Aggiornamenti generali di sicurezza e delle dipendenze per mantenere Betterlytics stabile e sicuro.',
          ],
        },
      ],
    },
  ],
};

const v153ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.3',
    releasedAt: '2026-11-08',
    title: 'Miglioramenti al monitoraggio e alla mappa',
    summary:
      "La barra laterale ora segnala quando un monitor è offline, e le percentuali di uptime sono più precise e coincidono ovunque compaiano. Questa versione blocca anche un'ondata di referrer spam, perfeziona la mappa geografica e corregge alcuni problemi nel monitoraggio e nel report Siti di riferimento.",
  },
  sections: [
    {
      id: 'v153-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'La voce Monitoraggio nella barra laterale ora mostra un pallino rosso finché uno dei tuoi monitor è offline.',
            'Il tempo in cui un monitor non veniva controllato non conta più né come uptime né come downtime.',
            'Quando elimini un monitor, ora ricevi un avviso se è usato in una pagina di stato.',
            'I controlli di uptime sono ora più affidabili.',
            "Il filtro anti-bot ora blocca un'ondata di referrer spam che compariva come visite false tra i tuoi siti di riferimento.",
            'I popup e i filtri della mappa geografica non finiscono più nascosti dietro altri elementi della pagina.',
            'Vari miglioramenti di usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v153-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            "Risolto un problema per cui le percentuali di uptime potevano differire leggermente da una schermata all'altra.",
            'I visitatori dalle Svalbard vengono ora attribuiti correttamente alla Norvegia.',
            'Le impostazioni degli avvisi di un monitor ora mostrano correttamente a chi vengono inviati gli avvisi via email.',
            'I filtri per sorgente referrer ora mostrano correttamente il nome della categoria, ad esempio "AI" o "Ricerca".',
            'Nella tabella dei siti di riferimento, le righe "Sconosciuto" non mostrano più il valore di confronto relativo al traffico diretto.',
          ],
        },
      ],
    },
  ],
};

const v153ChangelogModalIt: ChangelogEntryData = {
  metadata: v153ChangelogEntryIt.metadata,
  sections: [
    {
      id: 'v153-modal-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'Un pallino rosso nella barra laterale segnala quando un monitor è offline.',
            "L'uptime non conta più il tempo in cui un monitor non veniva controllato.",
            'Quando elimini un monitor, ricevi un avviso se è usato in una pagina di stato.',
            'Controlli di uptime più affidabili.',
            "Un'ondata di referrer spam ora viene bloccata.",
            'I popup e i filtri della mappa geografica non finiscono più nascosti.',
            'Vari miglioramenti di usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v153-modal-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            'Le percentuali di uptime ora coincidono ovunque.',
            'I visitatori dalle Svalbard vengono attribuiti correttamente alla Norvegia.',
            'Le impostazioni degli avvisi dei monitor mostrano il destinatario email corretto.',
            'I filtri per sorgente referrer mostrano il nome di categoria corretto.',
            'I referrer sconosciuti non mostrano più il valore di confronto del traffico diretto.',
          ],
        },
      ],
    },
  ],
};

const v152ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.2',
    releasedAt: '2026-10-28',
    title: 'Traffico AI e rilevamento dei rage click',
    summary:
      'Le visite provenienti da assistenti AI come ChatGPT e Claude hanno ora una categoria di traffico dedicata, e il session replay può rilevare i rage click per aiutarti a individuare i visitatori frustrati. Questa versione porta anche suggerimenti più intelligenti nei filtri, un nuovo strumento MCP per le metriche delle sessioni, avvisi SSL più chiari e una serie di correzioni legate al fuso orario.',
  },
  sections: [
    {
      id: 'v152-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            'Le visite provenienti da assistenti AI come ChatGPT, Claude, Gemini, Perplexity e Copilot sono state spostate in una categoria AI dedicata.',
            'Il session replay ora rileva i rage click (clic di frustrazione), che si verificano quando un visitatore clicca ripetutamente sullo stesso punto in rapida successione.',
            'Ora puoi mostrare o nascondere le annotazioni sul grafico della Panoramica.',
            "Le pagine di stato possono ora usare un'intestazione trasparente che si fonde con la pagina.",
            'Un nuovo strumento MCP permette al tuo assistente AI di analizzare frequenza di rimbalzo, durata della visita, pagine per sessione e pagine di ingresso e di uscita, suddivise per dispositivo, area geografica, sito di riferimento o campagna.',
          ],
        },
      ],
    },
    {
      id: 'v152-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'I suggerimenti dei filtri ora mostrano fino a 200 valori, a partire da quelli più comuni.',
            'I session replay non salvano più la query string né il frammento # degli URL delle pagine.',
            "Il session replay ora registra in modo più affidabile quando i visitatori passano rapidamente da una pagina all'altra.",
            'Il player del session replay ha un aspetto rinnovato, con un nuovo cursore e animazioni dei clic.',
            'Quando un monitor va in errore per un problema con il certificato SSL, i relativi avvisi e incidenti ora indicano con precisione di quale problema si tratta.',
            "Dopo l'accesso ora torni direttamente alla pagina che stavi cercando di aprire.",
            'Vari miglioramenti di usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v152-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            'I grafici ora seguono in modo più coerente il fuso orario selezionato.',
            'I filtri ora trattano % e _ come caratteri normali. In precedenza questi simboli potevano fungere da caratteri wildcard nascosti e trovare corrispondenze che andavano oltre il testo digitato. Usa * come carattere wildcard.',
            'Con la cattura degli errori della console attivata, gli errori registrati con console.error ora mostrano il messaggio effettivo e lo stack trace invece di {}.',
          ],
        },
      ],
    },
  ],
};

const v152ChangelogModalIt: ChangelogEntryData = {
  metadata: v152ChangelogEntryIt.metadata,
  sections: [
    {
      id: 'v152-modal-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            'Le visite provenienti da assistenti AI hanno ora una categoria AI dedicata.',
            'Il session replay ora rileva i rage click (clic di frustrazione).',
            'Mostra o nascondi le annotazioni sul grafico della Panoramica.',
            "Le pagine di stato possono usare un'intestazione trasparente.",
            'Un nuovo strumento MCP fornisce metriche delle sessioni come frequenza di rimbalzo e durata della visita.',
          ],
        },
      ],
    },
    {
      id: 'v152-modal-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'I suggerimenti dei filtri mostrano prima i valori più comuni.',
            'I session replay non salvano più le query string né i frammenti degli URL.',
            'Il session replay registra in modo più affidabile durante la navigazione rapida tra le pagine.',
            'Il player del session replay ha un aspetto rinnovato.',
            'Gli avvisi SSL ora indicano con precisione il problema del certificato.',
            "Dopo l'accesso torni direttamente alla pagina che stavi cercando di aprire.",
            'Vari miglioramenti di usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v152-modal-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            'I grafici seguono in modo più coerente il fuso orario selezionato.',
            'I filtri trattano % e _ come caratteri normali.',
            'Gli errori della console catturati ora mostrano il messaggio effettivo e lo stack trace.',
          ],
        },
      ],
    },
  ],
};

const v151ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.1',
    releasedAt: '2026-10-18',
    title: 'Aggiornamenti di sicurezza e miglioramenti di usabilità',
    summary:
      'Questa versione rafforza la sicurezza degli inviti al team, dei token MCP, dei monitor uptime e dei webhook. Porta anche alcuni miglioramenti di usabilità e correzioni in tutta la dashboard e nel session replay.',
  },
  sections: [
    {
      id: 'v151-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'La finestra "Cambia password" ora mostra i requisiti della password sotto forma di checklist che si aggiorna mentre scrivi.',
            'Vari piccoli miglioramenti di usabilità, tra cui icone di browser e sistema operativo che si caricano subito, una pagina "Monitor non trovato" dedicata, il controllo che ogni monitor abbia almeno un codice di stato accettato e l\'aggiunta delle traduzioni mancanti.',
          ],
        },
      ],
    },
    {
      id: 'v151-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            'Se cambi dashboard mentre stai visualizzando un monitor, una pagina di stato o un errore, non finisci più su una pagina di errore.',
            'Il session replay ora registra correttamente sui siti che usano anche altri script di analisi.',
            'Un invito scaduto non impedisce più di invitare di nuovo la stessa persona.',
            "I messaggi di errore durante l'accesso sono ora più chiari e indicano cosa è andato storto.",
          ],
        },
      ],
    },
    {
      id: 'v151-security',
      title: 'Sicurezza',
      blocks: [
        {
          type: 'list',
          items: [
            'Ora solo i proprietari e gli amministratori della dashboard possono creare ed eliminare i token MCP.',
            "Gli inviti al team sono più sicuri. I link degli inviti in sospeso sono visibili solo ai membri che possono invitare, e gli inviti vengono associati al tuo account solo dopo la verifica dell'indirizzo email.",
            'I monitor uptime e i webhook non possono più raggiungere indirizzi privati, interni o dei servizi di metadati cloud.',
            "Correzioni di sicurezza per l'accesso e la verifica dell'email.",
          ],
        },
      ],
    },
  ],
};

const v151ChangelogModalIt: ChangelogEntryData = {
  metadata: v151ChangelogEntryIt.metadata,
  sections: [
    {
      id: 'v151-modal-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'La finestra "Cambia password" mostra i requisiti della password mentre scrivi.',
            'Piccoli miglioramenti di usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v151-modal-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            'Cambiare dashboard mentre visualizzi un monitor, una pagina di stato o un errore non porta più a una pagina di errore.',
            'Il session replay registra correttamente sui siti che usano anche altri script di analisi.',
            'Gli inviti scaduti non impediscono più di invitare di nuovo la stessa persona.',
            "Messaggi di errore più chiari durante l'accesso.",
          ],
        },
      ],
    },
    {
      id: 'v151-modal-security',
      title: 'Sicurezza',
      blocks: [
        {
          type: 'list',
          items: [
            'Solo proprietari e amministratori possono creare ed eliminare i token MCP.',
            'Miglioramenti di sicurezza per inviti al team, accesso, monitor e webhook.',
          ],
        },
      ],
    },
  ],
};

const v150ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.5.0',
    releasedAt: '2026-09-27',
    title: 'Codici di backup per la 2FA e un session replay più veloce e affidabile',
    summary:
      "L'autenticazione a due fattori include ora i codici di backup, e il session replay pesa meno sul tuo sito, è più affidabile e si carica più velocemente. Puoi anche scegliere il fuso orario in cui visualizzare le tue dashboard.",
  },
  sections: [
    {
      id: 'v150-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            "L'autenticazione a due fattori include ora codici di backup monouso, così puoi accedere anche se perdi l'app di autenticazione.",
            'Scegli il fuso orario in cui visualizzare le tue dashboard da Impostazioni > Preferenze. L\'opzione predefinita resta "Rilevamento automatico".',
          ],
        },
      ],
    },
    {
      id: 'v150-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'Il session replay è stato ottimizzato e ora ha un impatto minore sul tuo sito.',
            'Il session replay è molto più affidabile nel registrare gli ultimi secondi prima che un visitatore lasci la pagina.',
            'I session replay ora si caricano più velocemente nella dashboard e la riproduzione parte prima.',
            'Piccoli miglioramenti di usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v150-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            'Risolto un problema per cui la dashboard non si caricava nel raro caso in cui il browser non indicasse un fuso orario.',
          ],
        },
      ],
    },
  ],
};

const v150ChangelogModalIt: ChangelogEntryData = {
  metadata: v150ChangelogEntryIt.metadata,
  sections: [
    {
      id: 'v150-modal-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            "L'autenticazione a due fattori include ora codici di backup monouso.",
            'Scegli il fuso orario in cui visualizzare le tue dashboard da Impostazioni > Preferenze.',
          ],
        },
      ],
    },
    {
      id: 'v150-modal-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'Il session replay ha ora un impatto minore sul tuo sito.',
            'Il session replay registra in modo affidabile gli ultimi secondi prima che un visitatore lasci la pagina.',
            'I session replay si caricano e partono più velocemente.',
            'Piccoli miglioramenti di usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v150-modal-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: ['La dashboard ora si carica anche quando il browser non indica un fuso orario.'],
        },
      ],
    },
  ],
};

const v149ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.9',
    releasedAt: '2026-09-06',
    title: 'Filtro anti-bot più efficace e aggiornamenti di sicurezza',
    summary:
      "La seconda ondata delle nostre regole anti-bot è ora attiva e rimuove crawler e traffico proveniente da scraper che prima venivano contati come visitatori. Questa versione porta anche importanti aggiornamenti di sicurezza all'autenticazione, insieme ad alcuni miglioramenti di usabilità e correzioni su filtri, funnel e inviti al team.",
  },
  sections: [
    {
      id: 'v149-bot-filtering',
      title: 'Filtro anti-bot più efficace',
      blocks: [
        {
          type: 'text',
          body: 'Nella versione precedente avevamo messo in modalità osservazione un ampio insieme di nuove regole per il rilevamento dei bot, segnalando il traffico sospetto senza toccare i tuoi numeri. Dopo quattro settimane di verifica sul traffico reale, le regole che hanno dimostrato di intercettare solo bot sono ora attive.',
        },
        {
          type: 'text',
          body: 'Questa ondata rimuove un gruppo di crawler identificati per nome, insieme a flotte di scraper che passano per proxy residenziali e che molti siti vedevano come visite inspiegabili da Vietnam, Brasile e Singapore. Sono state promosse solo le regole che, su migliaia di sessioni, non hanno rilevato alcuna interazione reale da parte dei visitatori, mentre le altre restano in osservazione per le ondate future.',
        },
      ],
    },
    {
      id: 'v149-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            'Quando applichi un filtro facendo clic su un valore nei tuoi dati, ora compare un avviso che indica esattamente cosa è cambiato e ti permette di annullarlo.',
            "Gli inviti al team includono ora un link condivisibile, così puoi invitare le persone su qualsiasi canale senza dipendere dall'email.",
          ],
        },
      ],
    },
    {
      id: 'v149-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'Le icone di browser, sistema operativo e dispositivo compaiono ora nel menu a tendina dei filtri, nei filtri applicati e nelle etichette dei passaggi del funnel.',
            'Vari piccoli miglioramenti di design e usabilità nei filtri e in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v149-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            "Quando si modificava un funnel, i passaggi potevano cambiare ordine al salvataggio, alterando senza alcun avviso sia i passaggi mostrati sia i numeri di conversione. L'ordine dei passaggi viene ora mantenuto.",
            'Gli utenti che hanno effettuato l\'accesso non vedono più per un istante i pulsanti "Accedi" e "Inizia" durante il caricamento di una pagina.',
            "La barra di caricamento in cima alla pagina non resta più attiva all'infinito dopo aver aperto un link esterno in una nuova scheda o aver fatto clic su un link email o su un numero di telefono.",
          ],
        },
      ],
    },
    {
      id: 'v149-security',
      title: 'Sicurezza',
      blocks: [
        {
          type: 'list',
          items: [
            "Importanti aggiornamenti di sicurezza all'autenticazione e alla gestione degli account, per mantenere il tuo account e i tuoi dati al sicuro.",
          ],
        },
      ],
    },
  ],
};

const v149ChangelogModalIt: ChangelogEntryData = {
  metadata: v149ChangelogEntryIt.metadata,
  sections: [
    {
      id: 'v149-modal-bot-filtering',
      title: 'Filtro anti-bot più efficace',
      blocks: [
        {
          type: 'list',
          items: [
            'La seconda ondata di regole anti-bot è ora attiva e rimuove crawler identificati per nome e flotte di scraper dietro proxy residenziali che prima venivano contati come visitatori, incluso il traffico inspiegabile che molti siti vedevano da Vietnam, Brasile e Singapore.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            'Quando applichi un filtro facendo clic sui tuoi dati, ora vedi cosa è cambiato e puoi annullarlo.',
            'Gli inviti al team includono ora un link condivisibile.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'Le icone di browser, sistema operativo e dispositivo compaiono ora in tutta la barra dei filtri e nelle etichette dei passaggi del funnel.',
            'Vari piccoli miglioramenti di design e usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v149-modal-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            "I passaggi del funnel mantengono l'ordine quando il funnel viene modificato.",
            'Gli utenti che hanno effettuato l\'accesso non vedono più per un istante i pulsanti "Accedi" e "Inizia" nella barra in alto durante il caricamento.',
            "La barra di caricamento non resta più attiva all'infinito dopo aver aperto un link esterno in una nuova scheda.",
          ],
        },
      ],
    },
    {
      id: 'v149-modal-security',
      title: 'Sicurezza',
      blocks: [
        {
          type: 'list',
          items: ["Importanti aggiornamenti di sicurezza all'autenticazione e alla gestione degli account."],
        },
      ],
    },
  ],
};

const v148ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.8',
    releasedAt: '2026-08-16',
    title: 'Autenticazione rinnovata',
    summary:
      "Betterlytics si basa ora su un nuovo sistema per gli account e l'accesso, mantenuto attivamente e con aggiornamenti di sicurezza costanti. Tutto funziona come prima, ma l'autenticazione a due fattori va configurata di nuovo.",
  },
  sections: [
    {
      id: 'v148-authentication',
      title: 'Autenticazione rinnovata',
      blocks: [
        {
          type: 'text',
          body: "Abbiamo spostato il sistema che gestisce il tuo account, le tue sessioni e l'accesso su una base moderna e sviluppata attivamente, che riceve aggiornamenti di sicurezza costanti. L'accesso con email e password, quello con Google e GitHub e l'autenticazione a due fattori continuano a funzionare, e la tua password, le tue dashboard, i membri del tuo team e i tuoi dati restano invariati.",
        },
        {
          type: 'list',
          items: [
            "L'autenticazione a due fattori va configurata di nuovo: non è stato possibile trasferire le configurazioni esistenti al nuovo sistema. Abbiamo avvisato via email tutti gli utenti coinvolti.",
            'Per riattivarla, apri Impostazioni dal menu del tuo profilo e vai a Sicurezza account. La tua app di autenticazione riceverà un nuovo QR code e potrai eliminare la vecchia voce Betterlytics.',
            'Al momento del rilascio la tua sessione potrebbe essere stata chiusa una volta. È dipeso dal passaggio in sé, non da un problema del tuo account.',
          ],
        },
      ],
    },
    {
      id: 'v148-security',
      title: 'Sicurezza',
      blocks: [
        {
          type: 'list',
          items: [
            "Per attivare l'autenticazione a due fattori è ora necessario confermare la password del tuo account prima che venga mostrato il QR code.",
            'Per disattivarla è ora necessaria la password del tuo account, invece di un codice dalla tua app di autenticazione.',
          ],
        },
      ],
    },
    {
      id: 'v148-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            "Verificare la tua sessione richiede ora meno lavoro a ogni pagina e la dashboard risulta un po' più scattante da esplorare.",
          ],
        },
      ],
    },
  ],
};

const v147ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.7',
    releasedAt: '2026-08-09',
    title: 'Il plugin WordPress di Betterlytics',
    summary:
      "Il nostro plugin ufficiale per WordPress è disponibile: collega il tuo sito da wp-admin, senza scrivere una riga di codice. Questa versione porta anche il dettaglio dell'utilizzo nelle impostazioni di fatturazione e la prima ondata di un filtro anti-bot molto più efficace.",
  },
  sections: [
    {
      id: 'v147-wordpress',
      title: 'Plugin WordPress',
      blocks: [
        {
          type: 'text',
          body: "Betterlytics ha ora un plugin ufficiale per WordPress, disponibile nella directory dei plugin di WordPress.org. Installalo da wp-admin, incolla il tuo Site ID, attiva il tracciamento e i dati inizieranno ad arrivare. Non c'è nessuno snippet da aggiungere al tema, e non devi rimettere mano a nulla dopo un aggiornamento.",
        },
        {
          type: 'list',
          items: [
            'Visualizzazioni di pagina, visitatori, sessioni, referrer, campagne, dispositivi e geografia, dal momento in cui attivi il tracciamento.',
            'Clic sui link in uscita, Core Web Vitals e tracciamento dei clic su qualsiasi pulsante o link, ciascuno attivabile con una singola opzione.',
            "Una procedura guidata all'interno di wp-admin che ti accompagna nel collegare il sito.",
            'Tutte le impostazioni sono gestibili anche da WP-CLI, per i siti distribuiti tramite una pipeline.',
          ],
        },
        {
          type: 'text',
          body: "Alcune funzionalità si configurano direttamente sullo script di tracciamento e non sono ancora disponibili nel plugin: session replay, tracciamento degli errori, raggruppamento dinamico degli URL e proprietà globali. Per ora richiedono l'installazione manuale dello script. La nostra documentazione ha una sezione dedicata a WordPress con la procedura di installazione, tutte le impostazioni e ciò che il plugin misura, e ciò che non misura.",
        },
      ],
    },
    {
      id: 'v147-bot-filtering',
      title: 'Filtro anti-bot più efficace',
      blocks: [
        {
          type: 'text',
          body: 'Il traffico automatizzato è una delle principali cause di analisi fuorvianti, così abbiamo ricostruito il modo in cui Betterlytics lo riconosce. La prima ondata di nuove regole è attiva e filtra più bot, crawler e referrer spam prima ancora che arrivino nei tuoi report.',
        },
        {
          type: 'text',
          body: "In parallelo, un insieme molto più ampio di regole lavora in modalità osservazione: segnala il traffico sospetto senza incidere sui tuoi numeri, così possiamo valutare ogni regola sul traffico reale prima che inizi a filtrare. Seguiranno altre ondate man mano che le regole si dimostrano affidabili, e i tuoi dati saranno ogni volta un po' più puliti.",
        },
      ],
    },
    {
      id: 'v147-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            "Le impostazioni di fatturazione includono ora il dettaglio dell'utilizzo, che mostra quali tipi di evento compongono la tua quota mensile e quanto contribuisce ciascuno dei tuoi siti.",
            'Il dettaglio chiarisce anche cosa è gratuito: il tempo sulla pagina e la profondità di scorrimento sono tracciati come eventi separati, ma non incidono sulla tua quota.',
          ],
        },
      ],
    },
    {
      id: 'v147-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'La nostra pipeline degli eventi è ora più robusta durante i rilasci e le interruzioni di servizio, così i tuoi dati continuano ad arrivare in modo affidabile.',
            'Vari piccoli miglioramenti di design e usabilità in tutta la dashboard.',
          ],
        },
      ],
    },
    {
      id: 'v147-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            "Un vecchio link alla dashboard non finisce più in un ciclo di reindirizzamenti: ora ti porta all'elenco delle tue dashboard.",
          ],
        },
      ],
    },
    {
      id: 'v147-security',
      title: 'Sicurezza',
      blocks: [
        {
          type: 'list',
          items: [
            'Abbiamo rafforzato la ricezione degli eventi contro dati malformati e malevoli, insieme ad aggiornamenti generali di sicurezza per mantenere Betterlytics stabile e sicuro.',
          ],
        },
      ],
    },
  ],
};

const v146ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.6',
    releasedAt: '2026-08-02',
    title: 'Filtri per le proprietà degli eventi personalizzati e una pagina Eventi più ricca',
    summary:
      'Filtra le analisi in base a qualsiasi proprietà dei tuoi eventi personalizzati, esplora il catalogo completo degli eventi con ricerca e ordinamento e collega i monitor uptime e le pagine di stato ai tuoi assistenti AI.',
  },
  sections: [
    {
      id: 'v146-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            'Ora puoi filtrare e segmentare qualsiasi report in base alle proprietà che invii con i tuoi eventi personalizzati.',
            "La pagina Eventi ora mostra l'elenco completo degli eventi, con ricerca e ordinamento.",
            'Nuovi filtri per versione del browser e del sistema operativo.',
            'Il monitoraggio uptime, le pagine di stato e le Proprietà globali sono ora disponibili tramite il server MCP.',
            'Ora puoi impostare una scadenza per i token MCP al momento della creazione.',
          ],
        },
      ],
    },
    {
      id: 'v146-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'I filtri che non si applicano a una pagina ora vengono mostrati come non disponibili, invece di restituire semplicemente risultati vuoti.',
            'Il carattere wildcard "*" ora può essere usato da solo per filtrare in base alla presenza o meno di un valore in un campo.',
            'Nella sezione Sorgenti di traffico della Panoramica ora puoi fare clic sui domini di riferimento per filtrare.',
            'Vari piccoli miglioramenti di design e usabilità nei filtri, nella pagina Eventi e nel Registro eventi.',
          ],
        },
      ],
    },
    {
      id: 'v146-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            'I filtri ora ignorano ovunque maiuscole e minuscole, quindi i valori in minuscolo non lasciano più vuote le schede Geografia e Dispositivi.',
            'I filtri "non è" ora funzionano anche nelle pagine basate sulle sessioni.',
            "Facendo clic su una città o una regione ora filtri per l'intera gerarchia geografica, così le città con lo stesso nome non vengono più unite.",
            'Risolto un problema per cui i monitor uptime non salvavano gli intervalli di controllo superiori a 1 ora.',
            'Un filtro non valido in un URL condiviso non cancella più tutti gli altri filtri.',
          ],
        },
      ],
    },
    {
      id: 'v146-security',
      title: 'Sicurezza',
      blocks: [
        {
          type: 'list',
          items: ['Aggiornamenti generali di sicurezza per mantenere Betterlytics stabile e sicuro.'],
        },
      ],
    },
  ],
};

const v145ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.5',
    releasedAt: '2026-07-19',
    title: 'Pagine di stato pubbliche',
    summary:
      "Condividi il tuo uptime con il mondo. Crea una pagina di stato pubblica con il tuo brand, basata sui tuoi monitor uptime, con storico dell'uptime, comunicazione degli incidenti e supporto per il tuo dominio personalizzato.",
  },
  sections: [
    {
      id: 'v145-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'text',
          body: "Ora puoi creare pagine di stato pubbliche. Costruita direttamente sui tuoi monitor uptime, una pagina di stato offre ai tuoi utenti una vista sempre aggiornata dei tuoi servizi: stato attuale, storico dell'uptime per ogni monitor e cronologia degli incidenti.",
        },
        {
          type: 'list',
          items: [
            "Progetta la tua pagina con un'anteprima live: scegli quali monitor mostrare e in che ordine, e assegna a ciascuno un nome pubblico.",
            'Personalizzala con il tuo logo, la favicon, il colore principale e il tema.',
            'Pubblicala su un URL Betterlytics a tua scelta o direttamente sul tuo dominio personalizzato.',
            "Tieni informati i tuoi utenti durante i disservizi con aggiornamenti sugli incidenti e ricevi proposte di incidente quando i tuoi monitor rilevano un'interruzione.",
          ],
        },
      ],
    },
    {
      id: 'v145-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'I passaggi dei funnel ora evidenziano i filtri con valori vuoti, rendendo più facile individuare e correggere i passaggi incompleti.',
            'La documentazione è stata rinnovata con una struttura riorganizzata, una FAQ ampliata e nuove guide per le pagine di stato e i domini personalizzati.',
          ],
        },
      ],
    },
    {
      id: 'v145-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            'Corretti alcuni link non funzionanti alla documentazione nella pagina degli errori e nelle FAQ.',
          ],
        },
      ],
    },
  ],
};

const v144ChangelogEntryIt: ChangelogEntryData = {
  metadata: {
    version: 'v1.4.4',
    releasedAt: '2026-06-14',
    title: 'Funnel con più criteri, fatturazione più fluida e maggiore privacy',
    summary:
      "Crea funnel più precisi con più criteri per ogni passaggio, ora utilizzabili anche da dispositivi mobili. Gestisci il tuo abbonamento e le tue fatture senza uscire dall'app e offri ai tuoi visitatori una privacy ancora più forte.",
  },
  sections: [
    {
      id: 'v144-new-features',
      title: 'Nuove funzionalità',
      blocks: [
        {
          type: 'list',
          items: [
            'I passaggi dei funnel ora supportano più criteri. Ogni passaggio può combinare più filtri, ad esempio una pagina specifica e un referrer, così puoi definire percorsi di conversione molto più precisi.',
            "Ora puoi creare e modificare i funnel da dispositivi mobili, con un'esperienza fluida su smartphone e tablet.",
            "Gestisci il tuo abbonamento senza uscire da Betterlytics. Ora puoi passare a un piano superiore o inferiore direttamente nell'app, con un'anteprima chiara di eventuali addebiti o crediti proporzionali prima di confermare. Anche il pagamento avviene in modo sicuro nell'app, senza reindirizzamenti a una pagina esterna.",
            'Visualizza e apri le tue fatture passate direttamente dalle impostazioni del tuo account.',
          ],
        },
      ],
    },
    {
      id: 'v144-privacy-security',
      title: 'Privacy e sicurezza',
      blocks: [
        {
          type: 'list',
          items: [
            "Abbiamo ulteriormente rafforzato l'anonimizzazione dei dati dei visitatori, a conferma del nostro impegno per la privacy: le analisi non possono mai essere ricondotte a singole persone.",
          ],
        },
      ],
    },
    {
      id: 'v144-improvements',
      title: 'Miglioramenti',
      blocks: [
        {
          type: 'list',
          items: [
            'Il credito per il tempo di abbonamento non utilizzato viene ora mostrato nelle impostazioni di fatturazione e applicato automaticamente alle fatture future.',
            'I problemi di pagamento sono ora più chiari, con un avviso quando un pagamento è scaduto e la possibilità di aggiornare il metodo di pagamento con un solo clic.',
            'La pagina dei prezzi è stata rinnovata con un volume di eventi suggerito in base al traffico stimato e una panoramica più chiara di ciò che include ogni piano.',
          ],
        },
      ],
    },
    {
      id: 'v144-fixes',
      title: 'Correzioni',
      blocks: [
        {
          type: 'list',
          items: [
            "Risolto un breve sfarfallio visivo che poteva comparire alla chiusura delle finestre di dialogo in tutta l'app.",
          ],
        },
      ],
    },
  ],
};

export const latestChangelogModalIt = v170ChangelogModalIt;

export const changelogEntriesIt: readonly ChangelogEntryData[] = [
  v170ChangelogEntryIt,
  v161ChangelogEntryIt,
  v160ChangelogEntryIt,
  v154ChangelogEntryIt,
  v153ChangelogEntryIt,
  v152ChangelogEntryIt,
  v151ChangelogEntryIt,
  v150ChangelogEntryIt,
  v149ChangelogEntryIt,
  v148ChangelogEntryIt,
  v147ChangelogEntryIt,
  v146ChangelogEntryIt,
  v145ChangelogEntryIt,
  v144ChangelogEntryIt,
  {
    metadata: {
      version: 'v1.4.3',
      releasedAt: '2026-05-24',
      title: 'Impostazioni account rinnovate e maggiore sicurezza',
      summary:
        "Una finestra delle impostazioni utente ridisegnata, nuove opzioni per gestire le sessioni attive, controlli più rigorosi sull'autenticazione a due fattori, oltre a una manciata di correzioni e rifiniture.",
    },
    sections: [
      {
        id: 'v143-security',
        title: 'Sicurezza',
        blocks: [
          {
            type: 'list',
            items: [
              'Ora puoi disconnetterti da tutte le altre sessioni attive direttamente dalle impostazioni del tuo account.',
              "Per disattivare l'autenticazione a due fattori è ora necessario un codice TOTP valido, per una protezione aggiuntiva contro modifiche non autorizzate.",
              "L'autenticazione a due fattori non è più disponibile per gli account che accedono tramite Google o GitHub, dato che il provider la gestisce già.",
            ],
          },
        ],
      },
      {
        id: 'v143-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'La finestra delle impostazioni utente è stata ridisegnata con un layout più pulito e ordinato.',
              'Le favicon dei domini delle dashboard vengono caricate in modo più affidabile per un numero maggiore di siti.',
              "Piccole rifiniture all'interfaccia in tutta la dashboard.",
            ],
          },
        ],
      },
      {
        id: 'v143-fixes',
        title: 'Correzioni',
        blocks: [
          {
            type: 'list',
            items: [
              "Risolto un problema per cui gli utenti senza un nome impostato sull'account non riuscivano ad aggiornare le proprie impostazioni.",
              "Risolto un problema per cui annullare un cambio di tema poteva lasciare il tema visualizzato non allineato con l'impostazione salvata.",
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
      title: 'Proprietà globali nei funnel, filtro per link esterni e raggruppamento referrer più intelligente',
      summary:
        'Filtra i passaggi dei funnel in base alle Proprietà globali, segmenta le analisi per link esterno e ottieni un raggruppamento dei referrer più preciso. Questa release alza anche il limite minimo di conservazione dei dati e corregge un problema che impediva la riproduzione dei session replay.',
    },
    sections: [
      {
        id: 'v142-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'I funnel ora supportano le Proprietà globali. Puoi filtrare i passaggi dei funnel in base a qualsiasi proprietà globale che associ ai tuoi eventi, proprio come nel resto della dashboard.',
              'Un nuovo filtro per i link esterni ti permette di filtrare e segmentare le analisi in base agli URL esterni su cui i visitatori hanno cliccato.',
            ],
          },
        ],
      },
      {
        id: 'v142-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'Il raggruppamento dei referrer è ora notevolmente più preciso, così le fonti di traffico vengono accorpate in modo più coerente in tutta la dashboard.',
              'Il limite minimo di conservazione dei dati è stato portato da 3 a 6 mesi (il session replay resta a 2 mesi).',
              'Piccoli miglioramenti di usabilità e accessibilità su filtri, schede della dashboard e modulo di accesso.',
            ],
          },
        ],
      },
      {
        id: 'v142-fixes',
        title: 'Correzioni',
        blocks: [
          {
            type: 'list',
            items: [
              'Risolto un problema per cui i session replay non riuscivano a caricare i propri segmenti, rendendo le registrazioni non riproducibili.',
              'Ironicamente, risolto un bug per cui inviare una segnalazione di bug al di fuori di una dashboard non funzionava a sua volta.',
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
      title: 'Pagine più rapide, tempo attivo e insight sulle proprietà degli eventi',
      summary:
        'Questa release rende più veloce il report Pagine, migliora la precisione del tempo sulla pagina grazie alla misurazione del tempo attivo, aggiunge insight sulle Proprietà globali alla tabella Eventi nella pagina Panoramica e corregge alcuni fastidi della dashboard.',
    },
    sections: [
      {
        id: 'v141-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'La tabella Eventi nella pagina Panoramica ora include una scheda Proprietà globali, così è più facile vedere quali proprietà e valori compaiono tra i visitatori unici.',
            ],
          },
        ],
      },
      {
        id: 'v141-performance',
        title: 'Prestazioni',
        blocks: [
          {
            type: 'list',
            items: [
              'Il report Pagine è stato ottimizzato in modo significativo e ora dovrebbe caricarsi molto più rapidamente, soprattutto con dataset più grandi.',
            ],
          },
        ],
      },
      {
        id: 'v141-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'Il tempo sulla pagina ora si basa sul tempo attivo invece che sul tempo cronologico, così le metriche di durata riflettono meglio quanto a lungo i visitatori hanno davvero interagito con una pagina.',
              "L'intervallo di tempo selezionato ora viene mantenuto quando passi da una dashboard all'altra.",
              'I report Pagine di ingresso e Pagine di uscita ora si concentrano sulle metriche più adatte a quelle viste. La profondità di scorrimento è stata rimossa da entrambe le schede, e la frequenza di rimbalzo è stata rimossa anche da Pagine di uscita.',
            ],
          },
        ],
      },
      {
        id: 'v141-fixes',
        title: 'Correzioni',
        blocks: [
          {
            type: 'list',
            items: [
              'Risolto un problema per cui i tooltip della mappa mondiale potevano restare visibili dopo che il cursore aveva lasciato la mappa.',
              'Migliorato il rilevamento del fuso orario, così le pagine si caricano in modo più affidabile negli ambienti interessati.',
              'Risolto un problema in Firefox che rendeva difficile selezionare e copiare alcune colonne delle tabelle.',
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
      title: 'Proprietà globali e miglioramenti delle prestazioni',
      summary:
        'Segmenta le tue analisi secondo qualsiasi dimensione ti interessi grazie alla nuova funzionalità Proprietà globali, e goditi tempi di caricamento della dashboard significativamente più rapidi grazie a miglioramenti generali delle prestazioni.',
    },
    sections: [
      {
        id: 'v140-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'Le Proprietà globali ti permettono di associare un contesto condiviso a ogni evento inviato dal tuo sito, come stato di accesso, livello di abbonamento o ruolo utente. Questo rende semplice segmentare qualsiasi report in base a queste proprietà, ad esempio confrontando utenti autenticati con visitatori anonimi.',
            ],
          },
        ],
      },
      {
        id: 'v140-performance',
        title: 'Prestazioni',
        blocks: [
          {
            type: 'list',
            items: [
              'Le dashboard ora si caricano in modo significativamente più rapido, con i miglioramenti più evidenti sui siti ad alto traffico e sugli intervalli di tempo più lunghi.',
              "Grafici e tabelle ora si caricano man mano che scorri fino ad essi, così i dati in cima alla pagina appaiono prima, invece di dover attendere il completamento dell'intera pagina.",
            ],
          },
        ],
      },
      {
        id: 'v140-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'Le metriche delle sessioni sono ora più accurate, in particolare per le sessioni di lunga durata. Conteggio delle sessioni, bounce rate e tempo sul sito rispecchiano ora più fedelmente il comportamento reale dei visitatori.',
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
      title: 'Error Tracking Client-Side',
      summary:
        'Betterlytics ora traccia gli errori client-side. Visualizza ogni errore con stack trace e breadcrumb, monitora i trend nel tempo e, se vuoi, riproduci la sessione che ha generato ciascun errore.',
    },
    sections: [
      {
        id: 'v139-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              "L'error tracking client-side è arrivato. Errori e chiamate console.error possono ora essere catturati e raggruppati per fingerprint, così puoi vedere quali errori colpiscono più utenti e con quale frequenza si verificano.",
              "Ogni errore include uno stack trace e un breadcrumb trail che mostra cosa ha fatto l'utente prima dell'errore. Attiva il session replay on error per catturare anche una riproduzione completa della sessione.",
              'Gli errori sono completamente accessibili tramite il server MCP, così i tuoi assistenti AI possono interrogare i dati sugli errori e aiutarti a capire e risolvere la causa di ciascun errore.',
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
      title: 'Geolocalizzazione per città e regione, miglioramenti delle prestazioni e correzioni',
      summary:
        'La posizione dei visitatori è ora disponibile a livello di città e regione. Le dashboard con molto traffico si caricano più velocemente grazie ai miglioramenti delle prestazioni. È stato corretto un bug che impediva il caricamento della pagina di monitoraggio uptime per alcuni fusi orari.',
    },
    sections: [
      {
        id: 'v138-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'La geolocalizzazione include ora il livello di città e regione, offrendo un quadro più dettagliato della provenienza dei tuoi visitatori.',
            ],
          },
        ],
      },
      {
        id: 'v138-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'Migliorate le prestazioni per le dashboard con grandi volumi di dati, riducendo i tempi di caricamento per i siti ad alto traffico.',
            ],
          },
        ],
      },
      {
        id: 'v138-bug-fixes',
        title: 'Correzioni',
        blocks: [
          {
            type: 'list',
            items: [
              'Corretto un problema nella pagina di monitoraggio uptime che ne impediva il caricamento per alcuni fusi orari.',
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
      title: 'Server MCP, raggruppamento referrer migliorato e log delle notifiche',
      summary:
        'Interroga i tuoi dati analitici direttamente dagli agenti AI con il nuovo server MCP. Le sorgenti referrer sono ora raggruppate in modo più accurato ed espandibili nella panoramica. Le integrazioni mostrano ora un log completo di consegna delle notifiche e la formattazione dei numeri è stata migliorata in tutta la dashboard.',
    },
    sections: [
      {
        id: 'v137-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'Aggiunto un server MCP (Model Context Protocol) che ti permette di connettere i tuoi dati analitici ad assistenti e agenti AI. Ora puoi chiedere alla tua AI di recuperare statistiche sul traffico, esplorare i percorsi utente o analizzare i funnel — e combinare queste informazioni con altro contesto, come la tua codebase.',
              'Le integrazioni includono ora un log di consegna delle notifiche, così puoi vedere esattamente quali notifiche sono state inviate, quando sono state consegnate e se qualcuna ha fallito — inclusa la causa in caso di errore.',
            ],
          },
        ],
      },
      {
        id: 'v137-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'Le sorgenti referrer nella tabella panoramica sono ora espandibili, permettendoti di vedere subito il dettaglio dietro ogni fonte di traffico.',
              "Il raggruppamento dei referrer è stato migliorato in modo che il traffico proveniente da diversi sottodomini dello stesso sito venga correttamente unito sotto un'unica fonte.",
              'I numeri in tutta la dashboard sono ora formattati in modo coerente in base alla tua lingua e regione.',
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
      title: 'Integrazioni di notifica per gli avvisi uptime e localizzazione norvegese',
      summary:
        'Gli avvisi di monitoraggio uptime possono ora essere recapitati su Slack, Discord, Teams, Pushover o qualsiasi webhook personalizzato. Il dashboard è ora disponibile anche in norvegese, e diverse correzioni migliorano l\u2019affidabilità della piattaforma.',
    },
    sections: [
      {
        id: 'v136-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'Gli avvisi di monitoraggio uptime possono ora essere inviati a Slack, Discord, Microsoft Teams, Pushover o qualsiasi endpoint webhook personalizzato. Configura i tuoi canali di notifica dalla pagina Integrazioni nelle impostazioni della dashboard.',
            ],
          },
        ],
      },
      {
        id: 'v136-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'Il dashboard è ora disponibile in norvegese.',
              'Risolto un problema lato server che in determinate condizioni poteva causare instabilità, migliorando la stabilità complessiva della piattaforma.',
            ],
          },
        ],
      },
      {
        id: 'v136-security',
        title: 'Sicurezza',
        blocks: [
          {
            type: 'list',
            items: [
              'Aggiornate le dipendenze principali per risolvere una vulnerabilità di sicurezza recentemente divulgata, mantenendo al sicuro i tuoi dati e account.',
            ],
          },
        ],
      },
      {
        id: 'v136-fixes',
        title: 'Correzioni',
        blocks: [
          {
            type: 'list',
            items: [
              'Risolto un problema con i grafici a torta che potevano compromettere il layout del dashboard in alcune viste.',
              'Risolto un problema di accessibilità al login che interessava la navigazione da tastiera e le tecnologie assistive.',
              'Corretto un errore per cui il fuso orario poteva ripristinarsi su un valore predefinito non corretto.',
              'Risolto un problema per cui il giorno di reset della quota di utilizzo poteva essere visualizzato come numero negativo.',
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
      title: 'Monitoraggio parole chiave e miglioramenti visivi',
      summary:
        'I monitor uptime possono ora avvisarti quando una parola chiave attesa non è presente nelle tue pagine. La dashboard è inoltre più fluida grazie a indicatori animati, numeri e altri dettagli visivi.',
    },
    sections: [
      {
        id: 'v135-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'I monitor uptime possono ora verificare la presenza di una parola chiave attesa nella risposta della pagina, avvisandoti se un contenuto importante risulta mancante — anche quando la pagina restituisce uno stato 200.',
            ],
          },
        ],
      },
      {
        id: 'v135-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'I punteggi Core Web Vitals vengono ora mostrati in un indicatore animato, rendendo più immediata la lettura delle prestazioni.',
              'I tooltip dei grafici indicano ora chiaramente quando un intervallo settimanale o mensile è coperto solo parzialmente dal periodo selezionato.',
              "Numeri, indicatori di caricamento e altri piccoli dettagli visivi sono stati perfezionati per un'esperienza più fluida e curata in tutta la dashboard.",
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
      title: 'Report via email e analisi settimanali e mensili',
      summary:
        'Ricevi report programmati via email per le tue dashboard e analizza le tendenze nel lungo periodo con visualizzazioni settimanali e mensili.',
    },
    sections: [
      {
        id: 'v134-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'Programma report via email con una panoramica delle analisi delle tue dashboard direttamente dalle impostazioni.',
              'Per intervalli di tempo più lunghi, i dati possono ora essere visualizzati con granularità settimanale e mensile, facilitando l’individuazione delle tendenze a lungo termine.',
            ],
          },
        ],
      },
      {
        id: 'v134-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'Gli eventi di tracciamento della profondità di scorrimento sono ora inclusi senza costi aggiuntivi e non incidono sulla quota mensile.',
              'Il selettore dei filtri mostra ora il numero di filtri attivi.',
              'Le celle delle tabelle mostrano i dati di confronto in modo più chiaro quando uno dei periodi non contiene dati.',
            ],
          },
        ],
      },
      {
        id: 'v134-fixes',
        title: 'Correzioni',
        blocks: [
          {
            type: 'list',
            items: [
              'Risolto un problema che in alcuni casi poteva causare l’invio di dati non validi dallo script di tracciamento.',
              'Risolto un problema nel calcolo delle date che poteva mostrare intervalli di tempo non corretti.',
              'Corretta un’anomalia che impediva l’invio corretto dell’email di verifica per le registrazioni tramite OAuth.',
              'Corretta la visualizzazione degli indicatori di confronto quando i dati erano mancanti o invariati.',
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
      title: 'Scroll Depth & Onboarding migliorata',
      summary:
        'Traccia la profondità dello scroll per capire engagement e abbandoni, e configura tutto più velocemente con nuove guide di onboarding per i framework.',
    },
    sections: [
      {
        id: 'v133-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'Scroll Depth Tracking: Scopri fino a che punto gli utenti scorrono le tue pagine per comprendere meglio engagement e comportamento di scrolling.',
              'Guide di onboarding ampliate: abbiamo migliorato l’onboarding con istruzioni di installazione più chiare, passo dopo passo, per molti più framework.',
            ],
          },
        ],
      },
      {
        id: 'v133-improvements-and-ux',
        title: 'Miglioramenti & UX',
        blocks: [
          {
            type: 'list',
            items: [
              'Sidebar collassabile: le categorie della sidebar sono ora collassabili, dandoti più controllo sullo spazio di navigazione.',
              'Indicatori Core Web Vitals migliorati: ora è più facile vedere quando le metriche superano le soglie "Discreto" o "Scarso".',
              'Reset quota di utilizzo: aggiunta un’etichetta chiara nel riepilogo per mostrare quando la tua quota mensile si resetta.',
              'UI polish: aggiunte animazioni sottili in tutta l’app per un’esperienza più fluida e reattiva.',
            ],
          },
        ],
      },
      {
        id: 'v133-fixes',
        title: 'Correzioni',
        blocks: [
          {
            type: 'list',
            items: [
              'Risolto un problema per cui Realtime non si aggiornava correttamente, mostrando dati obsoleti.',
              'Risolto un problema per cui Session Replay a volte non salvava le sessioni registrate.',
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
      title: 'Correzioni bug e miglioramenti UI',
      summary: "Una release più piccola questa volta! Abbiamo risolto alcuni bug e migliorato l'interfaccia.",
    },
    sections: [
      {
        id: 'v132-fixes',
        title: 'Correzioni',
        blocks: [
          {
            type: 'list',
            items: [
              'Risolto un problema per cui le impostazioni della dashboard apparivano modificabili per i membri del team senza permessi di amministratore.',
              'Risolto un problema per cui la ricerca nei filtri smetteva di funzionare dopo aver selezionato più valori.',
            ],
          },
        ],
      },
      {
        id: 'v132-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: ["Vari miglioramenti minori all'interfaccia per un'esperienza più curata."],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.3.1',
      releasedAt: '2026-01-11',
      title: 'Collaborazione in team e rafforzamento della sicurezza',
      summary:
        "Invita i membri del team a collaborare sulle tue dashboard con accesso basato sui ruoli. Questa versione rafforza anche la sicurezza dell'account, migliora l'isolamento della privacy e permette di modificare il dominio della dashboard.",
    },
    sections: [
      {
        id: 'v131-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'Invita i membri del team alla tua dashboard come Visualizzatore, Editore o Amministratore, con permessi basati sui ruoli per collaborare in sicurezza.',
              'I filtri ora supportano la logica OR, permettendoti di selezionare più valori in un singolo filtro (ad esempio, più pagine o paesi).',
              'Ora puoi modificare il dominio della dashboard dalle impostazioni. Il Site ID e lo script di tracciamento rimangono invariati, quindi non servono modifiche al codice.',
            ],
          },
        ],
      },
      {
        id: 'v131-security',
        title: 'Sicurezza',
        blocks: [
          {
            type: 'list',
            items: [
              'La modifica della password ora invalida tutte le altre sessioni attive.',
              'Il ripristino della password ora disconnette tutte le sessioni esistenti per una maggiore protezione.',
            ],
          },
        ],
      },
      {
        id: 'v131-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'Migliorate le protezioni della privacy per isolare meglio i dati dei visitatori tra siti diversi.',
              'Corretta la spaziatura del layout nella lista di monitoraggio uptime su schermi più grandi.',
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
      title: 'Monitoraggio Uptime e SSL, User Journey più chiari',
      summary:
        'Betterlytics ora ti aiuta a monitorare l’uptime dei tuoi siti web e lo stato dei certificati SSL, con avvisi in caso di downtime o scadenza. Questa release rende inoltre le User Journey più facili da esplorare e migliora l’accuratezza delle analisi.',
    },
    sections: [
      {
        id: 'v130-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'È ora disponibile il monitoraggio dell’uptime dei siti web. Tieni traccia di uptime, latenza ed eventi critici e ricevi notifiche quando qualcosa non funziona.',
              'Il monitoraggio dei certificati SSL è incluso nell’uptime monitoring, con avvisi prima della scadenza o in caso di certificati non validi.',
              'I percorsi delle User Journey possono ora essere bloccati nel diagramma Sankey, rendendo più semplice seguire e analizzare specifici flussi utente anche in journey complesse.',
            ],
          },
        ],
      },
      {
        id: 'v130-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'I diagrammi Sankey delle User Journey sono stati ulteriormente rifiniti dal punto di vista visivo per ridurre il disordine e rendere i percorsi più leggibili.',
              'Durante la creazione dei funnel vengono ora suggeriti set di valori dei filtri più completi, per costruire funnel accurati più velocemente.',
              'I report su browser e dispositivi sono stati migliorati con icone più riconoscibili.',
              'La pagina dei prezzi include ora una tabella di confronto più chiara per comprendere meglio le differenze tra i piani.',
            ],
          },
        ],
      },
      {
        id: 'v130-fixes',
        title: 'Correzioni',
        blocks: [
          {
            type: 'list',
            items: [
              'Risolto un problema in cui alcune metriche delle campagne erano etichettate in modo errato.',
              'Migliorati lo scorrimento e le prestazioni della tabella degli eventi.',
            ],
          },
        ],
      },
      {
        id: 'v130-maintenance',
        title: 'Manutenzione',
        blocks: [
          {
            type: 'list',
            items: [
              'Aggiornamenti generali di sicurezza e delle dipendenze per mantenere Betterlytics stabile e sicuro.',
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
      title: 'Filtri salvati, filtro per hostname e miglioramenti a User Journey',
      summary:
        'Salva le tue combinazioni di filtri preferite per un accesso rapido, filtra le analisi per hostname per configurazioni multi-sottodominio, e User Journey riceve gli ultimi ritocchi per diagrammi più fluidi.',
    },
    sections: [
      {
        id: 'v129-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'Ora puoi salvare combinazioni di filtri e applicarle rapidamente in seguito, perfetto per le visualizzazioni più utilizzate o configurazioni complesse.',
              'Il filtro per hostname è disponibile! Se hai più sottodomini che puntano alla stessa dashboard, puoi filtrare le analisi per hostname per vedere i dati di sottodomini specifici.',
            ],
          },
        ],
      },
      {
        id: 'v129-improvements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'User Journey ha ricevuto gli ultimi ritocchi. I diagrammi di grandi dimensioni ora scorrono più fluidamente e sono più facili da seguire.',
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
      title: 'User Journey ridisegnato, clonazione dei funnel e miglioramenti all’affidabilità della piattaforma',
      summary:
        'User Journey riceve un completo aggiornamento visivo, i funnel ora possono essere clonati e i miglioramenti in affidabilità e precisione dei dati migliorano l’esperienza utente.',
    },
    sections: [
      {
        id: 'v128-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'La visualizzazione di User Journey è stata ridisegnata con un’interfaccia moderna che rende più semplice comprendere come i visitatori navigano sul tuo sito.',
              'Ora puoi clonare i funnel esistenti per creare rapidamente varianti o testare diverse configurazioni senza dover ripartire da zero.',
            ],
          },
        ],
      },
      {
        id: 'v128-security',
        title: 'Sicurezza',
        blocks: [
          {
            type: 'list',
            items: [
              'Next.js e React sono stati aggiornati per correggere vulnerabilità di sicurezza recentemente divulgate e proteggere i tuoi dati e account.',
            ],
          },
        ],
      },
      {
        id: 'v128-improvements-and-fixes',
        title: 'Miglioramenti e correzioni',
        blocks: [
          {
            type: 'list',
            items: [
              'La precisione dei dati di User Journey è stata migliorata per offrire informazioni più affidabili sui percorsi dei visitatori.',
              'I colori della mappa geografica e della heatmap settimanale sono stati aggiornati per evidenziare meglio le differenze nel numero di visitatori.',
              'Risolto un problema che impediva il cambio della password per gli account che utilizzano accesso tramite email e password.',
              'Le modifiche alle impostazioni richiedono ora il clic su "Salva" prima di essere applicate, evitando cambiamenti accidentali.',
              'Corretto un bug per cui i tooltip dell’intervallo di confronto mostravano date errate.',
              'Risolto un problema che poteva impedire il corretto rendering dei grafici a causa delle annotazioni.',
              'Introdotto un nuovo endpoint di tracciamento /event con una semantica più chiara e un migliore allineamento alla nostra architettura privacy-first. Le integrazioni esistenti basate su /track continuano a funzionare senza modifiche.',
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
      title: 'Annotazioni dei grafici, visualizzazione centrata sulle campagne e rafforzamento della sicurezza',
      summary:
        "La pagina delle campagne ora si concentra sulle campagne UTM nominate, i grafici principali supportano le annotazioni, l'autenticazione è stata rafforzata e diverse correzioni migliorano precisione e sicurezza.",
    },
    sections: [
      {
        id: 'v127-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'La pagina delle campagne è stata completamente ricostruita per concentrarsi sulle campagne UTM nominate, offrendo informazioni più chiare e significative rispetto alla visualizzazione aggregata precedente.',
              'Ora puoi aggiungere annotazioni ai grafici principali per evidenziare eventi importanti, rilasci o variazioni del traffico.',
              'La cancellazione di una dashboard include ora un breve conto alla rovescia di sicurezza per evitare rimozioni accidentali.',
            ],
          },
        ],
      },
      {
        id: 'v127-security-auth',
        title: 'Sicurezza & Autenticazione',
        blocks: [
          {
            type: 'list',
            items: [
              "L'autenticazione è stata rafforzata, migliorando l'integrità della sessione e la protezione complessiva.",
              "Vulnerabilità recente di React Server Components (CVE-2025-66478) corretta aggiornando all'ultima versione sicura di Next.js.",
            ],
          },
        ],
      },
      {
        id: 'v127-improvements-and-fixes',
        title: 'Miglioramenti & Correzioni',
        blocks: [
          {
            type: 'list',
            items: [
              'Risolta una race condition che poteva generare abbonamenti duplicati durante la creazione di nuovi account.',
              "Corrette le metriche pagine-per-sessione nella vista Pages, ora rispecchiano correttamente l'utilizzo effettivo.",
              "La verifica dell'account fornisce ora feedback più chiari durante il processo di verifica.",
              'Il layout del popup del changelog è ora ottimizzato per schermi piccoli, migliorando la leggibilità sui dispositivi mobili.',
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
      title: 'Funnel Ridisegnati e Mappe Più Intelligenti',
      summary:
        'I funnel sono stati completamente ridisegnati con visualizzazioni migliorate. Le interazioni sulla mappa mondiale includono ora funzionalità di confronto e tooltip più chiari. Questa versione include anche correzioni di bug e traduzioni aggiornate.',
    },
    sections: [
      {
        id: 'v126-new-features',
        title: 'Nuove Funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'La pagina dei funnel ha un layout completamente nuovo, visivo e più intuitivo da usare.',
              'La mappa mondiale ora supporta confronti tra periodi diversi.',
              'I tooltip sulla mappa mondiale forniscono informazioni più chiare e prestazioni migliorate.',
            ],
          },
        ],
      },
      {
        id: 'v126-enhancements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: ['Aggiunte traduzioni mancanti per offrire un’esperienza più uniforme a tutti gli utenti.'],
          },
        ],
      },
      {
        id: 'v126-bug-fixes',
        title: 'Correzioni di Bug',
        blocks: [
          {
            type: 'list',
            items: [
              'Risolte notifiche duplicate quando si superano i limiti del piano.',
              'Risolti problemi di caricamento quando si selezionano intervalli di date futuri.',
            ],
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.5',
      releasedAt: '2025-11-23',
      title: '',
      summary: '',
    },
    sections: [
      {
        id: 'v125-new-features',
        title: 'Nuove funzionalità',
        blocks: [
          {
            type: 'list',
            items: [
              'Confronta i periodi direttamente nella visualizzazione della mappa del mondo.',
              'Blocca gli eventi da indirizzi IP specifici per evitare traffico distorto o indesiderato (ad esempio le tue visite).',
              'Rifiuta automaticamente gli eventi da domini che non corrispondono al dominio della dashboard.',
            ],
          },
        ],
      },
      {
        id: 'v125-enhancements',
        title: 'Miglioramenti',
        blocks: [
          {
            type: 'list',
            items: [
              'Le etichette dei Core Web Vitals sono state affinate per una comprensione più chiara.',
              'L’Antartide viene nascosta dalla mappa del mondo a meno che non ci siano dati di visitatori.',
              'Aggiunto un pulsante "Segnala un bug" direttamente nell’app per inviare feedback rapidi.',
              'Aggiunti favicon ai domini della dashboard.',
            ],
          },
        ],
      },
      {
        id: 'v125-bug-fixes',
        title: 'Correzioni di bug',
        blocks: [
          {
            type: 'list',
            items: [
              'Risolto un problema che causava il mancato caricamento della pagina Core Web Vitals.',
              'Risolti i problemi legati all’ora legale che influenzavano le analisi visualizzate.',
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
      title: 'Workspace Demo Live & Landing Page Aggiornata',
      summary:
        'Questo aggiornamento introduce un nuovo workspace demo interattivo, una landing page ridisegnata e un monitoraggio delle performance migliorato per mantenere i dashboard veloci e affidabili.',
    },
    sections: [
      {
        id: 'v124-live-demo-workspace',
        title: 'Workspace Demo Live',
        blocks: [
          {
            type: 'text',
            body: 'Ora puoi esplorare Betterlytics tramite un workspace demo completamente interattivo.',
          },
          {
            type: 'list',
            items: [
              'Esplora dashboard, funnel e tabelle con dati di esempio precompilati',
              'Testa filtri, suddivisioni e confronti senza toccare i dati di produzione',
              'Condividi la demo con i colleghi per mostrare le capacità della piattaforma',
            ],
          },
        ],
      },
      {
        id: 'v124-redesigned-landing-page',
        title: 'Landing Page Ridisegnata',
        blocks: [
          {
            type: 'text',
            body: 'Il sito pubblico è stato aggiornato con messaggi più chiari, nuovi elementi visivi e una navigazione migliorata per aiutare i visitatori a capire meglio cosa offre Betterlytics.',
          },
          {
            type: 'list',
            items: [
              'Testi aggiornati che evidenziano funzionalità chiave come analytics, funnel e session replay',
              'Nuovi screenshot che riflettono il prodotto attuale anche in visualizzazione mobile',
            ],
          },
        ],
      },
      {
        id: 'v124-performance-monitoring',
        title: 'Monitoraggio delle Performance Migliorato',
        blocks: [
          {
            type: 'text',
            body: 'Abbiamo rafforzato la telemetria interna della piattaforma per rilevare i rallentamenti prima e mantenere i dashboard reattivi.',
          },
          {
            type: 'list',
            items: [
              'Identificazione più rapida dei problemi che influiscono sui tempi di query o di caricamento',
              'Maggiori informazioni sul comportamento degli ambienti per un’esperienza più stabile',
              'Una base più solida per ulteriori miglioramenti delle performance',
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
      title: 'Ricerca più Intelligente, Filtri più Chiari & Miglioramenti di Stabilità',
      summary:
        'Questo aggiornamento introduce ricerca e filtraggio migliorati, visualizzazioni più informative, session replay più affidabile e diversi miglioramenti di stabilità e UX.',
    },
    sections: [
      {
        id: 'v123-search-filters',
        title: 'Ricerca & Filtri Migliorati',
        blocks: [
          {
            type: 'text',
            body: 'La ricerca e i filtri ora scalano meglio con grandi dataset, rendendo più semplice trovare le informazioni necessarie.',
          },
          {
            type: 'list',
            items: [
              'Opzioni di ricerca avanzate per scoprire rapidamente eventi, pagine e proprietà importanti',
              'Dashboard panoramiche più reattive con limiti adeguati per workspace di grandi dimensioni',
              'Le impostazioni dei filtri sono ora riflesse nell’URL, rendendo facile salvare e condividere le viste filtrate',
              'Correzioni nella selezione dei filtri e nelle tabelle gerarchiche per divisioni più affidabili',
            ],
          },
        ],
      },
      {
        id: 'v123-visual-context',
        title: 'Maggiore Contesto nelle Visualizzazioni',
        blocks: [
          {
            type: 'text',
            body: 'Diversi componenti visivi mostrano ora dettagli aggiuntivi per interpretare i trend più rapidamente e con meno clic.',
          },
          {
            type: 'list',
            items: [
              'Dettagli dispositivi espandibili con browser e piattaforme specifici',
              'Heatmap settimanali con tooltip che mostrano conteggi e orari precisi',
              'Riepiloghi "Nessuna modifica" per evidenziare chiaramente i periodi di confronto stabili',
            ],
          },
        ],
      },
      {
        id: 'v123-session-replay',
        title: 'Miglioramenti del Session Replay',
        blocks: [
          {
            type: 'text',
            body: 'I session replay sono ora più affidabili e accurati, permettendoti di rivedere con sicurezza le interazioni degli utenti senza perdere eventi chiave.',
          },
          {
            type: 'list',
            items: [
              'Registrazioni più affidabili e precise delle interazioni degli utenti',
              'Riproduzione delle sessioni migliorata per catturare correttamente le azioni importanti',
            ],
          },
        ],
      },
      {
        id: 'v123-timezone-alignment',
        title: 'Allineamento dei Dashboard alla Timezone',
        blocks: [
          {
            type: 'text',
            body: 'I dashboard ora mostrano l’orario locale di ciascun utente per una reportistica più intuitiva.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.2',
      releasedAt: '2025-10-20',
      title: 'Session Replay Privacy-First & Dashboard più Veloci',
      summary:
        'Questa versione introduce session replay anonimizzato, miglioramenti delle performance dei dashboard e traduzioni aggiornate per un’esperienza globale più fluida.',
    },
    sections: [
      {
        id: 'v122-session-replay',
        title: 'Session Replay Privacy-First',
        blocks: [
          {
            type: 'text',
            body: 'Il session replay è ora disponibile e mostra registrazioni anonimizzate di come i visitatori interagiscono con il tuo sito. Le informazioni sensibili come testo, campi dei moduli e immagini vengono automaticamente mascherate per proteggere la privacy.',
          },
          {
            type: 'list',
            items: [
              'Comprendere dove gli utenti esitano, scorrono o abbandonano la pagina',
              'Individuare segnali di frustrazione come i rage click',
              'Condividere le registrazioni con il team senza esporre dati personali',
            ],
          },
        ],
      },
      {
        id: 'v122-faster-dashboards',
        title: 'Dashboard più Veloci e Fluidi',
        blocks: [
          {
            type: 'text',
            body: 'Abbiamo ridotto i rendering non necessari nelle viste principali, rendendo i dashboard più reattivi, specialmente nei workspace più grandi. Navigare tra i report e applicare filtri ora è più veloce.',
          },
        ],
      },
      {
        id: 'v122-translation-improvements',
        title: 'Miglioramenti nelle Traduzioni',
        blocks: [
          {
            type: 'text',
            body: 'Le traduzioni mancanti e le incoerenze nel testo sono state aggiornate, offrendo un’esperienza più uniforme e rifinita per i team internazionali.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.2.1',
      releasedAt: '2025-09-22',
      title: 'Intervalli Temporali Più Intelligenti & Metriche Panoramiche più Accurate',
      summary:
        'Questa versione aggiunge intervalli temporali e di confronto più ricchi, corregge incongruenze nelle metriche panoramiche e migliora l’accessibilità e l’usabilità su mobile.',
    },
    sections: [
      {
        id: 'v121-time-comparison',
        title: 'Intervalli Temporali & Confronto Più Intelligenti',
        blocks: [
          {
            type: 'text',
            body: 'I controlli degli intervalli temporali offrono ora più opzioni preimpostate e scelte di confronto più chiare, aiutandoti a rispondere più velocemente alle domande comuni di report.',
          },
          {
            type: 'list',
            items: [
              'Passa rapidamente a intervalli come ultime 24 ore, ultimi 7 giorni, ultimi 14 giorni o ultimo trimestre',
              'Confronta le performance con il periodo precedente o con l’anno scorso, con l’opzione di allineare i giorni della settimana',
              'I selettori di intervallo e confronto sono ora separati per maggiore chiarezza e controllo',
            ],
          },
        ],
      },
      {
        id: 'v121-overview-metrics',
        title: 'Metriche Panoramiche più Accurate',
        blocks: [
          {
            type: 'text',
            body: 'Alcuni miglioramenti garantiscono report più affidabili nella pagina panoramica.',
          },
          {
            type: 'list',
            items: [
              'I valori delle schede di riepilogo sono ora completamente sincronizzati con grafici e tabelle sottostanti',
              'Il conteggio delle visualizzazioni di pagina è stato migliorato per evitare che le schede inattive aumentino i totali',
            ],
          },
        ],
      },
      {
        id: 'v121-accessibility',
        title: 'Migliorata Accessibilità & Usabilità Mobile',
        blocks: [
          {
            type: 'text',
            body: 'Abbiamo continuato a migliorare l’usabilità generale di Betterlytics, soprattutto per il login e per i team che lavorano su schermi più piccoli.',
          },
          {
            type: 'list',
            items: [
              'I form di login funzionano meglio con la navigazione da tastiera e le tecnologie assistive',
              'I layout mobile sono stati migliorati per facilitare l’interazione con dashboard e controlli su schermi piccoli',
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
      title: 'Heatmap Settimanale, Nuova UI & Core Web Vitals',
      summary:
        'Questo aggiornamento introduce un completo redesign del sito Betterlytics, un heatmap settimanale di engagement, metriche aggiornate nella panoramica, onboarding guidato per i nuovi workspace e monitoraggio dei Core Web Vitals con dati reali.',
    },
    sections: [
      {
        id: 'v120-redesign',
        title: 'Redesign Completo del Sito e dei Dashboard',
        blocks: [
          {
            type: 'text',
            body: 'L’intero sito e tutti i dashboard sono stati aggiornati con un tema visivo rinnovato, colori uniformi, tipografia coerente e layout migliorato. Navigazione, tabelle, grafici, dialog e tooltip sono stati perfezionati per un’esperienza più pulita e intuitiva su desktop e mobile.',
          },
        ],
      },
      {
        id: 'v120-weekly-heatmap',
        title: 'Heatmap Settimanale di Engagement',
        blocks: [
          {
            type: 'text',
            body: 'La pagina panoramica ora include una heatmap settimanale che mostra i pattern di traffico per giorno e ora. Individua rapidamente i periodi di picco, le ore più tranquille e eventuali picchi insoliti di attività.',
          },
        ],
      },
      {
        id: 'v120-overview-context',
        title: 'Maggiore Contesto nei Grafici Panoramici',
        blocks: [
          {
            type: 'text',
            body: 'Sono state aggiunte due nuove schede metriche al grafico panoramico: numero totale di sessioni e durata media delle visite. Questo aiuta a collegare le tendenze del traffico con il tempo effettivo trascorso dagli utenti sul sito.',
          },
        ],
      },
      {
        id: 'v120-sparkline-trends',
        title: 'Trend Sparkline più Dettagliati',
        blocks: [
          {
            type: 'text',
            body: 'Le sparklines nelle schede di riepilogo supportano intervalli temporali più dettagliati, offrendo una visione più chiara di come le metriche si muovono nel range selezionato. Picchi o cali temporanei sono più facili da individuare senza aprire un report completo.',
          },
        ],
      },
      {
        id: 'v120-guided-onboarding',
        title: 'Onboarding Guidato per Nuovi Utenti',
        blocks: [
          {
            type: 'text',
            body: 'I nuovi account ricevono ora un onboarding passo-passo che copre l’aggiunta dello script di tracking e l’esplorazione dei dashboard principali, rendendo la configurazione più rapida e semplice.',
          },
        ],
      },
      {
        id: 'v120-core-web-vitals',
        title: 'Core Web Vitals dai Veri Utenti',
        blocks: [
          {
            type: 'text',
            body: 'Betterlytics ora cattura i Core Web Vitals direttamente dalle sessioni dei visitatori reali, offrendo una visione accurata delle performance del sito. Usa queste metriche per identificare e correggere regressioni prima che influenzino le conversioni.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.1.1',
      releasedAt: '2025-08-24',
      title: 'Monitoraggio Link Esterni, Intervalli Temporali Rapidi & Localizzazione Italiana',
      summary:
        'Ora puoi monitorare i clic sui link esterni, usare nuove scorciatoie per intervalli temporali rapidi e accedere a Betterlytics in italiano.',
    },
    sections: [
      {
        id: 'v111-outbound-links',
        title: 'Monitoraggio Link Esterni',
        blocks: [
          {
            type: 'text',
            body: 'Il monitoraggio dei link esterni è ora disponibile e mostra quali destinazioni esterne ricevono più interazioni. Questo ti aiuta a valutare le performance delle CTA verso partner, documentazione o altri siti esterni.',
          },
        ],
      },
      {
        id: 'v111-time-range-shortcuts',
        title: 'Scorciatoie per Intervalli Temporali Rapidi',
        blocks: [
          {
            type: 'text',
            body: 'Il selettore degli intervalli temporali include ora più opzioni rapide e intervalli dettagliati, rendendo più facile passare a finestre di report comuni o analizzare i trend senza selezione manuale delle date.',
          },
        ],
      },
      {
        id: 'v111-italian-localization',
        title: 'Localizzazione Italiana',
        blocks: [
          {
            type: 'text',
            body: 'Il dashboard è ora disponibile in italiano, offrendo un’esperienza più naturale per i team di lingua italiana in navigazione, report e impostazioni.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.1.0',
      releasedAt: '2025-08-15',
      title: 'Dashboard Localizzate, Mappe Intelligenti & Confronti Più Ricchi',
      summary:
        'I dashboard sono ora disponibili in più lingue, la mappa mondiale è più intuitiva da esplorare e i valori di confronto appaiono in più grafici e indicatori di progresso.',
    },
    sections: [
      {
        id: 'v110-dashboard-localization',
        title: 'Localizzazione dei Dashboard',
        blocks: [
          {
            type: 'text',
            body: 'Tutte le principali pagine dei dashboard sono ora localizzate, permettendo ai team di navigare, leggere etichette e visualizzare metriche nella lingua preferita.',
          },
        ],
      },
      {
        id: 'v110-world-map',
        title: 'Interazioni Migliorate sulla Mappa Mondiale',
        blocks: [
          {
            type: 'text',
            body: 'La mappa mondiale è stata perfezionata per rendere più semplice passare il mouse, selezionare e confrontare le regioni. Le aree più piccole o dense reagiscono in modo più fluido e i raggruppamenti regionali sono più chiari a colpo d’occhio.',
          },
        ],
      },
      {
        id: 'v110-comparison-values',
        title: 'Valori di Confronto Espansi',
        blocks: [
          {
            type: 'text',
            body: 'Più grafici e barre di progresso ora includono tooltip con valori di confronto, rendendo più facile vedere come le performance attuali si confrontano con il riferimento senza cambiare vista.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.2',
      releasedAt: '2025-08-13',
      title: 'Miglioramenti Mappa Mondiale & Tracciamento Eventi Più Preciso',
      summary:
        'Questo aggiornamento migliora la chiarezza della visualizzazione della mappa mondiale e introduce una normalizzazione intelligente degli URL per report sugli eventi più accurati.',
    },
    sections: [
      {
        id: 'v102-world-map',
        title: 'Miglioramenti della Mappa Mondiale',
        blocks: [
          {
            type: 'text',
            body: 'La mappa mondiale è stata aggiornata con elementi visivi più chiari e bandiere dei paesi, rendendo più facile capire da dove proviene il traffico. Contrasto e icone sono stati migliorati per una migliore leggibilità.',
          },
        ],
      },
      {
        id: 'v102-cleaner-urls',
        title: 'URL Eventi più Puliti',
        blocks: [
          {
            type: 'text',
            body: 'Gli URL degli eventi vengono ora normalizzati automaticamente, rimuovendo variazioni come barre finali o "www", così il traffico simile viene raggruppato correttamente per report coerenti.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.1',
      releasedAt: '2025-08-11',
      title: 'Accesso Social, Funnel & Avatar Gravatar',
      summary:
        'Questo aggiornamento introduce l’accesso tramite Google e GitHub, nuove analisi funnel per monitorare le perdite e avatar opzionali basati su Gravatar per i workspace.',
    },
    sections: [
      {
        id: 'v101-social-login',
        title: 'Accesso con Google & GitHub',
        blocks: [
          {
            type: 'text',
            body: 'Gli utenti possono ora accedere tramite Google o GitHub per semplificare l’onboarding e velocizzare la registrazione.',
          },
        ],
      },
      {
        id: 'v101-funnels',
        title: 'Funnel per Analisi dei Drop-Off',
        blocks: [
          {
            type: 'text',
            body: 'I funnel sono ora disponibili, permettendo di visualizzare come gli utenti si muovono attraverso percorsi multi-step e dove abbandonano. Usali per ottimizzare i flussi di iscrizione, onboarding e altre conversioni chiave.',
          },
        ],
      },
      {
        id: 'v101-gravatar',
        title: 'Avatar Gravatar',
        blocks: [
          {
            type: 'text',
            body: 'Gli utenti possono ora abilitare immagini del profilo basate su Gravatar, offrendo avatar semplici e riconoscibili senza necessità di caricamento.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v1.0.0',
      releasedAt: '2025-08-01',
      title: 'Betterlytics 1.0 + Autenticazione a Due Fattori',
      summary:
        'La prima versione stabile di Betterlytics introduce un’esperienza analitica affidabile insieme all’autenticazione a due fattori (TOTP) opzionale per una maggiore sicurezza dell’account.',
    },
    sections: [
      {
        id: 'v100-launch',
        title: 'Betterlytics 1.0',
        blocks: [
          {
            type: 'text',
            body: 'La versione 1.0 segna la prima release stabile di Betterlytics, raggruppando l’esperienza principale del dashboard in un prodotto pronto per la produzione per team che privilegiano analytics rispettosi della privacy.',
          },
        ],
      },
      {
        id: 'v100-totp',
        title: 'Autenticazione a Due Fattori (TOTP)',
        blocks: [
          {
            type: 'text',
            body: 'Gli utenti possono ora abilitare password monouso temporizzate (TOTP) per i loro account, aggiungendo un ulteriore livello di sicurezza oltre alla password. Qualsiasi app di autenticazione standard può essere utilizzata.',
          },
        ],
      },
    ],
  },
  {
    metadata: {
      version: 'v0.1.0',
      releasedAt: '2025-04-25',
      title: 'Fondamenti Iniziali di Betterlytics',
      summary:
        'Abbiamo iniziato a costruire Betterlytics con focus su analytics rispettosi della privacy, un dashboard intuitivo e una pipeline di eventi veloce e affidabile.',
    },
    sections: [
      {
        id: 'v010-project-kickoff',
        title: 'Avvio del Progetto',
        blocks: [
          {
            type: 'text',
            body: 'Lo sviluppo è iniziato con un piccolo prototipo interno che combinava una pipeline di eventi, un dashboard iniziale e i primi esperimenti di visualizzazione. Sin dal primo giorno l’obiettivo era rendere le analytics affidabili, azionabili e conformi al GDPR.',
          },
        ],
      },
      {
        id: 'v010-performance-architecture',
        title: 'Architettura Orientata alle Prestazioni',
        blocks: [
          {
            type: 'text',
            body: 'Diversamente da molte piattaforme open-source di analytics in JavaScript o linguaggi simili, abbiamo dato priorità a velocità e scalabilità. Le prime decisioni includevano l’uso di Rust per calcoli efficienti e ClickHouse per storage ad alte prestazioni.',
          },
        ],
      },
      {
        id: 'v010-foundations',
        title: 'Fondamenti, Non Funzionalità',
        blocks: [
          {
            type: 'text',
            body: 'In questo periodo pre-1.0 il focus era sulla costruzione dell’architettura di base invece che sulle funzionalità pubbliche: progettare lo storage, modellare i dati e ottimizzare le query prima di aprire l’accesso a più persone.',
          },
        ],
      },
    ],
  },
] as const;
