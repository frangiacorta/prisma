# Prisma 230 · Movimento Fluoddity

[Apri Prisma](https://frangiacorta.github.io/prisma/?v=230) · [Guarda il passaggio da punti a superficie](https://frangiacorta.github.io/prisma/previews/fluoddity-208.mp4) · [Scarica il progetto modificabile](https://frangiacorta.github.io/prisma/previews/fluoddity-208.prisma.json)

[Misure della 230](VERIFICA-230.md) · [Dati 230](risultati-230.json)

[Verifica della 229](VERIFICA-229.md) · [Dati dei confronti](risultati-229.json)

## Come provarlo

Dalla Libreria apri **Ultime creazioni → Corteccia · Fluoddity**. Il filmato è uno studio di sei secondi con 136.000 granelli. Il progetto riprende la stessa regola e le animazioni principali. Puoi usarle anche sulla tua scena.

1. Parti dalla sfera, oppure apri una tua creazione. Premi **Fluoddity → Attiva** e scegli una regola. Con **Influenza** a zero il calcolo si mette in pausa e resta la scena originaria. In **Forma** regola quanto i punti seguono la sagoma. Per conservare un cubo ben leggibile alza **Adesione**. Per liberare i granelli, abbassala.
2. Cambia **Superficie ↔ granelli**, il numero e il diametro. I pulsanti Punti, Sfere, Fili e Volume cambiano i parametri della scena. Puoi sovrapporre fili e fumo al risultato, aprire un taglio, cambiare palette e spostare la luce.
3. In **Moto** modifica il vincolo alla superficie, la fisica dei sensori e i confini. In **Scena** trovi i controlli condivisi con la composizione. In **Regola** puoi mutare i coefficienti, selezionare una particella e scambiare codici SIM7. Le varianti si calcolano una alla volta. Alla chiusura riprende la riproduzione precedente.
4. **Flow** continua dalla scena dell’editor. Nel Playground scegli il banco prima di modificare i parametri. Puoi assegnare i controlli disponibili della simulazione e i normali controlli Prisma. L’audio modifica anche spinta, sensibilità e lunghezza delle scie.
5. Con **Congela** fermi la simulazione e mantieni regolabili geometria, camera e materiale. Il progetto salva il seme, i parametri e il passo. Le operazioni in virgola mobile, il ritmo degli aggiornamenti e gli ingressi dal vivo possono cambiare il risultato quando lo riapri. Registra il mix per conservare una performance precisa.

## Dove avviene il calcolo

La simulazione gira nel contesto WebGL2 di ciascun banco. Il file `fluoddity-core.js` contiene il codice GLSL del progetto originale per Fourier, regole, simmetria, mutazioni, riflessioni e comportamento delle particelle, con conversioni numeriche esplicite per GLSL ES. `colony-kernels.js` lo esegue con le 151 regole di [Fluoddity3D](https://github.com/aphid91/Fluoddity3D/tree/3d0ab24630c56c3e7c65267ea7637c7646c48d78). WebGL2 non espone i compute shader OpenGL 4.5, i buffer SSBO e le somme atomiche NVIDIA usate dal programma desktop. Due coppie di texture contengono posizioni e velocità. Le scie usano un campo tridimensionale con deposito additivo. La deposizione, le condizioni iniziali, i campionamenti e le collisioni sono adattati a WebGL2. La riproduzione può differire dall'originale.

Il renderer di Prisma usa le coordinate come ingresso della geometria. La superficie in movimento deriva dalla densità dei campioni e può arrotondare i dettagli più piccoli. I veli usano un campo interpolato per mantenere connesse le facce. Le radici dei filamenti restano sulla superficie e le punte seguono il campo. Il volume segue il percorso di Prisma. Il vecchio endpoint `/frame` è stato rimosso.

Le scie richiedono WebGL2 con EXT_color_buffer_float. La griglia 256³ costa otto volte la memoria della 128³. In anteprima il numero di punti disegnati può essere ridotto. Il ritorno morbido raccorda posizione, velocità e colore dal 65% del ciclo. Andata e ritorno usa una memoria temporanea fino a 128 MiB per banco e interpola i campioni nelle scene lunghe. Evoluzione libera non garantisce il raccordo.

## Luce OptiX facoltativa

Questo passaggio richiede una GPU NVIDIA compatibile, il driver, Git, uv e Python. In Windows esegui **Avvia-Prisma-RTX.cmd** dalla cartella legion e lascia la finestra aperta. Al primo avvio lo script prepara le dipendenze in locale. Prima di ogni avvio controlla se Prisma RTX risponde già sulla porta 8247. In quel caso si chiude solo la seconda finestra. Se il processo termina con un errore, anche con codice Windows negativo, mostra l’ora e il codice e riprova dopo tre secondi. Il limite è di cinque riavvii per finestra. Per fermarlo volontariamente premi Ctrl+C e conferma, oppure chiudi la finestra. Chiudendo soltanto il processo Python il programma potrebbe ripartire.

Attiva **Luce → Luce OptiX** solo se vuoi il calcolo aggiuntivo. Su richiesta di Chrome consenti la connessione locale. Il servizio riceve i vertici della geometria e calcola una mappa di luce 640 × 640 con CUDA e OptiX. La luce viene campionata dai materiali al rientro. È una stima proiettata, con limiti sulle superfici sovrapposte. Dal vivo usa fino a 262.144 campioni e una richiesta in corso per banco. L’export attende la mappa del fotogramma e si ferma se manca il servizio richiesto.

Il servizio ascolta su 127.0.0.1:8247. Accetta solo le origini di GitHub Pages, del Site Prisma e degli ambienti locali su 127.0.0.1 alle porte 8242 e 8749. Richieste senza Origin o da altre porte ricevono 403. Per la verifica da PowerShell usa

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:8247/health -Headers @{Origin='http://127.0.0.1:8242'}
```

Il risultato deve indicare versione 2. Il servizio della 207 va sostituito per poter usare OptiX. La simulazione e l’esportazione normale funzionano senza servizio.

## Prove

- In Windows, `python legion/check-launcher.py` verifica 12 scenari con processi di prova e porte locali temporanee. Include gli arresti con codici negativi, Ctrl+C, il limite dei riavvii, la seconda finestra e il passaggio a un altro processo durante l'attesa. Il servizio in uso resta attivo. Richiede Python 3.10 o successivo e curl di Windows.

- `node legion/compatibility.mjs` verifica gli estremi numerici di ogni scena della libreria e confronta i fotogrammi della stessa scena a due impostazioni di Fluoddity in Editor, Playground e Flow. Per un sottoinsieme usa per esempio `node legion/compatibility.mjs reticolo`. Il controllo dei valori da solo non prova una differenza visiva.
- `node legion/motion-check.mjs` modifica il numero di particelle durante 218 fotogrammi e verifica che la simulazione prosegua con lo stesso stato iniziale. I tempi includono una lettura GPU, escludono il disegno finale e non sono i fotogrammi al secondo di Flow.

- `node legion/check.mjs` controlla regole, salvataggi, banchi, assegnazioni, audio e loop.
- Con il servizio acceso, esegui `verify.py` e `quality.py` con il Python di bultra-env per provare 24 cambi di geometria e misurare la risposta alla luce su sfere e fibre.
- `node legion/render-check.mjs` usa Playwright e Google Chrome installati e il servizio locale opzionale per una prova di rendering. Usa una sessione di prova e un server locale su 127.0.0.1:8242. Aggiungi `--rules` per provare le 151 regole e `--large` per includere un milione di particelle su griglia 256³ e quattro milioni su 128³. L'opzione `--rtx` include le due prove di luce locale.

Regole, codice di Fourier e codice del tracciatore derivano dal lavoro di Jesse Gelders, © 2026, [licenza MIT](LICENSE).
