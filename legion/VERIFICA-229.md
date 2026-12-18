# Prisma 229 · Verifica sul Legion

[Apri lo Studio](https://frangiacorta.github.io/prisma/?v=229) · [Risultati per comando e per scena](risultati-229.json)

## Per provare il percorso completo

1. Apri una sfera e **Fluoddity → Attiva**. Scegli una regola e alterna Fili e Volume. In Moto alza Vincolo alla superficie e osserva lo scorrimento. Prova con un cubo e modifica la torsione.
2. Dalla stessa composizione apri Flow. In Scena unica usa **Prepara le scene** prima di una performance. Durante la preparazione si ferma il tempo del banco e possono comparire le immagini future. Puoi interrompere il lavoro. Cambiando progetto o direzione possono servire altri programmi grafici.
3. Prova il blocco di un comando col tasto destro, attiva la musica e confrontalo con uno libero. In Playground scegli il banco. Riduci Influenza a zero per sospendere il calcolo. Dopo un periodo di inattività Prisma può liberare la memoria del banco.
4. Su un reticolo già disegnato cambia la luce. Se la geometria, il tempo e il livello di dettaglio sono invariati, Prisma può riusare le intersezioni. Il calcolo completo rimane disponibile per l’esportazione.

## Modifiche per versione

| Versione | Modifica |
|---|---|
| 223 | Patch Legion 01–05, 08, 09 e 11–14 adattate alla 222. Preparazione interrompibile, chiavi stabili in diretta, controlli della colonia nelle automazioni, pausa e riuso. |
| 224 | Densità e velocità della colonia nello spazio, collisione e vincolo alle forme di base, fino a otto luci con il servizio OptiX aggiornato. |
| 225 | Scambio tra crescita e colonia, trasporto di fibre, membrane e fumo. Il modello usa profili e campi volumetrici. Non calcola una collisione esatta per ogni petalo o microfibra. |
| 226 | Pannello nell’ispettore e parametri comuni per la scena. Selezione del banco in diretta. |
| 227 | Riuso delle intersezioni del reticolo e confronto con triangoli e WebGPU. |
| 228 | Modulazione musicale e silenziosa della fisica, blocchi, controllo locale dei piani di Regia. Correzione delle radici dei fili. |
| 229 | Secondo tentativo per l’apertura del contesto WebGL, verifica dei controlli, dati e prove di regressione. |

## Risultati

Misure effettuate durante lo sviluppo, su Chrome con RTX 5090 Laptop. Una rilevazione di pixel non giudica la qualità artistica. I conteggi delle tre prove seguenti non si sommano.

- 701 comandi dell’Editor su scene adatte. Due valori nei tre percorsi Editor, Playground e Flow. In 38 casi almeno un percorso richiedeva una seconda configurazione o un altro fotogramma. In tutti i confronti selezionati cambiano almeno tre pixel di quattro livelli su un canale RGB. Le immagini misurano 156, 320 o 432 px per lato. I controlli discreti possono arrotondare i valori. Per durata, velocità e movimento è stata attivata una rotazione. Il pennello è stato provato su un tratto. Nel JSON i tre risultati di ogni comando seguono l’ordine indicato nel campo order.
- 114 scene a 192 × 144, due configurazioni della colonia per scena e ambiente. Cambiamento misurato in 342 casi. Il giro completo ha usato OpenGL. Otto scene sono state riprovate con Direct3D, incluso il reticolo. Il test separato di 1.158.453 operazioni sul catalogo verifica lettura, scrittura e ripristino, senza misurare l’immagine.
- Chrome con backend predefinito. Editor con 696 verifiche e 1.953 clic. Playground e Flow con 329 verifiche, incluse tastiera, mouse, sequenze e transizioni. Un primo giro ha superato il tempo limite di 10 s tornando da Regia allo Studio. Superate sia la ripetizione mirata sia quella completa. Alcune prove di navigazione sospendono il rendering. Regia, MIDI e periferiche sono simulati nelle prove dei comandi. Nessuna chiamata a pagamento. Forzando OpenGL in campagne concorrenti si è verificata una perdita di contesto. La seconda richiesta di contesto gestisce un rifiuto all’apertura e non garantisce il recupero da qualsiasi guasto del driver.

### Carico, memoria e limiti

- 151 regole di Fluoddity, un milione di particelle su griglia 256³ e quattro milioni su 128³. Le scene hanno completato il rendering. Il risultato non indica 60 fps con questi carichi.
- In una sessione di 900 s con due banchi, 6.799 aggiornamenti per banco e 2.142 risposte del servizio RTX isolato. Zero errori del servizio e zero perdite di contesto. Memoria residente di Chrome da 650 a 938 MiB e del servizio da 1.606 a 1.609 MiB. Dopo una correzione del collegamento del programma grafico, altri 120 s con controllo degli errori WebGL hanno prodotto 942 aggiornamenti per banco e 236 risposte, senza errori. Queste durate non escludono una crescita della memoria su sessioni più lunghe.
- Reticolo a 360 × 240, 6–10 ms per le sole variazioni di luce con geometria in memoria. 28 ms con un nuovo calcolo a dettaglio più alto. Il primo passaggio ha richiesto circa 8 s. La verifica completa delle tre modalità per Reticolo giunzioni ha richiesto 45,49 s su Direct3D. Si tratta di operazioni diverse.
- Due reticoli nella prova a triangoli, zero pixel differenti. Vantaggio insufficiente per attivarla. Il test WebGPU di diffusione del campo sul dispositivo ha richiesto 0,24 ms a 128³ e 1,19 ms a 256³. Rileggere i risultati ha richiesto rispettivamente 13,9 e 101,6 ms. La simulazione integrata usa WebGL2 e tiene i dati sulla GPU. Questi tempi riguardano il solo test di diffusione.
- La luce RTX richiede il servizio locale aggiornato. Le prove hanno usato un’istanza distinta per non interrompere quella in uso. Il modello di luce resta una mappa proiettata con limiti sulle superfici sovrapposte.

## Riproduzione

Dalla radice della build si possono eseguire `node legion/session-check.mjs`, `node legion/check.mjs`, `node legion/compatibility.mjs` e `node legion/render-check.mjs --large --rules`. Le prove grafiche richiedono Chrome e Playwright. I confronti sperimentali sono in `network-benchmark.mjs` e `field-webgpu.mjs` nella stessa directory. I controlli sono una selezione ripetibile, non coprono ogni combinazione contemporanea e ogni durata di una performance.