# Prisma 230 · Tempi e qualità sul Legion

[Apri Prisma](https://frangiacorta.github.io/prisma/?v=230) · [Dati e tempi dei singoli fotogrammi](risultati-230.json) · [Verifiche della 229](VERIFICA-229.md)

Prove locali con Google Chrome in modalità headless, su RTX 5090 Laptop. Le immagini WebGL2 usano ANGLE con Direct3D 11. Il confronto usa la [229 pubblicata](https://github.com/frangiacorta/prisma/commit/24e690c8c8c157db3db8470265128dd9a16eb78b). I tempi comprendono la lettura dei pixel e variano con il carico della scheda. Non sono una misura degli fps del monitor.

## Dove si guadagna tempo

La crescita di Gray–Scott calcola i due campi sulla GPU in un worker. A partire da 200 iterazioni, quando la trama colora la superficie, il calcolo passa a WebGPU se disponibile. Le simulazioni più brevi, gli adattatori software riconosciuti e i dispositivi senza WebGPU usano il percorso CPU. In caso di errore o attesa oltre quattro secondi interviene il worker CPU.

Con la stessa griglia 64³ ho confrontato cinque sviluppi tra 241 e 1.200 iterazioni. Lo scarto massimo tra i valori di concentrazione e pendenza impacchettati è stato 0,000049 arrotondato per eccesso. Tre fotogrammi a 384 × 216 per preset hanno dato questi risultati.

| Preset | Prima immagine 229 | Prima immagine 230 | Scarto massimo per canale su 255 |
|---|---:|---:|---:|
| Trama reazione | 4,40 s | 0,72 s | 1 |
| Cellule porcellana | 6,51 s | 0,60 s | 1 |
| Venature rame | 3,85 s | 0,26 s | 2 |
| Trama estrusa | 3,93 s | 2,35 s | 0 |

Con WebGPU forzato anche sull'estrusione, lo scarto su alcuni bordi aveva raggiunto 198. Perciò le aperture e le estrusioni, anche animate, conservano il calcolo CPU e una voce di cache separata. Il tempo di Trama estrusa può oscillare con il carico. Entrambe le versioni eseguono lo stesso calcolo.

## Reticolo e scene pesanti

I raggi che hanno già concluso il percorso escono prima. I rimanenti riprendono dallo stato salvato, con il medesimo numero massimo di passi. Il materiale del reticolo in esportazione condivide il programma a strati dell'anteprima, con intermedi a 32 bit. Per la membrana trasparente cambia la disposizione delle uscite colore per evitare una compilazione doppia. Sei confronti della membrana con trasparenza, ombre, riflessi e ritorno allo stato iniziale hanno dato pixel identici tra le due disposizioni.

Tempi mediani di otto fotogrammi alternando la 229 e la 230 nella stessa finestra di test, con entrambe le versioni già preparate. Tra i due formati cambia solo la risoluzione. La qualità dell'anteprima è la stessa per entrambe le versioni.

| Scena | 480 × 270, prima → dopo | 1920 × 1080, prima → dopo |
|---|---:|---:|
| Reticolo giunzioni | 105,2 → 93,0 ms | 669,9 → 629,0 ms |
| Membrana in ricircolo | 11,2 → 10,4 ms | 61,4 → 56,1 ms |
| Reticolo luce macro | 3,1 → 2,8 ms | 10,2 → 11,1 ms |
| Capelli ricci | 15,3 → 13,8 ms | 23,9 → 24,6 ms |
| Primary Fear | 13,0 → 14,4 ms | 20,5 → 19,4 ms |
| Cellule madreperlacee | 13,3 → 14,8 ms | 35,8 → 35,6 ms |

Su 96 coppie di immagini, l'unica scena con differenze è la membrana Full HD. Dieci valori di canale diversi in otto immagini, con uno scarto massimo di 1 su 255. In questa prova la prima immagine della membrana scende da 19,25 a 11,44 s. Il reticolo in anteprima resta lento all'apertura, da 9,56 a 9,86 s.

In un secondo confronto con processi separati e altri test sul PC, 64 fotogrammi su 66 coincidono. Negli altri due cambia un solo livello in tre canali ciascuno. La prima immagine del reticolo nel calcolo finale a 512 × 288 passa da 14,43 a 10,17 s. Il reticolo Full HD in quel giro è peggiorato da 511,5 a 550,5 ms. I dati dei due giri sono separati nel JSON. I 60 fps richiedono 16,7 ms per fotogramma, ancora fuori portata per diverse scene.

A tempo fermo, per un cambio luce a 360 × 240, il reticolo ha impiegato 8,4 ms contro 72,9 con ricalcolo forzato, il frattale 2,7 contro 17,5, le cellule 2,0 contro 7,2. Nessun pixel diverso. Rotazione e spostamento del punto di campionamento hanno invalidato i dati precedenti.

## Come ripetere le prove

Usare Node, Playwright e Google Chrome. La cartella della 229 contiene il codice della build precedente. I due programmi vengono serviti sul solo indirizzo di loopback. Il confronto alterna l'ordine di disegno. Le prove con codice già compilato escludono la preparazione iniziale.

```sh
node legion/growth-compute.mjs
node legion/relight.mjs
node legion/optical-sheet.mjs
node legion/compare-scenes.mjs ../prisma-229 reticolo-giunzioni membrana-ricircolo reticolo-luce-macro capelli-ricci primary-fear cellule-madreperlacee
node legion/compare-scenes.mjs ../prisma-229 --growth trama-estrusa trama-reazione cellule-porcellana venature-rame
```

Nel JSON, `cold` misura in millisecondi la prima immagine del primo formato, `median` il fotogramma successivo mediano, `n` conta i valori di canale diversi e `peak` il loro scarto massimo. `independent` raccoglie i test separati, con `X` per il calcolo finale e `HD` per l'anteprima Full HD. Per le misure di velocità è preferibile ripetere la prova a scheda libera.
