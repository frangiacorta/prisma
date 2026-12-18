# Prisma · una sola scena

## Regola di progetto

Un esempio della libreria deve poter essere ricostruito con i controlli dell’editor.
Ogni nuova funzione deve dichiarare da dove legge la geometria, che cosa modifica e che cosa consegna alla funzione successiva.
Il nome del preset e il fatto che la scena sia in onda, in montaggio o in Flow non devono scegliere l'algoritmo.

- Un punto e una linea sono proporzioni modificabili della sfera. Le elaborazioni seguono anche solidi, granelli e sorgenti animate.
- La visibilità del supporto è separata dall'ancoraggio. Il supporto può sparire e continuare a guidare la struttura.
- I parametri hanno una sola definizione per intervallo, unità, nome e valore iniziale. Si riusano timeline, mappature, ingressi musicali e comandi di Flow.
- Un gesto automatico deve poter nascere dalla musica o dal movimento autonomo, su uno o entrambi i banchi. Si rispettano i blocchi e le destinazioni già assegnate.
- Evitare la ricostruzione della topologia a ogni battito. Le variazioni continue agiscono sulla geometria già disponibile e sui dati della simulazione.
- Le strutture seguono posizioni tridimensionali. La coincidenza di due immagini a una particolare inquadratura non dimostra l'aggancio.

## Percorso nella 217

In Forma, Punto e Linea regolano Larghezza, Altezza e Profondità. Nella libreria, il tasto destro su una creazione permette di scegliere **Evolvi verso il preset**. La curva parte dal valore di base, raggiunge il valore del fotogramma scelto e torna all'inizio. È modificabile come ogni altra traccia. Le curve già attive e i parametri bloccati o instradati restano al loro posto.

Per innestare rami sui fili, attivare il reticolo, poi una crescita in **Crescita e simulazioni**. Aumentare **Radici sui rami e sui fili** con **Adesione alla sorgente** sopra zero. **Punti di germinazione** regola le radici. **Lato dei cubi** e **Scie sulla struttura** usano direttamente la struttura più esterna. Per il fumo scegliere **Struttura** come sorgente del volume e regolare continuità e densità. Per le scie servono lunghezza, quantità e opacità positive.

Il passaggio tra supporto, botanica, reticolo, crescita ed emissioni segue questo ordine per evitare dipendenze circolari nello stesso fotogramma. Le scie innestate sono nastri procedurali. L'emissione usa un campione delle posizioni sulla GPU. Un tessuto interno privo di una rete separata usa la superficie campionata.

## Criteri per le prossime modifiche

Verificare il punto di partenza, il passaggio intermedio, la fine e il ritorno dopo salvataggio. Provare una sorgente animata, un supporto nascosto e una combinazione con la simulazione. Confrontare lo stesso parametro in editor, sui due banchi, in Flow automatico e musicale. Controllare separatamente il risultato visivo e il costo del primo fotogramma.

Resta da estendere il passaggio tra topologie diverse. Il comando della libreria lavora sui valori numerici dotati di traccia compatibile. Conserva la sorgente originale, la palette, le risorse esterne, i selettori discreti e i grafi di simulazione. Non assicura la ricostruzione esatta di un altro progetto.
