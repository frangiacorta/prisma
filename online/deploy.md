# Prisma su GitHub Pages

GitHub pubblica il codice e l'interfaccia. Un Worker personale con D1 conserva i progetti privati. Nessun dato dell'utente va nel repository pubblico, compresi file JSON della libreria, credenziali o chiavi API. Le sessioni tecniche scadute e i contatori storici di Sites non vengono trasferiti.

## Prima attivazione

Usa un checkout locale, Node 24 e Wrangler 4.92.0. In online/ esegui prima `node --test worker.test.mjs tests/director-api.test.mjs`. Usa una cartella di lavoro privata, mai la cartella da pubblicare.

1. Accedi con `wrangler login` e crea D1 con `wrangler d1 create prisma-private`. Copia wrangler.example.json come wrangler.json e sostituisci il database_id. Tieni wrangler.json fuori da Git.
2. Applica le migrazioni una volta con `wrangler d1 migrations apply prisma-private --remote`, poi `wrangler d1 execute prisma-private --remote --file=0005_account.sql`. Pubblica con `wrangler deploy`. L'accesso resta bloccato finché manca il codice di abbinamento.
3. Genera 32 byte casuali (64 caratteri esadecimali minuscoli) in un gestore password. Salvali nel gestore. Con `wrangler secret put PRISMA_PAIR` inserisci il codice solo nella richiesta protetta. Imposta separatamente `wrangler secret put OPENAI_API_KEY` con la chiave del tuo progetto API. Mai nei file del sito, nella chat o come argomento di comando.
4. Metti solo l'origine HTTPS workers.dev del servizio, senza barra finale, in cloud-config.js. Rigenera la build e pubblica su Pages. Controlla che l'origine corrisponda esattamente al tuo Worker.
5. In /prisma/account.html collega il primo browser, premi Leggi da Sites, conferma nella finestra originale, scarica una copia locale e usa Trasferisci e verifica. Non modificare la libreria durante il passaggio. La verifica confronta ogni progetto, miniatura, versione, eliminazione e preferito e rilegge l'originale prima di attivare la sincronizzazione.
6. Riapri Prisma. Sugli altri dispositivi usa Dispositivi e backup e lo stesso codice di abbinamento. Il browser conserva solo un token revocabile per 30 giorni. I dati locali restano sul dispositivo quando lo scolleghi. In caso di smarrimento cambia PRISMA_PAIR e revoca tutte le sessioni con DELETE FROM prisma_devices nella console privata D1.
7. Verifica dai due browser una modifica in entrambe le direzioni, un preferito e una sessione Regia. La verifica dei metadati della Regia indica solo la presenza della chiave. Non dismettere Sites prima di un test completo. Le modifiche solo locali nell'altro sito vanno prima sincronizzate da quel browser.

L'API richiede l'origine GitHub Pages e un token del dispositivo. L'origine è condivisa con le altre app di frangiacorta.github.io. Usa solo progetti affidabili su quell'origine. In caso di indisponibilità del servizio le modifiche locali restano in attesa. I file locali non salvati come preset non vengono caricati automaticamente.
