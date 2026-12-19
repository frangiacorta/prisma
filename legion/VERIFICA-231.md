# Prisma 231 sul Legion

[Apri l’editor](https://frangiacorta.github.io/prisma/?v=231) · [Dati dei test](risultati-231.json) · [Versione di confronto](https://github.com/frangiacorta/prisma/commit/4bb16ae716a557ca2901b90ea301ee2994c6294a)

Il reticolo in movimento richiede ancora **604 ms per fotogramma** a 1920 × 1080 nel confronto alternato. A 60 fps il tempo disponibile è 16,67 ms. La nuova anteprima permette di controllare l’animazione a velocità reale dopo aver calcolato i fotogrammi. Durante una performance con musica o comandi live occorre ancora calcolare la nuova geometria.

## Come vedere un estratto

In **Esporta → Video MP4** scegli risoluzione e frequenza, poi in **Anteprima senza compressione** scegli il primo secondo, i primi tre o il loop intero. Premi **Calcola e riproduci**. L’estratto usa gli istanti originali del progetto. Il periodo dell’animazione rimane quello del video intero. Il pulsante di salvataggio nel lettore codifica i fotogrammi già pronti.

Il lettore conserva temporaneamente i dati RGBA a 8 bit nel disco privato del browser, prima della compressione MP4. A 1920 × 1080 e 60 fps servono circa 475 MiB per secondo, 13,90 GiB per 30 secondi. Il lettore li elimina dopo l’uso e recupera le anteprime abbandonate da più di un giorno all’avvio della successiva. Le scene lunghe usano una finestra di fotogrammi in memoria. Sulle GPU compatibili il lettore trasferisce i pixel con WebGPU, altrimenti usa Canvas 2D. Le influenze live seguono le stesse regole dell’esportazione video.

## Calcolo delle scene

Chrome in modalità headless sul Lenovo Legion con RTX 5090 Laptop, WebGL2 tramite ANGLE D3D11. Otto istanti alternati fra 230 e 231, dopo l’avvio, con lettura dei pixel. Il confronto riduce le distorsioni dovute ai diversi regimi della GPU. Due prove grafiche concorrenti hanno prodotto attese anomale e sono escluse. Le variazioni piccole possono dipendere dal carico della macchina.

| Scena a 1920 × 1080 | Mediana 230 | Mediana 231 | Valori di canale diversi su 8 immagini |
|---|---:|---:|---:|
| Reticolo giunzioni | 635,5 ms | 604,0 ms | 0 |
| Membrana in ricircolo | 73,1 ms | 68,9 ms | 3, di 1 su 255 |
| Reticolo luce macro | 9,9 ms | 10,7 ms | 0 |
| Capelli ricci | 27,8 ms | 27,4 ms | 0 |
| Primary Fear | 18,3 ms | 16,3 ms | 0 |
| Cellule madreperlacee | 36,4 ms | 35,0 ms | 0 |

Altri 48 confronti a 480 × 270 hanno dato pixel identici. La prima immagine del reticolo in quel formato è passata da 9,05 a 9,07 secondi. Il costo iniziale rimane sostanzialmente invariato. Il reticolo valuta gli archi adiacenti con tre condizioni esplicite mantenendo lo stesso minimo. La membrana calcola il percorso ottico comune al granello nella fase dei vertici, poi lo riusa su tutta la sua impronta. Le verifiche su opacità, luce, volume, ombre e ritorno alla trasparenza non mostrano differenze fra le due disposizioni delle uscite colore.

## WebGPU sulla geometria del reticolo

Ho catturato lo shader delle intersezioni della 230 e i valori effettivi di tre istanti vicini, a partire dalla fase 1,6 radianti. La traduzione GLSL → SPIR-V → WGSL usa glslang e [Naga WASI](https://www.npmjs.com/package/naga-wasi-cli). Ogni prova esegue il primo gruppo di quattro strati su 2.073.600 raggi, massimo 1.800 passi. La tabella riporta il tempo GPU mediano delle sei esecuzioni per programma, esclusa la lettura. Non include il secondo gruppo, l’illuminazione o la composizione.

| Calcolo WebGPU | Mediana |
|---|---:|
| Diretto con uniformi | 2.246,7 ms |
| Ripresa con elenco dei raggi attivi | 2.209,7 ms |
| Buffer di sola lettura | 2.683,4 ms |
| Buffer e cinque valori nulli fissati in compilazione per quelle tre pose | 711,3 ms |

Sulla profondità del primo strato 60, 57 e 56 pixel cambiano tra presenza e assenza di una superficie rispetto al riferimento WebGL2. La variante specializzata è valida soltanto nelle pose compatibili. Il codice di prova rimane in `legion`. Il motore interattivo continua a usare il programma WebGL2.

## Riproduzione e controlli

Su un secondo di Reticolo giunzioni dalla fase 1,6, a qualità video, il primo test ha impiegato 70,9 s per preparare 60 immagini e ha riprodotto 600 fotogrammi a 56,1 fps medi. Con l’estratto residente sulla GPU, il secondo ha impiegato 72,6 s e ha raggiunto 59,8 fps medi. Il 95° percentile dell’intervallo è 21,2 ms e il massimo 57,7 ms. Nessuna attesa per mancanza di un fotogramma. Il confronto byte per byte tramite digest dei 60 fotogrammi prima e dopo il trasferimento ha dato 60 corrispondenze. Si misura il completamento della coda della GPU, senza misurare fisicamente il monitor. Il lettore finale include anche la pausa dell’editor sottostante e una tolleranza di 2,5 ms sulla cadenza.

Nell’interfaccia finale ho aperto il reticolo, impostato 1920 × 1080 e 60 fps, calcolato il primo secondo e provato pausa, ripresa e schermo intero. Il salvataggio dall’anteprima ha prodotto un MP4 di 1.841.360 byte. Il file contiene 60 fotogrammi e Chrome lo ha decodificato a 1920 × 1080 per 1 secondo. Con Nube luce ho provato anche il loop intero da 2 secondi, l’export MP4 ordinario e l’annullamento. In entrambi i test la cartella delle anteprime era vuota dopo l’uso.

La prova di compatibilità ha esercitato sei scene con Fluoddity in Editor, Flow e Playground. I 61.470 controlli di lettura e scrittura sono verifiche di stato. Il controllo visivo automatico di integrazione usa 192 × 144 e confronta i risultati di due configurazioni della simulazione.

## Ripetere i test

Con Node, Playwright e Google Chrome installati, dalla radice della 231. Per la prova shader copiare la directory dei programmi di verifica nella cartella locale indicata ed eseguire un solo test grafico alla volta.

```powershell
node legion/compare-scenes.mjs ../prisma-230 membrana-ricircolo reticolo-giunzioni reticolo-luce-macro capelli-ricci primary-fear cellule-madreperlacee
node legion/optical-sheet.mjs
node legion/compatibility.mjs '^(reticolo-giunzioni|reticolo-luce-macro|membrana-ricircolo|cellule-madreperlacee|primary-fear|capelli-ricci)$'
node legion/loop-proof.mjs
node legion/reticolo-capture.mjs rec231 ../prisma-230
Copy-Item -Recurse legion/webgpu local/webgpu
Set-Location local/webgpu
npm install --ignore-scripts
node convert.cjs direct
node naga.mjs
node test.mjs
node convert.cjs buffer
node naga.mjs
node test.mjs
node convert.cjs fixed
node naga.mjs
node test.mjs
node split.cjs
node naga.mjs
node split.mjs
```
