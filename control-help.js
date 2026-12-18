import {DEFORM_HELP} from './deformation-stack.js?v=143ac4e83f7c';
import {BOTANICAL_HELP,botanicalActive,botanicalMotion,hasBotanicalGrowth} from './botanical-model.js?v=143ac4e83f7c';
import {parameterHasSignal,structureSupport} from './structure-support.js?v=143ac4e83f7c';
import {AUDIO_HELP} from './audio-model.js?v=143ac4e83f7c';
import {EXTRA_HELP} from './control-help-extra.js?v=143ac4e83f7c';
import {FRACTAL_HELP} from './fractal-form.js?v=143ac4e83f7c';
import {CELLULAR_HELP} from './cellular-form.js?v=143ac4e83f7c';
import {cloudBody,grainMix,hasGrainLayer} from './body-layers.js?v=143ac4e83f7c';
import {livingWeights} from './living-composition.js?v=143ac4e83f7c';
import {surfaceWebWeights,usesBotanicalWeb,usesCloudFilaments} from './surface-web-model.js?v=143ac4e83f7c';
import {trailLightCompensation} from './particle-model.js?v=143ac4e83f7c';
import {CONTROL_NAMES} from './control-vocabulary.js?v=143ac4e83f7c';
import {META} from './model.js?v=143ac4e83f7c';
import {selectionSupport} from './control-help-context.js?v=143ac4e83f7c';
// Short explanations shared by hover, keyboard focus and touch.
import {BIO_HELP,growing,sources as bioSources,hasSource} from './growth-model.js?v=143ac4e83f7c';
const HELP={...BIO_HELP,
 ...DEFORM_HELP,
 fieldPattern:'La sfera delimita una zona. Il gradiente attraversa la forma lungo un asse. Il rumore distribuisce zone irregolari in tre dimensioni. La stessa maschera pilota tutte le influenze.',
 fieldX:'Sposta la maschera lungo l’asse X della forma. Zero coincide con il centro. Puoi trascinare il centro anche sul disegno del piano XY.',
 fieldY:'Sposta la maschera lungo l’asse Y della forma. Un valore positivo alza il centro sul disegno del piano XY.',
 fieldZ:'Sposta la maschera in profondità, lungo l’asse Z della forma. Il disegno mostra la sezione che attraversa Z = 0.',
 fieldRadius:'Nella sfera misura il raggio. Nel gradiente misura metà della distanza di transizione. Nel rumore regola la dimensione delle celle.',
 fieldSoftness:'Nella sfera sfuma il bordo verso il centro. Nel gradiente allarga il passaggio fra le due zone. Nel rumore regola il contrasto fra le celle. A zero il bordo del colore è netto. Spinta e torsione conservano un breve raccordo per evitare pieghe sovrapposte.',
 fieldAngle:'Orienta l’asse di spinta e torsione nel piano XY. A 0° punta verso +X e a 90° verso +Y. Nei profili Gradiente e Rumore 3D ruota anche la maschera.',
 fieldTilt:'Inclina l’asse del campo rispetto al piano XY. A +90° la spinta punta verso +Z e la torsione gira attorno a Z. A −90° il verso si inverte.',
 fieldSeed:'Sceglie una diversa disposizione delle celle di rumore. Lo stesso numero riproduce la stessa mappa.',
 fieldGrainSize:'Varia il diametro dei granelli nelle zone chiare. Alla massima influenza, −100% li riduce a zero e +100% quadruplica il diametro di base.',
 fieldFiberLength:'Il campo si misura alla radice di ogni filamento su una superficie, un granello o uno stelo. Nelle zone di massima influenza −100% lo accorcia fino alla radice e +100% ne quadruplica la lunghezza. La trama della pelle e le connessioni fra nodi seguono i propri punti di aggancio.',
 fieldDensity:'Varia la densità del fumo nelle zone chiare. Alla massima influenza, −100% svuota il volume e +100% ne quadruplica la densità locale.',
 fieldTint:'Miscela il colore locale con un estremo della palette. I valori negativi avvicinano al primo colore e i positivi all’ultimo. Il bianco della maschera indica l’influenza massima.',
 fieldShift:'Sposta la materia lungo l’asse del campo. Il valore esprime una frazione del raggio: a +50% la spinta richiesta è metà del raggio, a −50% ha verso opposto. La sfumatura raccorda il movimento con il resto della forma. Anima il valore o il centro per far viaggiare la spinta.',
 fieldTwist:'Avvita la materia attorno all’asse che attraversa il centro del campo. Il segno inverte il verso. Il valore in gradi imposta la torsione richiesta nella zona più influenzata. Sposta il centro verso un bordo per vedere la torsione anche su una forma simmetrica.',
 ...BOTANICAL_HELP,
 flowWarpAmount:'Piega la geometria nello spazio della scena. Lo zero mantiene la posa originale. Il segno inverte il verso della deformazione.',
 flowWarpScale:'Aumenta il valore per allargare le pieghe. Scendendo sotto 1× si raccolgono in zone più strette.',
 flowWarpDetail:'Aggiunge pieghe più piccole sopra quelle principali. A zero rimane il solo movimento ampio.',
 flowWarpCycles:'Quante volte torna la posa iniziale in un periodo del moto. Imposta zero per scolpire una posa ferma o uno per compiere un solo ciclo.',
 finishPalette:'Converte il chiaroscuro della scena in una palette ordinata da scuro a chiaro. La trasparenza resta invariata.',
 finishPaletteMap:'Miscela la mappa tonale con i colori originali. Zero conserva esattamente il risultato precedente.',
 finishPaletteScale:'Allarga o restringe il tratto di palette attraversato dal chiaroscuro. Zero usa il colore indicato da Spostamento.',
 finishPaletteOffset:'Sposta il chiaroscuro lungo la palette, da sinistra (scuro) a destra (chiaro).',
 finishPaletteBlur:'Sfuma i colori dopo la mappa tonale, conservando la trasparenza originale. Zero mantiene i dettagli; la diffusione mantiene la stessa proporzione nell’export.',
 pSizeRatio:'Rapporto rispetto al diametro comune per la quota scelta di granelli. 1 = stessa misura, 4 = quattro volte più grandi. Il diametro comune cambia anche questa quota. Il renderer limita ogni diametro finale a 1024 px a 1080p.',
 pNodeRatio:'0 usa la stessa distribuzione degli altri granelli; un valore maggiore di 0 assegna ai nodi un rapporto rispetto al diametro comune. 1 = diametro comune, 4 = quattro volte. Non crea una popolazione separata. Richiede connessioni e granelli visibili.',
 pSizeSpread:'Ogni unità raddoppia il diametro massimo e dimezza il minimo. A 4 il moltiplicatore va da 1/16 a 16. Si combina con la variazione fine e vale anche per i nodi. Il diametro finale arriva fino a 1024 px a 1080p.',
 pSizeBias:'Con Escursione sopra zero: valori negativi danno più granelli grandi; positivi favoriscono molti piccoli e pochi grandi. Cambia la distribuzione, non il numero totale.',
 pLargeCount:'Quantità dei granelli esistenti che usa il Rapporto dimensioni. Gli altri usano il diametro comune. Non aggiunge particelle e non può superare il numero totale visibile; il valore salvato viene conservato se riduci il totale.',
 pLargeSize:'Diametro dei granelli grandi a 1080p. È indipendente dal fondo. I nodi con diametro dedicato mantengono la priorità: imposta Diametro nodi a 0 per usare queste dimensioni anche sui nodi.',

 pSkinScale:'Ingrandisce la pelle e il suo reticolo rispetto al centro della figura, senza cambiare la distribuzione dei granelli. 1 conserva la scala originale.',
 pSkinFollow:'Allo 0% la pelle si muove da sola. Al 100% i suoi vertici seguono un campione di granelli. Imposta la scala della pelle a 1× per far coincidere gli ancoraggi.',
 pSkinThickness:'Distanza 3D tra le due facce della pelle. Zero mantiene la superficie sottile originale. Richiede Visibilità della pelle sopra zero.',
 pLinkSurface:'Allo 0% i fili collegano direttamente i nodi. Al 100% seguono la distribuzione dei granelli da un nodo all’altro.',
 pLinkTurns:'Giri completi aggiuntivi lungo la distribuzione. Richiede Percorso sulla distribuzione sopra zero. Valori negativi invertono il verso; fino a tre giri oltre il collegamento iniziale.',
 pLinkMinReach:'Esclude i nodi più vicini di questa distanza dalla costruzione della rete. Se supera la distanza massima non nasce alcun collegamento.',
 finishGlitchAttack:'Allunga la comparsa del glitch fino alla metà iniziale dell’impulso. A zero compare di colpo.',
 finishGlitchRelease:'Allunga la scomparsa del glitch fino alla metà finale dell’impulso. A zero sparisce di colpo.',
 finishGlitchHorizontal:'Intensità delle bande orizzontali quando sovrapponi entrambe le direzioni. Zero lascia soltanto quelle verticali.',

 finishScanSmooth:'Legge una versione più morbida del chiaroscuro senza sfocare l’immagine originale. Aumentala per collegare le linee fra i granelli; zero conserva i dettagli più fini.',finishScanMix:'Miscela il trattamento a linee con la scena. Zero conserva esattamente il risultato precedente.',finishScanSpacing:'Distanza fra le linee a 1080 px sul lato corto. Valori piccoli producono una trama più fitta.',finishScanWidth:'Spessore delle linee. Il filtro attenua le frequenze troppo fitte per evitare sfarfallii.',finishScanDepth:'La luminosità sposta la fase delle linee: zero le lascia dritte; valori negativi invertono rilievi e avvallamenti.',finishScanAngle:'Ruota insieme trama e direzione delle onde. Zero produce linee orizzontali.',finishScanThreshold:'Nasconde le linee nelle zone più scure. Abbassala se scompaiono dettagli del soggetto.',finishScanWave:'Aggiunge ondulazioni lungo le linee, più marcate nelle zone luminose.',finishScanFrequency:'Numero di onde lungo una distanza pari al lato corto della scena. Richiede Ondulazione sopra zero.',finishScanCycles:'Scorrimenti completi durante il loop. Il segno cambia il verso; zero ferma il filtro. Attiva Anima le linee e premi Riproduci.',

 growthExtrusion:'Alza la rete in 3D. Si vede sul profilo e orienta le normali della superficie.',growthOpening:'Rimuove progressivamente la materia nelle zone dove la reazione è debole. Forma e granelli dal corpo condividono i fori.',
 growthAmount:'Fa emergere la trama di reazione e diffusione sulla superficie. A zero la trama scompare.',
 growthVeins:'Passa da zone piene a reti di bordi. I valori intermedi combinano cellule e contorni sulla stessa trama.',
 growthDepth:'Valori negativi danno incisioni, positivi rilievi. Cambia le normali e la luce della materia, senza aggiungere geometria o cambiare il contorno.',
 growthColor:'Colora le zone di crescita con le tinte della palette. Per vedere passaggi di colore servono almeno due tinte.',
 growthFeed:'Quantità che alimenta la reazione. Lavora insieme a Rimozione (kill): non tutte le coppie producono un disegno. Ricalcola la trama dopo il trascinamento.',
 growthKill:'Velocità di rimozione nella reazione. Con Alimentazione (feed) determina zone, cellule e collegamenti; valori estremi possono spegnere la crescita.',
 growthAge:'Numero di passi della simulazione. Mostra un diverso stadio di sviluppo; richiede un nuovo calcolo, non è la velocità del movimento.',
 growthFlow:'Fa scorrere il campo tridimensionale calcolato lungo un percorso chiuso. Premi Riproduci. Non ricalcola la simulazione a ogni fotogramma.',
 growthSeed:'Cambia i nuclei iniziali della crescita mantenendo gli altri parametri. Lo stesso valore riproduce lo stesso campo.',
 filLength:'Allunga i filamenti dal punto in cui nascono. A zero rimane il solo supporto.',
 filBaseWidth:'Allargamento della base rispetto al raggio del filo. Zero elimina la svasatura. Non modifica lo spessore del resto del filamento.',
 filBaseHeight:'Estensione del raccordo lungo il filo, misurata rispetto al suo raggio. Non cambia la lunghezza complessiva.',
 filBaseCurve:'Passa da una base conica a un raccordo arrotondato aumentando il valore. La base cambia profilo quando il filamento è svasato.',
 filBaseBlend:'Fonde il colore alla base con quello della superficie. Allo 0% la base mantiene il colore del filo.',
 filWidth:'Diametro alla base: valori piccoli producono pelo e filamenti; valori maggiori aghi e spine con volume e ombre.',
 filCore:'Regola quanta superficie si vede sotto i filamenti. Al 100% resta visibile tutto il corpo. Allo 0% si vedono solo i filamenti.',
 filClump:'Raccoglie i fili intorno a guide distribuite sull’intera forma. Numero di ciuffi ne regola la scala; Apertura separa le estremità.',
 filPhase:'Fase dell’oscillazione delle punte. Richiede Ampiezza di oscillazione sopra zero. Zero e uno coincidono; attiva la traccia Fase di oscillazione per il movimento continuo.',
 filWind:'Regola l’oscillazione dei germogli e delle punte dei filamenti. Le radici restano ancorate. Premi Riproduci per vedere gli steli muoversi al vento.',
 filColor:'A zero eredita sfumature e pigmenti nel punto di nascita sulla forma. A uno distribuisce la palette dalla base alla punta. Pellicola, luci e materiale restano quelli della creazione.',
 filCount:'Numero di filamenti distribuiti sulla superficie. Valori elevati richiedono più lavoro alla GPU; non modifica il numero delle particelle.',
 loopAmount:'Trasforma gradualmente il volume iniziale in un anello. Zero mantiene la forma di partenza. Gli altri controlli geometrici e la materia restano combinabili.',
 loopKnot:'Separa i due passaggi dell’anello in un percorso annodato chiuso. Richiede Apertura ad anello. Uno spessore elevato può fondere i passaggi.',
 loopRadius:'Distanza del percorso dal centro. Aumenta il diametro dell’anello senza cambiare lo spessore del tubo.',
 loopTube:'Raggio della sezione del tubo. Con Appiattimento controlla anche la larghezza del nastro.',
 loopFlat:'Appiattisce la sezione del tubo fino a ottenere un nastro. I bordi molto sottili richiedono maggiore qualità di anteprima.',
 loopTwist:'Inclina la sezione lungo il percorso in entrambi i versi. Diventa visibile appiattendo il tubo a nastro.',
 loopWave:'Varia lo spessore lungo il percorso chiuso. Scorrimento sposta queste variazioni senza invertire il verso.',
 loopPhase:'Posizione della torsione e della variazione di spessore lungo il percorso. Zero e uno coincidono. Un tubo uniforme e circolare non cambia aspetto scorrendo.',

 textureRandomness:'Varia localmente la direzione delle grinze: rompe le righe parallele mantenendo una superficie continua.',textureWarp:'Piega il disegno della texture con un campo irregolare continuo. Non modifica il contorno della forma.',textureLink:'Fa seguire alle grinze fini il percorso delle pieghe più ampie. Alza sia Grinze sia Pieghe per distinguere il raccordo.',texturePatch:'Alterna zone ricche di rilievo e zone lisce, senza spostare la geometria.',textureSeed:'Cambia la disposizione della texture in modo ripetibile. Lo stesso valore torna allo stesso disegno.',
 colorLayers:'Distribuisce i pigmenti della palette anche in profondità. Usa almeno due colori; aumenta trasparenza e tinta interna per vedere attraverso la materia.',colorLayerScale:'Aumenta il numero di variazioni cromatiche attraversando la profondità della forma.',colorLayerShift:'Fa scorrere i pigmenti stratificati senza spostare la forma.',colorLayerMix:'Sovrappone due distribuzioni della palette con una miscela di pigmenti. Può scurire le zone dove i colori si sovrappongono.',

 structScallop:'Arrotonda la sagoma in lobi morbidi, sulla forma corrente. Il numero si regola con Divisioni radiali. Si combina con svuotamento, strati e ritagli.',
 structSpiral:'Avvolge le superfici dal centro al bordo. Zero è neutro; valori positivi e negativi invertono il verso. Puoi animarlo nella scheda Movimento.',
 structStagger:'Sposta la fase e l’inclinazione delle pieghe lungo la profondità: le lamine sovrapposte non si muovono più tutte insieme.',
 structRuffle:'Aggiunge ondulazioni minute ai bordi, indipendenti dalle pieghe grandi. Avanzamento delle pieghe le fa scorrere in un ciclo continuo.',
 structTaper:'Assottiglia progressivamente la membrana verso il bordo. Richiede Svuotamento sopra zero; non modifica la trasparenza della materia.',
 structThickness:'Spessore geometrico dell’involucro. La trasparenza si regola separatamente in Materia. I bordi sottilissimi possono richiedere più risoluzione.',

 finishEdge:'Estrae i contorni dal fotogramma finale, compresi i bordi fra materia e trasparenza.',
 finishEdgeWidth:'Distanza di campionamento dei contorni, riferita a 1080 px sul lato corto. Aumenta lo spessore dei dettagli rilevati; minimo mezzo pixel effettivo.',
 finishEdgeThreshold:'Soglia bassa mostra i contrasti leggeri, alta conserva soltanto quelli forti.',
 finishEdgeSoftness:'Rende più graduale il passaggio tra bordo rilevato e immagine senza bordo.',
 finishEdgeOnly:'Mostra i contorni su nero, oppure su trasparenza se lo sfondo è trasparente. Disattiva per sovrapporli alla scena.',
 finishEdgeSource:'Disattiva per una tinta unica; attiva per campionare il colore della scena.',
 finishEdgeMix:'Sfuma fra l’immagine di partenza e i contorni rilevati. Al 100% il filtro è applicato per intero.',
 finishGlitch:'Sposta bande orizzontali e separa i colori. È un filtro sul fotogramma completo, dopo segni e bagliore.',
 finishGlitchAmount:'Distanza massima di spostamento delle bande, in pixel a 1080p. A zero può restare visibile la separazione dei colori.',
 finishGlitchBand:'Altezza delle bande riferita a 1080 px. Valori piccoli producono più righe sottili.',
 finishGlitchCoverage:'Sceglie la quota di bande interessate. Allo 0% nessuna banda si sposta, al 100% possono spostarsi tutte.',
 finishGlitchSplit:'Separazione rossa e blu nelle bande attive. Zero conserva i canali uniti.',
 finishGlitchSeed:'Cambia in modo ripetibile la disposizione e la direzione delle bande, senza modificare la scena.',
 finishGlitchMix:'Mescola glitch e sorgente. Zero mantiene esattamente il fotogramma originale.',
 finishGlitchAnimate:'Attiva impulsi periodici durante Riproduci e nel video. Disattiva per una composizione ferma.',
 finishGlitchCycles:'Numero di impulsi nella durata del loop. Più impulsi significano un ritmo più rapido.',
 finishGlitchDuty:'Frazione di ogni ciclo occupata dal glitch. Valori piccoli creano colpi brevi separati da pause.',
 finishGlitchSoftness:'Zero rende brusca entrata e uscita; uno le rende graduali per tutta la durata dell’impulso.',
 finishRegionEdge:'Limita la composizione dei contorni ai riquadri, con inversione e sfumatura condivise.',
 finishRegionGlitch:'Limita il risultato del glitch ai riquadri: i pixel esterni restano invariati anche con spostamento e separazione colori.',
 finishGlyph:'Ricostruisce il fotogramma finale con caratteri, crocette o punti. I segni seguono la luminosità dell’immagine.',
 finishGlyphCell:'Celle grandi producono meno segni. Valore riferito a 1080 px sul lato corto, con minimo di 2 pixel effettivi.',
 finishGlyphScale:'Dimensione del segno dentro la cella, senza cambiare il numero di celle.',
 finishGlyphDensity:'Aumenta quanto sono pieni i segni a parità di luminosità; le zone nere rimangono vuote.',
 finishGlyphSoftness:'Per ASCII: sfuma fra caratteri di densità vicine. Zero sceglie un carattere netto; uno rende il passaggio graduale.',
 finishGlyphMix:'Miscela i segni con l’immagine di partenza. Al 100% si vede il risultato completo del filtro.',
 finishGlyphGlow:'Bagliore solo dei segni, separato dalle luci e dall’emissione della scena.',
 finishGlyphRadius:'Estensione del bagliore; ha effetto quando Intensità bagliore è sopra zero. Scala con la risoluzione.',
 finishGlyphVariation:'Varia la densità con un’onda continua attraverso la griglia. Zero segue solo la scena; sopra zero usa il tempo del loop.',
 finishGlyphCycles:'Numero di cicli durante il loop; più cicli aumentano la velocità. Agisce con Variazione animata sopra zero.',
 finishGlyphSource:'Usa i colori campionati dalla scena; disattiva per scegliere un colore unico.',
 finishRegionGlyph:'Limita segni e bagliore ai riquadri. Anche l’alone viene ritagliato, così l’esterno rimane invariato.',

 petalCollision:'Vincoli di contatto fra segmenti: i fili si separano quando i loro spessori si incontrano. Zero conserva la geometria precedente; uno usa contatti rigidi entro la precisione scelta. Sopra zero sospende le animazioni dei percorsi: restano disponibili scorrimento della materia e rotazione.',
 petalSphereCollision:'Impedisce ai tratti liberi di attraversare la superficie della sfera. Le zone di innesto e uscita restano ancorate e possono entrare nella materia.',
 petalContactGap:'Distanza aggiuntiva tra i fili, oltre il loro spessore. Aiuta a mantenere gli incroci leggibili.',
 petalContactStiffness:'Resistenza allo stiramento e alla flessione durante il contatto. Bassa: fili cedevoli. Alta: mantengono meglio il loro percorso.',
 petalContactPasses:'Passaggi del risolutore per ogni fotogramma. Più passaggi migliorano i contatti ma aumentano il tempo di calcolo. Preview ed export usano lo stesso valore.',

 petalDirectionSpread:'Varia la direzione di avvolgimenti, curve e deviazioni di ogni radice. Zero mantiene una direzione comune; uno le distribuisce in direzioni indipendenti. Serve un percorso curvo: una radice perfettamente diritta non cambia. Per coprire la sfera porta anche Copertura a 1.',
 petalWeave:'Alterna il percorso sopra e sotto la superficie, con fasi opposte fra radici vicine. Collisioni fisiche aggiunge la separazione dei fili ai punti di contatto.',
 petalWeaveTurns:'Numero di ondulazioni radiali lungo ogni radice. Agisce con Intreccio sopra zero.',
 petalFlow:'Intensità dei rigonfiamenti che viaggiano lungo il filo. Attiva Scorrimento lungo le radici per animarli.',
 petalFlowPhase:'Sposta la materia lungo la radice. Da 0 a 1 compie un ciclo chiuso; Movimento permette un avanzamento continuo o inverso.',
 petalOrbitPhase:'Sposta i fili lungo i loro percorsi attorno alla sfera. Zero e uno coincidono; non cambia il grado di avvolgimento.',

 pLivingBlend:'A sinistra vedi la nuvola libera. Al centro si aggiungono pelle e fili. Verso destra trasferisci i granelli sulla struttura. Al 100% il cursore Superficie ↔ granelli trasforma direttamente la trama e le pieghe.',
 pSurfaceBind:'Avvicina granelli e nodi dei collegamenti alla pelle. Al 100% seguono l’apertura e le pieghe della superficie.',
 pLivingOcclusion:'Attenua la materia dietro la pelle, rispettando pori, continuità e trasparenza. A 0 il nucleo resta visibile attraverso la struttura.',
 finishRegionsEnabled:'Limita mosaico, RGB e/o segni ai riquadri disegnati. Disattivalo per trattare di nuovo tutta l’immagine, conservando le aree.',
 finishRegionMosaic:'Il mosaico appare solo nelle aree selezionate. Gli altri trattamenti conservano le proprie impostazioni.',
 finishRegionRgb:'La separazione RGB appare solo nelle aree selezionate.',
 finishRegionInvert:'Tratta l’esterno dell’unione dei riquadri. Serve almeno un riquadro.',
 finishFeather:'Sfuma il bordo verso l’interno delle aree, in percentuale del lato corto. Zero crea un bordo netto.',
 finishEnabled:'Attiva o esclude tutti i filtri senza perdere i valori scelti. Vale anche per l’export.',
 finishTone:'Attiva esposizione, contrasto, saturazione e bilanciamento mantenendo i valori memorizzati.',
 finishRgb:'Sposta separatamente rosso, verde e blu sull’immagine finale, incluso lo sfondo.',
 finishMosaic:'Ricampiona il fotogramma in celle nette. Non cambia il numero o la dimensione delle particelle nella scena.',
 finishCellX:'Larghezza delle celle, in pixel riferiti al lato corto di 1080 px. Scala con la risoluzione di export.',
 finishCellY:'Altezza delle celle. Usa lo stesso valore della larghezza per celle quadrate.',
 finishMosaicMix:'Mescola il mosaico con l’immagine originale: zero esclude il trattamento, uno lo applica completamente.',
 finishRgbR:'Sposta il canale rosso lungo la direzione RGB, in pixel riferiti a 1080 px. Accetta valori positivi e negativi.',
 finishRgbG:'Sposta il canale verde indipendentemente da rosso e blu.',
 finishRgbB:'Sposta il canale blu indipendentemente da rosso e verde.',
 finishRgbAngle:'Ruota la direzione dello spostamento dei tre canali; zero è orizzontale.',
 finishRgbMix:'Mescola la separazione RGB con l’immagine precedente; zero conserva i colori allineati.',
 pSelfContact:'Separa le pieghe quando vertici e facce distanti del reticolo si avvicinano durante il movimento.',
 pContactClearance:'Distanza relativa tra una piega e la faccia più vicina del reticolo. Cresce rispetto alla dimensione media delle maglie.',
 pCounterflow:'Fa ruotare nucleo e guscio in direzioni opposte in fasi diverse del loop.',
 pVeilCrease:'Estende l’ondulazione dei bordi verso il centro. Regola prima Ondulazione dei bordi.',
 loopBands:'Mescola la palette con le fasce dell’anello. Usa Apertura ad anello per farlo emergere.',
 loopBandAxis:'Ruota le fasce attorno alla sezione del tubo. Al 100% seguono la curva del nodo.',
 filWrap:'Avvolge i filamenti intorno al corpo. Il segno cambia il verso e il numero indica quanti giri compie una fibra di lunghezza massima. Pettinatura orienta i percorsi, Curvatura e Arricciamento li differenziano.',
 filRibbon:'Appiattisce la sezione dei filamenti. Aumenta lo spessore per vederla da lontano.',
 pVolumeHold:'Mantiene il volume di riferimento mentre la struttura si deforma. Per misurarlo considera chiusa l’apertura della pelle; valori alti contrastano il respiro.',
 pBundleDelay:'Sfasa progressivamente il movimento delle zone della struttura, mantenendo pieghe collegate e un loop chiuso.',
 pFray:'Aggiunge piccole ondulazioni ai fasci conservando l’identità dei fili. A zero i bordi sono più regolari.',
 pLiving:'Aggiunge fasci, tessuto o una pelle alla stessa materia. A Spenta il rendering precedente resta identico.',
 pBundles:'Divide le fibre in gruppi che piegano insieme. Agisce in modalità Fasci di fibre.',
 pBundleSpread:'Allarga ogni fascio fino a formare un velo. Agisce in modalità Fasci di fibre.',
 pStrands:'Numero di fili collegati sulla struttura: più fili rendono il tessuto fitto. Indipendente dal numero di particelle.',
 pThreadWidth:'Spessore del reticolo della pelle a 1080p, con controllo anche sotto un pixel.',
 pThreadOpacity:'Visibilità del reticolo della pelle. A zero puoi vedere solo la membrana.',
 pWeft:'Aggiunge la trama trasversale ai fili longitudinali, sulla stessa superficie deformata.',
 pElastic:'Resiste allo stiramento dei legami. In compressione lascia richiudere la trama senza spingere le pieghe verso l’esterno.',
 pBend:'Distribuisce la trazione anche tra punti più lontani del filo. Riduce gli stiramenti localizzati e lascia libere le pieghe in compressione.',
 pSkin:'Rende visibile la superficie continua tra i fili. A zero rimangono solo i filamenti.',
 pSkinOffset:'Scosta la pelle dal nucleo di granelli senza spostare questi ultimi.',
 pSkinOpening:'Apre la superficie a un polo e la trasforma progressivamente in una coppa.',
 pFoldCount:'Numero delle pieghe ampie della pelle, visibili con Profondità delle pieghe sopra zero.',
 pFoldDepth:'Intensità delle pieghe condivise da pelle e fibre. Il ritmo segue il loop.',
 pInflate:'Ampiezza del respiro che si propaga lungo la pelle in un ciclo completo.',
 pContract:'Quanto la parte centrale si richiude e rientra durante il loop.',
 pPores:'Ritaglia aperture nella membrana lasciando collegati i bordi. A zero la superficie è continua.',
 pPoreCount:'Quanti pori distribuire sulla superficie; agisce con Apertura dei pori sopra zero.',
 pLinks:'Visibilità dei fili che collegano particelle vicine. A zero le connessioni sono spente.',
 pGrainSpacing:'Dispersione dei granelli attorno al centro del loro gruppo. 1 conserva la distribuzione originale; non garantisce collisioni o una distanza minima durante il moto.',pGroupSpacing:'Allontana o avvicina i centri dei gruppi senza cambiare la dispersione interna.',pDistributionCells:'Suddivisione della distribuzione iniziale. Cambia i gruppi quando dispersione o distanza sono diverse da 1.',pLinkNodeSize:'Diametro dei granelli usati come nodi dei legami, da 0 a 256 px a 1080p. 0 usa il diametro comune. Richiede granelli visibili e connessioni attive.',
 pLinkNodes:'Da 50 a 4000 punti usati per la trama, indipendenti dai granelli visibili. Più nodi creano una rete più fitta.',
 pLinkReach:'Distanza massima fra i punti nel nucleo iniziale, prima del movimento. Cambiarla ricostruisce i legami.',
 pLinkNeighbors:'Ogni nodo sceglie da 1 a 12 vicini. Può ricevere altri legami dai nodi che lo scelgono.',
 pLinkWidth:'Spessore dei fili a 1080p. Valori sotto 1 producono connessioni sottili; scala precisa sulle piccole dimensioni.',
 pLinkCurve:'Incurva i fili mantenendo le estremità attaccate alle particelle. A zero i collegamenti sono rettilinei.',
 pLinkStretch:'Allungamento rispetto alla distanza iniziale: i fili sfumano avvicinandosi a questo limite e riappaiono quando si accorciano.',
 pFilm:'Aggiunge una pellicola ottica ai riflessi di particelle e fili. Non tinge la palette e non crea una membrana tra i fili. A zero è spenta.',
 pFilmScale:'Frequenza delle venature di spessore sulla materia: basso per campiture ampie, alto per bande più fitte.',
 pFilmVariation:'Quanto cambia lo spessore da una zona all’altra. A zero la pellicola è uniforme e scorrimento/vortici non cambiano il suo spessore.',

 volume:'Regola la profondità della figura. A 1 le proporzioni non vengono schiacciate.',
 stretchX:'Allarga o comprime la forma in orizzontale.',stretchY:'Allunga o comprime la forma in verticale.',stretchZ:'Allunga o comprime la forma in profondità.',
 scale:'Ingrandisce tutta la figura nella tavola, senza cambiare il formato del video.',positionX:'Sposta la figura a destra o a sinistra.',positionY:'Sposta la figura in alto o in basso.',
 rotateX:'Ruota attorno all’asse orizzontale, inclinando la figura verso o lontano dalla camera.',rotateY:'Ruota la figura attorno all’asse verticale. Un giro completo misura 360°.',rotateZ:'Ruota la figura sul piano dell’immagine.',
 deform:'Deforma la superficie con pieghe ampie. A 0 conserva la geometria di base.',asymmetry:'Sbilancia la sagoma tra i due lati.',twist:'Avvolge la forma attorno al suo asse verticale; il segno inverte il verso.',
 waves:'Aggiunge increspature sulla forma. La loro frequenza si regola separatamente.',waveScale:'Aumentando il valore le increspature diventano più fitte.',
 roundness:'A 0 la base è sferica; aumentando si avvicina a un cubo con angoli morbidi.',taper:'Assottiglia una delle estremità; il segno cambia il lato.',bendX:'Piega la figura lateralmente.',bendY:'Piega la figura in verticale.',pinch:'Stringe la parte centrale della forma.',
 hole:'Apre un foro attraverso la forma. A 0 il foro scompare.',holeX:'Sposta il foro orizzontalmente.',holeY:'Sposta il foro verticalmente.',holeShape:'Trasforma il contorno del foro da circolare a squadrato.',holeAspect:'Allarga o stringe il foro senza spostarlo.',rimRound:'Ammorbidisce l’incontro tra superficie e ritagli.',cut:'Sottrae una porzione di forma; a 0 elimina il ritaglio.',cutX:'Sposta il ritaglio lateralmente.',cutY:'Sposta il ritaglio verticalmente.',cutAspect:'Cambia le proporzioni del ritaglio.',edge:'Sfuma il bordo esterno della figura.',lobeAmount:'Fa emergere lobi dalla superficie.',lobes:'Numero dei lobi; visibile quando Petali e lobi è sopra 0.',
 metal:'Aumentando il metallo, la luce diffusa lascia spazio ai riflessi. I riflessi prendono il colore della superficie.',roughness:'Allarga il riflesso sulla superficie. A zero la luce disegna un bordo nitido, al 100% si distribuisce in una macchia più morbida.',gloss:'Regola l’intensità dei riflessi delle luci e dell’ambiente.',iridescence:'Aggiunge variazioni cromatiche ai riflessi secondo l’angolo di luce e vista. La palette resta il colore di base.',
 emission:'Luce prodotta dalla materia stessa. Se alta, rende meno visibili le ombre delle luci.',transparency:'Lascia passare la luce attraverso la materia. Per attenuare anche i singoli granelli, regola Opacità dei granelli.',
 refraction:'Indice ottico: cambia quanto la materia trasparente devia la luce.',thickness:'Aumenta il percorso ottico dentro la materia.',fullness:'Regola quanto materiale resta intorno alla cavità, da parete sottile a pieno.',hollow:'Svuota l’interno di superficie, granelli e scie. I granelli trasparenti mantengono un bordo più denso.',wallThickness:'Regola quanto materiale resta attorno alla cavità.',thinShellMode:'Usa il passaggio diretto della luce attraverso la superficie, con poca distorsione dello sfondo.',
 filmDuo:'Orienta i riflessi verso blu cobalto, ciano e oro. A zero usa lo spettro originale. La palette della materia resta invariata.',filmIslands:'Distribuisce lo spessore ottico fra venature collegate e isole. È continuo e si combina con Densità, Distorsione e Dettaglio; non modifica la forma. A zero conserva esattamente le venature precedenti. Serve Venature di interferenza sopra zero.',filmPattern:'Mescola il disegno organico nello spessore della pellicola: a zero conserva la distribuzione precedente.',filmPatternScale:'Densità delle venature sulla forma 3D: basso per macchie ampie, alto per bande fitte.',filmPatternWarp:'Piega e intreccia le bande di colore senza deformare la geometria.',filmPatternDetail:'Aggiunge increspature più piccole alle venature grandi.',filmChroma:'Separa e intensifica i colori riflessi dalla pellicola. È un accento artistico, non una nuova palette.',thinFilm:'Intensità della pellicola che produce riflessi iridescenti.',filmThickness:'Spessore ottico in nanometri: cambia i colori di interferenza della pellicola.',iridShift:'Sposta le tinte del riflesso iridescente senza cambiare la palette.',iridScale:'Cambia la variazione cromatica dell’iridescenza sulla superficie.',
 coat:'Aggiunge uno strato di vernice trasparente sopra la materia.',coatRoughness:'Sfoca i riflessi dello strato di vernice.',fresnel:'Aumenta i riflessi visti di taglio, lungo i bordi.',dispersion:'Separa i colori della luce che attraversa la materia. Nelle pieghe trasparenti una luce laterale o da dietro rende visibili le frange lungo il bordo.',absorption:'Attenua la luce che attraversa la materia. Nei lembi ripiegati aumenta la profondità delle ombre colorate sotto il riflesso bianco.',tintStrength:'Intensità del colore interno nelle parti trasparenti.',internalColor:'Tinta della luce che attraversa la materia.',
 translucency:'Lascia filtrare la luce dal lato opposto della superficie.',scattering:'Diffonde la luce dentro la materia. Su un guscio di granelli in ricircolo distribuisce anche la luce rifratta vicino alla piega.',scatterDirection:'Orienta la diffusione interna in avanti o all’indietro.',subsurface:'Aumenta la luce diffusa sotto la superficie.',sssRadius:'Distanza percorsa dalla luce sotto la superficie.',sssColor:'Colore della diffusione sotto la superficie.',anisotropy:'Allunga i riflessi. Nei risvolti di granelli con Morbidezza oltre 1 orienta la luce diffusa lungo le fibre.',anisotropyAngle:'Ruota la direzione dei riflessi allungati.',surfaceTexture:'Regola la grana fine della superficie.',
 textureDepth:'Intensità del rilievo. A 0 la superficie è liscia.',textureScale:'Aumentando, la texture diventa più fitta e fine.',textureOrganic:'Rende meno regolare la distribuzione della texture.',textureAngle:'Ruota la direzione della texture.',textureWrinkles:'Quantità di grinze sottili.',textureFolds:'Quantità di pieghe ampie.',textureWear:'Quantità di abrasioni irregolari.',textureRipples:'Quantità di increspature ripetute.',
 petalAmount:'Mescola la sfera di base con petali, punte e appendici.',petalGrowth:'Fa emergere le appendici dalla superficie. Allo 0% sono ritirate, al 100% sono completamente sviluppate.',petalCount:'Numero di appendici in ogni corona.',petalOpen:'Apre i petali verso l’esterno.',petalCurl:'Curva le estremità verso l’interno o l’esterno.',petalLength:'Allunga le appendici.',petalWidth:'Larghezza delle appendici.',petalInflate:'Gonfia il corpo dei petali.',petalSharp:'Assottiglia le estremità fino a punte acute.',petalCoverage:'Da una sola corona a distribuzione su tutta la sfera.',petalRows:'Numero di file di appendici sulla sfera.',petalPhase:'Ruota la disposizione delle appendici.',petalBlend:'Ammorbidisce il raccordo tra appendici e sfera.',petalRoot:'Allarga la base di innesto delle appendici.',petalRandom:'Rende irregolare la lunghezza delle appendici.',petalWander:'Rende sinuoso il percorso delle appendici.',petalCoil:'Avvolge le appendici attorno alla sfera; il segno cambia verso.',petalReentry:'Curva le estremità per farle rientrare nella sfera.',petalKnots:'Aggiunge rigonfiamenti alle appendici.',petalRidges:'Aggiunge nervature lungo le appendici.',petalDisorder:'Sfalsa la disposizione regolare delle appendici.',stemAmount:'Fa crescere un gambo opzionale.',stemRadius:'Regola lo spessore degli steli botanici e del gambo delle appendici.',stemBend:'Piega gli steli botanici e il gambo delle appendici.',
 gradientAngle:'Ruota la direzione in cui i colori attraversano la materia.',gradientScale:'Cambia quante volte il gradiente attraversa la figura.',gradientOffset:'Fa scorrere i colori lungo il gradiente.',colorSoftness:'Da 0 a 1 sfuma i colori vicini. Da 1 a 3 li fonde sempre più ampiamente; a 3 la palette diventa un unico colore medio.',colorWaveAmount:'Deforma la distribuzione dei colori in onde.',colorWaveBands:'Numero delle fasce cromatiche; richiede Onde di colore sopra 0.',colorWavePhase:'Sposta le onde cromatiche lungo il loro ciclo.',colorWaveHeight:'Distribuisce le onde cromatiche lungo l’altezza.',colorWaveRadius:'Distribuisce le onde cromatiche per distanza dal centro 3D: punti alla stessa distanza hanno la stessa fase radiale, anche in profondità. Puoi combinarle con altezza e vortice.',colorWaveSwirl:'Avvolge i colori in un vortice.',colorWaveWarp:'Rende ondulati i confini delle fasce cromatiche.',glow:'Diffonde un alone attorno alle zone luminose. Un valore alto può nascondere dettagli e colori.',
 environmentPower:'Intensità delle luci diffuse e dei riflessi dell’ambiente.',environmentAngle:'Ruota l’ambiente attorno alla figura, spostando i riflessi.',environmentRefraction:'Quanto l’ambiente è visibile attraverso le rifrazioni. Richiede materia trasparente e non completamente metallica.',environmentRotate:'Fa ruotare l’ambiente nel loop.',environmentCycles:'Numero di giri dell’ambiente in un loop.',filmFlow:'Fa scorrere i colori della pellicola nel tempo.',filmSwirl:'Anima i vortici della pellicola.',filmCycles:'Ripetizioni del movimento della pellicola in un loop.',
 duration:'Durata di base del loop. La durata esportata è questo valore diviso Velocità globale.',speed:'Accelera o rallenta l’intero loop. A 0,5 la durata raddoppia.',motion:'Moltiplica l’ampiezza delle oscillazioni attive. Non modifica i giri continui.',perfectLoop:'Fa completare cicli interi a forma, luci e colori per raccordare inizio e fine.',animateRotation:'Attiva una rotazione completa della figura.',animateShape:'Attiva oscillazioni di forma e volume.',animateColor:'Fa scorrere la palette nel tempo.',animateLight:'Attiva l’orbita delle luci.',
 exposure:'Aumenta o riduce la luce complessiva in stop fotografici.',brightness:'Schiarisce o scurisce l’immagine.',contrast:'Aumenta o riduce la separazione tra chiari e scuri.',saturation:'Intensità dei colori: 0 è bianco e nero, 1 conserva la saturazione.',temperature:'Sposta il bilanciamento tra luce calda e fredda.',photoTint:'Correzione verde / magenta. A 0 non aggiunge dominanti.',gamma:'A 1 conserva i mezzitoni. Aumenta il valore per schiarirli. Attiva Gamma sulla luminanza per mantenere le proporzioni fra rosso, verde e blu.',gammaLuma:'Applica la curva Gamma alla luminosità del colore e conserva le proporzioni dei canali. A Gamma 1 l’immagine resta uguale.',blacks:'Schiarisce o scurisce le zone in ombra.',highlights:'Recupera o enfatizza le alte luci.',vignette:'Scurisce gli angoli dell’immagine.',lensDistortion:'Incurva l’immagine come una lente.',grain:'Intensità della grana fotografica.',grainSize:'Dimensione dei granelli fotografici.',photoAll:'Applica la correzione fotografica anche allo sfondo.',
 pCellAspect:'Allunga o appiattisce ciascuna cellula lungo un asse stabile. Zero mantiene la proporzione sferica.',
 pCellRelief:'Aggiunge lobi e pieghe alla sagoma delle cellule. La variazione dipende dal gruppo, resta stabile nel movimento e si combina con Proporzioni.',
 pCellLight:'Gradua la luminosità delle cellule lungo l’angolo del gradiente in Colori. Cambia segno per invertire i lati chiaro e scuro. La stessa cellula conserva il suo valore mentre si muove.',
 pVolumeShadow:'Passa dall’ombra della prima superficie all’assorbimento della luce da parte dei granelli a diverse profondità. Nel volume continuo regola direttamente le ombre. Per la nube di singoli granelli servono Ombre reciproche, Risposta alle luci e buffer colore float.',
 pVolumeContinuity:'Aumentalo per far apparire il fumo sulla sorgente scelta. A zero vedi la scena di partenza.',
 pVolumeSource:'Struttura campiona la crescita, il reticolo o la pianta in movimento. Corpo usa la forma 3D con le sue deformazioni. Granelli segue la distribuzione delle particelle. Scena attuale segue la geometria visibile. Su una pianta indipendente il fumo nasce da steli, foglie e fiori e segue la loro crescita. Su un velo segue le pieghe dei singoli strati.',
 pVolumeDolly:'La rotella sposta la camera in profondità. A 0% vedi la scena da fuori, a 100% raggiungi il piano centrale. Continuando attraversi la parte posteriore. Alt + rotella cambia la dimensione della forma.',
 pVolumeDensity:'A 0× il fumo scompare. Fino a 1× puoi dosare una foschia sottile. Sopra 1× gli strati si coprono progressivamente e la luce penetra meno nei banchi più spessi.',
 pVolumePorosity:'Scava vuoti fra gli addensamenti. Aumentala per far passare la luce attraverso aperture più ampie.',
 pVolumeScale:'Cambia la dimensione delle volute. A 1× usi la scala di partenza.',
 pVolumeGrain:'Spezza la densità in granuli fini nel volume. Il diametro e il numero delle particelle nella scena si regolano in Forma.',
 pVolumePleat:'Concentra il fumo in veli sottili separati da cavità. La luce radente rende leggibile lo spessore di ciascuna piega.',
 shellRing:'Sposta la sezione verso l’esterno e ne riduce lo spessore. Aumenta il valore finché si apre il centro.',
 shellFlute:'Scava scanalature lungo la circonferenza. I valori negativi scambiano le creste con le valli.',
 shellBend:'Solleva due lati opposti della forma e abbassa gli altri due. Inverti il segno per ribaltare la curvatura.',
 shellRoll:'Ruota le sezioni della forma in profondità. Aumenta le scanalature per vedere meglio la torsione.',
 shellLobe:'Raggruppa le scanalature in lobi più ampi. Richiede Scanalature diverso da zero.',
 shellRatio:'Varia l’asse della sezione e cambia il rapporto tra lobi doppi e tripli.',
 shellWave:'Sposta la superficie lungo la profondità. Ruota la forma per osservare la piega di lato.',
 shellRays:'Allunga il profilo verso cinque punte a destra dello zero e tre punte a sinistra. Il centro resta ancorato.',
 shellPleat:'Piega il bordo avanti e indietro lungo Z. Inverti il segno per scambiare le creste con gli avvallamenti.',
 shellRibbon:'Comprime lo spessore lungo Z prima di piegare il bordo. Ruota la forma di lato per vedere la sezione.',
 shellSweep:'Ruota di più i punti lontani dal centro. Per vedere la spirale su una sfera regolare aumenta Raggi del profilo o Pieghe del bordo.',
 shellCurl:'Avvolge il bordo della forma con una torsione che aumenta in profondità.',
 pVolumeSkin:'Concentra la densità sul contorno tridimensionale della sorgente. Al massimo lascia vuoto il centro.',
 pVolumeLattice:'Assottiglia il volume in fibre dove si incontrano due superfici curve. Varia Scala delle celle per distanziarle.',
 pVolumeDroplets:'Raccoglie la materia in gocce negli incroci del reticolo, anche con le fibre a zero.',
 pVolumePitch:'Allarga le maglie e aumenta la distanza tra i noduli. Usa Reticolo interno o Condensazione in noduli.',
 pVolumeCohesion:'Allarga i punti di contatto tra maglie e gocce fino a unirli. Usa Reticolo interno o Condensazione in noduli.',
 pVolumeViscosity:'Distribuisce nel tempo lo spostamento del fumo. Aumenta il moto del fumo e avvia la riproduzione.',
 pVolumeBounce:'Riporta nelle ombre parte della luce dispersa dai volumi vicini. Aumenta la densità e accendi una luce per vedere la diffusione.',
 pVolumeRoll:'Ripiega il fronte del volume su se stesso. A zero il profilo resta aperto. Il segno sceglie il lato verso cui si arriccia.',
 pSheetRoll:'Avvolge la distribuzione dei granelli attorno a un asse formando una membrana. Puoi usarlo anche sui granelli che seguono una superficie.',
 pSheetTurns:'Numero di giri della membrana quando Avvolgimento a strati è attivo. Un giro riporta il lembo dalla stessa parte dell’asse.',
 pSheetFray:'Separa parte dei granelli ai margini della membrana. Aumenta il numero dei granelli per leggere i fili più fini.',
 pVolumeSmoke:'Mette in movimento le volute all’interno della sagoma. A zero questa componente resta ferma. Le luci seguono le proprie curve.',
 pVolumeTurbulence:'Rende irregolare la distribuzione della densità e piega le volute.',pVolumeFilaments:'Concentra la materia in filamenti sottili fra le volute.',
 pSelfShadow:'Attenua la luce scelta sulle parti coperte dalla geometria. Richiede Risposta alle luci sopra zero. Non attenua emissione e luce ambiente.',pSelfShadowSoftness:'Sfumatura della mappa di ombre reciproche. Valori alti ammorbidiscono i bordi sottili.',pSelfShadowBias:'Distanza minima fra superficie e ombra: aumentala per eliminare puntinature, riducila se spariscono contatti ravvicinati.',pCausticSoftness:'Sfuma l’accumulo dei raggi rifratti sul piano. Valori bassi conservano dettaglio; valori alti attenuano la trama puntiforme.',pCaustic:'Concentra sul piano la luce rifratta dalla prima superficie visibile alla sorgente. Richiede trasparenza, rifrazione maggiore di 1 e materiale non metallico. Approssimazione a un solo passaggio, senza rifrazioni interne multiple.',pOpticalExtent:'Semilarghezza della mappa vista dalla luce. Aumentala se parti della figura escono dalla zona delle ombre; riducila per avere più dettaglio.',
 pShadow:'Ombra dei granelli e degli strati attivi sul piano orizzontale. A zero il passaggio grafico è disattivato. Sul nero puro non è visibile.',pShadowHeight:'Quota del piano, indipendente dalla posizione della figura. Le parti sotto il piano non proiettano ombra.',pShadowSoftness:'Sfuma i bordi della proiezione. Anche la dimensione della luce scelta allarga la sfumatura.',pShadowLight:'Automatica usa la luce attiva più intensa sopra il piano. Puoi scegliere una sorgente precisa; spegnendola si spegne anche la sua ombra.',background:'Colore principale dello sfondo.',background2:'Secondo colore del gradiente o fondale.',bgAngle:'Ruota il gradiente di sfondo.',bgHeight:'Sposta in alto o in basso la transizione del fondale.',bgSoftness:'Allarga e ammorbidisce la transizione del fondale.',bgWash:'Aggiunge una zona più luminosa al centro del fondale.',bgShade:'Scurisce i bordi del fondale.',grounding:'Intensità complessiva di ombra e caustica sul fondale.',groundShadow:'Intensità dell’ombra proiettata sul fondale.',groundCaustic:'Intensità della luce concentrata sul fondale.',
 pCount:'Fino a due milioni di granelli. L’anteprima adattiva campiona le scene più dense e compensa la copertura. Le fibre hanno un conteggio indipendente.',pSize:'Diametro comune a 1080p: scala insieme granelli, quota con misura diversa e nodi. I rapporti della distribuzione restano invariati. Valori sotto 1 producono polvere fine; il cursore è più preciso alle misure piccole.',pSizeVar:'Varia il diametro di ogni granello intorno alla misura assegnata. Al massimo la variazione va da −85% a +85%. Puoi combinarla con Escursione dei diametri per ampliare l’intervallo.',pSprite:'Sagoma di ogni granello, distinta dalla forma dell’intera struttura.',pOpacity:'Regola la visibilità dei granelli e della superficie ricavata da una nuvola. Scie, fibre e crescita hanno controlli propri.',pSoftness:'Da 0 a 1 sfuma il bordo di ogni granello. Sopra 1 ne diffonde la luce sui pixel vicini, fino a fondere i granelli più fitti in una membrana.',
 pOpening:'A 0 il nucleo è sferico e senza foro. Aumentando apre gradualmente un anello. Le deformazioni restano indipendenti.',pThickness:'Raggio del corpo sferico o spessore del tubo dell’anello.',pFill:'A 0 distribuisce le particelle sulla superficie; a 1 le distribuisce anche dentro il volume.',pClumps:'Concentra la materia in addensamenti lungo la forma.',pLobes:'Numero dei lobi; agisce quando Profondità lobi è sopra 0.',pLobeDepth:'Fa crescere lobi sulla forma. A 0 elimina le sporgenze regolari.',
 pOrganic:'Intensità delle pieghe organiche del campo. A 0 conserva la base geometrica.',pFrequency:'Aumentando, le pieghe organiche diventano più fitte.',pDetail:'Numero di scale di dettaglio sovrapposte al campo organico.',pRough:'Quanto contano le scale più piccole del dettaglio.',pWarp:'Deforma il campo che genera le pieghe organiche.',pNeural:'Raggruppa i percorsi in fasci simili a connessioni neuronali.',pNodes:'Numero dei gruppi della rete; richiede Rete di percorsi sopra 0.',pConnect:'Avvolge e collega i fasci neuronali.',pSymmetry:'Ripete il campo in settori radiali. A 1 non impone simmetria.',
 pLife:'Intensità delle pulsazioni coordinate della materia.',pPulse:'Quante pulsazioni si completano nel loop.',pSignal:'Enfatizza segnali luminosi che attraversano i filamenti.',pPropagation:'Sfalsa l’arrivo delle pulsazioni tra le zone.',pCohesion:'Rende il campo organico più coordinato tra le particelle.',pRandom:'Irregolarità e sfasamento dei percorsi individuali.',pJitter:'Piccoli tremolii della materia.',pVortex:'Avvolge il nucleo in un vortice; il segno cambia il verso.',pReentry:'Da 0 a 1 richiama i granelli verso il nucleo. Tra 1 e 2 il flusso ripiega la superficie e ne arrotola il bordo. Usa Spessore e Apertura per modellare la cavità. Ampiezza del movimento regola quanto i granelli seguono il percorso.',pBreath:'Espande e contrae il nucleo insieme.',pTravel:'Ampiezza delle orbite lungo il percorso condiviso da superficie e granelli. A zero elimina la componente orbitale, lasciando le altre correnti e pulsazioni. Il controllo Movimento dei granelli ferma il moto locale nella posa attuale.',pMotionSoftness:'Riduce accelerazioni brusche, dettagli rapidi e microfluttuazioni.',pFollow:'Sfalsa la risposta delle fibre, come un ritardo elastico.',
 pOrbitOval:'Da orbite circolari a ellittiche.',pOrbitTilt:'Inclina i piani delle orbite.',pOrbitPrecession:'Fa oscillare i piani orbitali nel tempo.',pOrbitSpread:'Sfalsa le partenze delle orbite tra le particelle.',pOrbitDrift:'Sposta lentamente i centri delle orbite.',pWander:'Intensità delle correnti casuali periodiche.',pWanderScale:'Scala spaziale delle correnti casuali.',pWanderCycles:'Evoluzioni delle correnti in un loop.',pFlowBalance:'Allo 0% le zone si muovono insieme. Verso il 100% prevalgono traiettorie individuali.',pMotionSeed:'Sceglie una nuova coreografia deterministica, conservando la materia e i colori.',
 pTentacle:'Allunga la stessa materia in bracci; a 0 li disattiva.',pTentacleCount:'Numero dei bracci quando Tentacolarità è attiva.',pTentacleLength:'Quanto lontano si estendono i bracci.',pTentacleTaper:'Concentra la materia in bracci più stretti.',pTentacleCurl:'Avvolge i bracci; il segno inverte il verso.',pTentacleWave:'Ampiezza delle onde che scorrono lungo i bracci.',pTentacleCycles:'Numero delle onde dei tentacoli in un loop.',pSpaceWarp:'Piega nello spazio le traiettorie dei granelli. Aumenta l’intensità per allontanarle dall’orbita iniziale.',pWarpScale:'Scala delle pieghe nello spazio.',pWarpCycles:'Ripetizioni del warp nel loop.',pWarpTwist:'Avvolge le pieghe dello spazio in una torsione.',
 pAttract:'Forza con cui i poli richiamano la materia.',pRepel:'Forza con cui i poli allontanano la materia.',pMagnet:'Avvolge la materia attorno ai poli; il segno cambia verso.',pPoles:'Numero dei poli mobili del campo.',pRadius:'Distanza dei poli dal centro.',pField:'Ampiezza dell’area influenzata da ciascun polo.',pOuter:'Quantità di materia proiettata nei fasci esterni. A 0 li elimina.',pReach:'Estensione dei fasci esterni, quando attivi.',pBranches:'Numero dei fasci esterni, quando attivi.',
 pCycles:'Ripetizioni del moto del campo nel loop.',pDirection:'Inverte il verso del movimento del campo e delle scie.',pRhythm:'Alterna accelerazioni e rallentamenti. A 0 il ritmo è uniforme.',pPause:'Frazione del ciclo trascorsa in pausa.',pSpeedSpread:'Fa compiere a gruppi diversi un numero diverso di giri.',
 pTrailCount:'Numero di granelli che lasciano una scia. Per vedere le code, aumenta anche lunghezza e opacità delle scie.',pTrailLength:'Lunghezza temporale della scia. Il 25% conserva un quarto del percorso, il 100% un giro intero.',pTrailWidth:'Spessore a 1080p. Il cursore offre maggiore precisione sulle fibre più sottili.',pTrailOpacity:'Visibilità delle fibre, indipendente dai granelli.',pTrailFade:'Quanto rapidamente la coda si spegne verso la fine.',pTrailTaper:'Quanto la fibra si assottiglia verso la coda.',pTrailScatter:'Sfalsa il campionamento delle fibre rispetto ai granelli.',pTrailPersistence:'Mantiene luminosa anche la parte più vecchia della coda.',pTrailSoftness:'Sfuma i bordi delle fibre.',pTrailStraighten:'Stende gradualmente la traiettoria in un fascio lineare. Coda ne regola l’estensione; Rotazione orienta il fascio; i campi e gli impulsi rimangono attivi.',pTrailCoherence:'Avvicina i percorsi delle fibre per creare una trama coesa.',pTrailDensity:'Compensa l’accumulo di luce nelle trame dense. Con poche fibre corte non attenua nulla; aumenta il numero, la lunghezza o la persistenza delle scie per vedere la compensazione.',pTrailQuality:'Segmenti usati per ogni curva. Più segmenti rendono lisce le code lunghe; aumentano il costo del rendering.',
 pFiberSheen:'Orienta i riflessi secondo la direzione 3D dei fili. A 0 conserva la resa precedente. Richiede fibre visibili, Lucentezza e Risposta alle luci sopra 0.',pFiberSpread:'Da un riflesso stretto e lucido a una fascia luminosa diffusa. Agisce con Riflesso setoso sopra 0; anche rugosità e dimensione delle luci lo ammorbidiscono.',
 pColorMode:'Sceglie se il colore segue ogni particella, la forma, i fasci oppure una posizione nello spazio.',pColorScatter:'Mescola la palette assegnando colori individuali alle particelle.',pLumaVar:'Varia la luminosità dei singoli granelli senza cambiare la palette.',pDepthFade:'Attenua la materia più lontana dalla vista.',pLighting:'Allo 0% i granelli mostrano il colore della palette. Al 100% ricevono pienamente luce, riflessi metallici e iridescenza.',
 environment:'Sceglie la luce ambientale riflessa. Studio è neutro; gli altri ambienti possono aggiungere dominanti.',
 'bg-mode':'Sceglie fondo uniforme, gradiente, fondale o trasparenza per PNG.',
 'material-picker':'Applica una combinazione di parametri della materia.', 'light-rig':'Sostituisce le luci con uno schema pronto.', 'guide-kind':'Sceglie come disegnare il percorso: mano libera, orbita o linea.',
};
const FORCE={strength:'Valori positivi attirano, negativi respingono. A 0 il punto non sposta la materia.',radius:'Distanza di influenza del punto.',swirl:'Fa orbitare la materia attorno al punto; il segno cambia verso.',x:'Posizione orizzontale del punto nella scena.',y:'Posizione verticale del punto nella scena.',z:'Profondità del punto nella scena.',enabled:'Attiva o disattiva questo punto senza eliminarlo.'};
const GUIDE={coverage:'Percentuale stabile di particelle influenzate dal percorso.',strength:'A 3: Segui aggancia le particelle selezionate anche da lontano; Evita impedisce loro di entrare nel tubo attorno alla curva. Tempo libero può sospendere il vincolo.',radius:'Con Evita è il raggio del tubo protetto; con Segui regola il richiamo morbido, superato dall’aggancio massimo.',adherence:'A 1 elimina il movimento libero rispetto al percorso; Distanza di satellite resta indipendente.',orbitRadius:'Distanza della materia dal centro della curva: a 0 la segue direttamente.',orbitTurns:'Giri della materia attorno alla curva.',cycles:'Ripetizioni del moto lungo il percorso in un loop.',phase:'Sposta il punto di partenza del movimento.',release:'Percentuale del ciclo in cui le particelle restano libere dal percorso.',softness:'Rende più graduali entrata e uscita dall’influenza.',z:'Sposta il percorso in profondità.',closed:'Unisce la fine all’inizio del percorso.',enabled:'Attiva o disattiva il percorso senza cancellarlo.',direction:'Inverte il verso lungo il percorso.',mode:'Segui attira e accompagna; Evita respinge dalla linea.'};
const LIGHT={enabled:'Accende o spegne questa sorgente.',power:'Intensità di questa luce. A 0 la sorgente non illumina.',range:'Distanza raggiunta dalla luce dal suo centro, in unità di scena. La luce cala gradualmente fino al bordo. A zero illumina a qualsiasi distanza.',color:'Colore della sorgente: influenza sia la materia sia i suoi riflessi.',x:'Posizione orizzontale della luce.',y:'Altezza della luce.',z:'Profondità della luce: positiva davanti, negativa dietro.',size:'Dimensione della sorgente e ampiezza del riflesso.',length:'Lunghezza della sorgente.',roll:'Rotazione della sorgente sul suo piano.',softness:'Diffusione dei bordi della sorgente.',cone:'Ampiezza del cono del faretto.',grid:'Numero di elementi della sorgente a griglia.',type:'Forma della sorgente luminosa.',visible:'Mostra direttamente la sorgente anche nel render.'};
const TRACK={pace:'Varia la velocità dentro ogni giro. Zero è uniforme; aumentando alterna accelerazioni e rallentamenti senza invertire il percorso.',pacePhase:'Posizione del tratto più veloce dentro il ciclo, da 0 a 360 gradi. Agisce con Accelerazione sopra zero.',hold:'Frazione di ogni ciclo trascorsa in pausa, con ripartenza e arresto morbidi. Le ripetizioni e la durata totale restano invariate.',enabled:'Attiva questa animazione senza modificare il valore di base.',amplitude:'Quanto si allontana dal valore di base durante l’oscillazione.',cycles:'Ripetizioni di questa animazione nel loop.',phase:'Sposta la partenza dell’animazione rispetto alle altre.',direction:'Inverte il verso di questa animazione.',curve:'Sceglie come accelera e rallenta l’oscillazione.',axis:'Asse attorno al quale orbita la luce.',mode:'Oscillazione va e torna; Giro completo o Scorrimento continuo procede sempre nello stesso verso.'};
Object.assign(HELP,{
 finishWarpAmount:'Sposta i pixel del risultato. Aumenta poco alla volta: valori alti possono ripiegare e ripetere parti dell’immagine.',
 finishWarpLayers:'Ripete la deformazione dentro lo stesso fotogramma, fino a sei passaggi. Non conserva i fotogrammi precedenti.',
 finishWarpDecay:'Regola quanto spostamento rimane dopo ogni passaggio. Allo 0% agisce solo il primo, al 100% ogni passaggio mantiene la stessa ampiezza.',
 finishWarpNeutral:'Valore del canale che lascia il pixel al suo posto. I valori inferiori e superiori lo spostano in versi opposti. Agisce sui canali RGB, alfa e luminanza.',
 finishWarpGainX:'Moltiplica lo spostamento orizzontale. Zero blocca questo asse, i valori negativi invertono il verso.',
 finishWarpGainY:'Moltiplica lo spostamento verticale. Zero blocca questo asse, i valori negativi invertono il verso.',
 finishWarpImage:'Allo 0% l’immagine segue un campo ondulato. Al 100% lo spostamento segue le differenze di colore nel fotogramma.',
 finishWarpMotion:'Fa evolvere il campo quando premi Riproduci. Zero mantiene il filtro fermo.',
 finishPrintNegative:'A zero conserva le tracce luminose. Verso uno inverte il colore composto: le luci diventano inchiostro scuro e il fondo nero diventa chiaro. Lo sfondo trasparente conserva la sua trasparenza.',
 finishGlassSize:'Distanza tra le scanalature o le lenti. Più piccolo crea una trama più fitta.',
 finishGlassShine:'Aggiunge il riflesso della lastra anche sullo sfondo opaco. Portalo a zero per conservare il nero.',
 finishGlassDispersion:'Separa leggermente i colori lungo la rifrazione. Zero mantiene i canali uniti.',
 finishGlitchSizeRandom:'Rende irregolari le altezze delle zone e, in modalità Blocchi, anche le larghezze.',
 finishGlitchWidth:'Larghezza delle zone in modalità Blocchi. Bande e Colonne attraversano invece tutta l’immagine.',
 finishGlitchRhythm:'Varia gli intervalli tra gli impulsi durante il loop, mantenendo il raccordo finale.',
 finishGlitchScatter:'Sfalsa il momento degli impulsi fra le diverse zone: da un colpo sincronizzato a interruzioni sparse.',
 finishGlitchRenew:'Cambia le zone e gli spostamenti a ogni impulso. Usa almeno due impulsi per vedere disposizioni diverse nello stesso loop.',
 finishGlyphRandom:'Allo 0% il filtro sceglie i caratteri in base alla luminosità. Alzando il valore aumenta la probabilità di usare un segno casuale.',
 finishGlyphFontRandom:'Mescola i quattro font disponibili fra le celle. A zero usa soltanto il font scelto.',
 finishGlyphRhythm:'Rende meno regolari e più sfalsati i cambi animati. Richiede Variazione animata sopra zero e Riproduci.',
 finishGlyphJitter:'Sposta ogni segno all’interno della sua cella. Dimensioni e rotazione hanno cursori indipendenti.'
});
const shapeDependencies=[
 [['lobes'],['lobeAmount',.18]],
 [['pLobes'],['pLobeDepth',.24]],
 [['pFrequency','pDetail','pRough','pWarp'],['pOrganic',.38]],
 [['pOrganic','pFrequency','pDetail','pRough','pWarp','pTentacle','pTentacleCount','pTentacleLength','pTentacleTaper','pTentacleCurl'],['grainDispersal',.4]],
 [['holeX','holeY','holeShape','holeAspect'],['hole',.24]],
 [['cutX','cutY','cutAspect'],['cut',.25]],
 [['waveScale'],['waves',.13]],
 [['rimRound'],['cut',.35],['hole']],
 [['loopKnot','loopRadius','loopTube','loopFlat','loopTwist','loopWave','loopTurns','loopPhase','loopBands','loopBandCount','loopBandAxis'],['loopAmount',.72]],
 [['loopTurns'],['loopKnot',.67]],
 [['loopTwist'],['loopFlat',.63]],
 [['loopBandCount','loopBandAxis'],['loopBands',.65]],
 [['structPetalCount'],['structRadial',.63],['structFan'],['structScallop'],['structStagger'],['structRuffle']],
 [['structPetalWidth'],['structRadial',.63],['structFan']],
 [['structFanBias'],['structFan',.68]],
 [['structFoldCount'],['structFold',.22]],
 [['structThickness','structTaper'],['structShell',.76],['structFan']],
 [['structWeft','structWeave'],['structFibres',.73]],
 [['structSliceCount','structSliceWidth'],['structSlices',.74]],
 [['structLayerCount','structLayerWidth'],['structLayers',.74]],
 [['cellCount','cellMagnet','cellPull','cellLean','cellSize','cellSizeVariation','cellExposure','cellStretch','cellBreath','cellBreathPhase'],['cellBubbles',.8]],
 [['cellSpineCount','cellSpineLength','cellSpineWidth','cellSpineTaper','cellSpineBend','cellSpineVariation','cellFlex','cellSpinePhase'],['cellSpines',.8]],
 [['cellSpread','cellJoin','cellSeed'],['cellBubbles',.8],['cellSpines']],
 [['petalRows'],['petalCoverage',.65]],
 [['petalWeaveTurns'],['petalWeave',.48]],
 [['petalFlowPhase'],['petalFlow',.42]],
 [['petalDirectionSpread'],['petalCoil',.42],['petalReentry'],['petalCurl'],['petalWander']],
 [['petalContactGap','petalContactStiffness','petalContactPasses'],['petalCollision',.65],['petalSphereCollision']],
 [['filBaseHeight','filBaseCurve','filBaseBlend'],['filBaseWidth',.65]],
 [['filCurlTurns'],['filCurl',.5]],
 [['filClumps','filSpread'],['filClump',.58]],
 [['filBranchLength','filBranchSpread'],['filBranchAmount',.36]],
 [['pCloudRadius'],['pCloudHalo',.54]],
 [['pNodes','pConnect'],['pNeural',.7]],
 [['pTentacleCount','pTentacleLength','pTentacleTaper','pTentacleCurl','pTentacleWave','pTentacleCycles'],['pTentacle',.65]],
 [['pReach','pBranches'],['pOuter',.63]],
 [['pCellDensity','pCellSize','pCellVariation','pCellAspect','pCellRelief','pCellLight'],['pCellAmount',.72]]
];
const shapeDependenciesByKey=new Map();
for(const [keys,...parents] of shapeDependencies){
 for(const key of keys){
  if(!shapeDependenciesByKey.has(key))shapeDependenciesByKey.set(key,[]);
  shapeDependenciesByKey.get(key).push(parents);
 }
}
const cellularGeometry=new Set(Object.keys(CELLULAR_HELP).filter(key=>!['cellMorph','cellPearl','cellFilm','cellColorSpread'].includes(key)));
const filaments=key=>key.startsWith('fil')&&!key.startsWith('film')&&key!=='filLength';
function shapeSupport(s,key){
 const needs=[];
 if(!cloudBody(s)&&['pOuter','pReach','pBranches'].includes(key))needs.push([['grainDispersal',.4]]);
 const localLength=key==='fieldFiberLength';
 if(localLength&&s.pLiving===4){
  if(s.pVeilFromForm&&(s.pVeilMorph<.12||s.motions?.pVeilMorph?.enabled)){
   const kind=s.pVeilSourceKind===4?0:s.pVeilSourceKind||0;
   return shapeSupport({...s,pLiving:kind,engine:kind?'particles':'solid'},key);
  }
  return {message:'Questa scena mostra lamine. La lunghezza locale agisce sui filamenti con una radice e una punta libera.',patch:null};
 }
 const filament=localLength||key==='filLength'||filaments(key);
 const botanical=filament&&(botanicalActive(s)||botanicalMotion(s));
 const botanicalWind=key==='filWind'&&botanical;
 if(filament&&!botanicalWind&&cloudBody(s)&&!usesBotanicalWeb(s)&&!usesCloudFilaments(s)){
  if(!parameterHasSignal(s,'pCount'))return {message:'Aumenta Numero di granelli per ancorare i filamenti.',patch:null};
  if(!parameterHasSignal(s,'pOpacity'))return {message:'Aumenta Opacità dei granelli per ancorare i filamenti alla nuvola.',patch:null};
 }
 if(localLength){
  const receives=k=>parameterHasSignal(s,k)||s.parameterRoutes?.some(route=>route.enabled!==false&&route.target===k&&route.depth!==0);
  if(!receives('filLength'))return {message:'Aumenta la lunghezza di base in Forma → Fibre e ramificazioni → Filamenti su superficie.',patch:{filLength:.28}};
  if((s.filOpacity??1)===0&&!receives('filOpacity'))return {message:'Aumenta Opacità dei filamenti per vedere la variazione della loro lunghezza.',patch:{filOpacity:1}};
  return null;
 }
 if(cellularGeometry.has(key))needs.push([['cellMorph',.8]]);
 if(key==='cellPull'||key==='cellLean')needs.push([['cellMagnet',1]]);
 if(key.startsWith('petal')&&key!=='petalAmount')needs.push([['petalAmount',.62]]);
 if(filament&&key!=='filLength'&&!botanicalWind)needs.push([['filLength',.28]]);
 needs.push(...(shapeDependenciesByKey.get(key)||[]));
 if(!needs.length)return null;
 const missing=needs.filter(alternatives=>!alternatives.some(([parent])=>parameterHasSignal(s,parent)));
 if(!missing.length)return null;
 const label=parent=>CONTROL_NAMES[parent]||META[parent][0];
 const names=missing.map(alternatives=>alternatives.map(([parent])=>label(parent)).join(' o '));
 return {message:'Aumenta '+names.join(' e ')+'.',patch:Object.fromEntries(missing.map(alternatives=>alternatives[0]))};
}

// Conditions are explanatory: controls remain editable so a disabled effect can
// be prepared without altering the user's composition or enabling it silently.
function trailMaterial(s){
 return cloudBody(s)&&!s.pLiving&&!s.pVolumeContinuity&&s.pTrailCount>0&&s.pTrailLength>0&&s.pTrailOpacity>0;
}
function hasHostedGrains(s){
 return hasBotanicalGrowth(s)||trailMaterial(s)||
  (!cloudBody(s)&&s.thinShell>=.999&&!s.grainDispersal)||
  (s.pVolumeContinuity>0&&s.pVolumeSource!==2&&(!cloudBody(s)||s.pVolumeSource===1||!s.volumeSourceVersion));
}
const grainMaterialKeys=['pCount','pSize','pSizeVar','pSizeSpread','pSizeBias','pSoftness','pLargeCount','pSizeRatio','pColorScatter','pLumaVar'];
function missingTrailSetup(s,key){
 if(!/^pTrail[A-Z]/.test(key))return;
 const patch={};
 if(!hasGrainLayer(s)&&!trailMaterial(s))patch.sceneGrains=.65;
 if(!cloudBody(s)&&!parameterHasSignal(s,'grainDispersal'))patch.grainDispersal=.35;
 if(key!=='pTrailCount'&&!s.pTrailCount)patch.pTrailCount=1600;
 if(key!=='pTrailLength'&&!s.pTrailLength)patch.pTrailLength=.15;
 if(key!=='pTrailOpacity'&&!s.pTrailOpacity)patch.pTrailOpacity=.58;
 if(Object.keys(patch).length)return patch;
}
const gardenInputs={
 bioBranches:'bioTree',bioLevels:'bioTree',bioAngle:'bioTree',bioLeaves:'bioTree',
 bioFold:'bioFan',bioLayers:'bioFan',bioLaminae:'bioFan',bioLift:'bioSmoke',bioNet:'bioSmoke',bioIso:'bioCoral'
};
export function controlCondition(s,key,selection){
 if(key==='bioTrails'&&(!s.pTrailCount||!s.pTrailLength||!s.pTrailOpacity))return 'Per le scie servono quantità, lunghezza e opacità sopra zero.';
 if(key==='bioTransfer'&&growing(s)){
  if(!botanicalActive(s)&&!botanicalMotion(s)&&!surfaceWebWeights(s).some(Boolean))return 'Attiva una ragnatela o fai crescere rami prima di spostare le radici.';
  if(!s.bioAttach)return 'Aumenta Adesione alla sorgente per spostare le radici.';
 }
 if(key==='bioSupport'&&(botanicalActive(s)||botanicalMotion(s)||surfaceWebWeights(s).some(Boolean)||hasSource(s,'bioCubes')||hasSource(s,'bioTrails')))return '';
 if((key==='bioTurn'||key==='bioFlex')&&hasSource(s,'bioCubes'))return '';
 if(key==='bioCubes'||key==='bioTrails'||key==='bioSites'&&(s.bioCubes>0||s.motions?.bioCubes?.enabled))return '';
 if(s.bioTrails>0&&/^pTrail(Length|Width|Count|Opacity|Fade|Taper|Scatter|Straighten)$/.test(key))return '';
 if(key.startsWith('bio')&&!bioSources.includes(key)){
  const source=gardenInputs[key];
  if(source&&!hasSource(s,source))return 'Attiva '+({bioTree:'Ramificazione',bioFan:'Crescita differenziale',bioSmoke:'Colonna di fumo',bioCoral:'Corallo'})[source]+' in Crescita e simulazioni.';
  if(key==='bioCompetition'&&!['bioWater','bioLenia','bioSwarm'].some(k=>hasSource(s,k)))return 'Attiva Colonie, Onde nel liquido o Sciame.';
  if(!growing(s))return 'Scegli una crescita in Forma → Crescita e simulazioni.';
  if(key==='bioRepel'&&!hasSource(s,'bioFan')&&s.bioSites<2)return 'Usa almeno due punti di germinazione o attiva le lamine.';
  return '';
 }
 if((s.bioSwarm>0||s.bioSmoke>0)&&['pOpacity','pSize'].includes(key))return '';
 if(s.bioCoral>0&&['growthFeed','growthKill','growthDiffusion','growthAge','growthSeed'].includes(key))return '';
 if(key==='growthCycles'&&growing(s)&&s.bioFlow>0)return '';
 if(hasHostedGrains(s)){
  if(key==='sceneGrains'&&!parameterHasSignal(s,'pCount'))return 'Imposta un numero di granelli maggiore di zero.';
  if(key==='pTrailCount'&&trailMaterial(s))return '';
  if(grainMaterialKeys.includes(key)){
   if(!hasGrainLayer(s))return 'Porta Superficie ↔ granelli sopra zero in Forma.';
   if(key!=='pCount'&&!parameterHasSignal(s,'pCount'))return 'Imposta un numero di granelli maggiore di zero.';
   if(key==='pSizeBias'&&!parameterHasSignal(s,'pSizeSpread'))return 'Aumenta Escursione dei diametri sopra zero.';
   if(key==='pSizeRatio'&&!parameterHasSignal(s,'pLargeCount'))return 'Scegli quanti granelli usano una misura diversa, in Distribuzione dimensioni.';
   return '';
  }
 }
 const grainsOnly=/^p(?:Link[A-Z]|NodeRatio|SizeBias|Cell[A-Z]|DistributionCells|Organic|Frequency|Detail|Rough|Warp|Travel|Orbit|Tentacle|Wander|SpaceWarp|Vortex|Counterflow|Reentry|Breath|Life|Random|Jitter)/.test(key);
 if(grainsOnly&&!s.pLiving&&!s.pVolumeContinuity&&(!hasGrainLayer(s)&&!cloudBody(s)||botanicalActive(s)&&!s.pCount&&key==='pWarp'))
  return 'Mostra i granelli in Forma per vedere questo controllo.';
 const trails=missingTrailSetup(s,key);
 if(trails){
  const names={sceneGrains:'granelli',grainDispersal:'ampiezza del movimento',pTrailCount:'quantità',pTrailLength:'lunghezza',pTrailOpacity:'opacità'};
  return 'Per le scie aumenta '+Object.keys(trails).map(k=>names[k]).join(', ')+'.';
 }
 if(['fieldX','fieldY','fieldZ','fieldRadius','fieldSoftness','fieldAngle','fieldTilt','fieldSeed'].includes(key)&&
  !['fieldShift','fieldTwist','fieldTint','fieldDensity','fieldFiberLength','fieldGrainSize'].some(k=>parameterHasSignal(s,k)))return 'Scegli cosa modifica il campo. Prova lo spostamento locale.';
 if(['filmDuo','filmChroma'].includes(key)&&!parameterHasSignal(s,'thinFilm')&&!parameterHasSignal(s,'pFilm'))return 'Attiva la pellicola o aumenta l’iridescenza.';

 if(key==='structWeaveCupLight'){
  if(!parameterHasSignal(s,'pLighting'))return 'Attiva la risposta alle luci per illuminare i noduli.';
  if(!s.lights?.some(l=>l.enabled&&l.power>0))return 'Accendi una luce nella scena per illuminare le coppe.';
  if(s.transparency>=1)return 'Riduci la trasparenza per vedere le pareti delle coppe.';
 }
 const context=selectionSupport(s,key,selection);
 if(context)return context.message;
 const support=structureSupport(s,key)||shapeSupport(s,key);
 if(support)return support.message;
 const positive=k=>parameterHasSignal(s,k);
 const need=(k,text)=>positive(k)?'':text;
 const particles=hasGrainLayer(s),surface=grainMix(s)<1||s.motions?.sceneGrains?.enabled;
 if(key==='sceneGrains'&&(s.pLiving>0||s.veilAmount>0||s.motions?.veilAmount?.enabled)&&!positive('pCount'))return 'Imposta un numero di granelli maggiore di zero.';
 if(key==='fieldGrainSize'&&!particles)return 'Porta Superficie ↔ granelli sopra zero in Forma.';
 if(key==='fieldDensity'&&!positive('pVolumeContinuity'))return 'Aumenta Continuità del volume.';
 if(key==='fieldTint'&&s.palette?.length<2)return 'Aggiungi un secondo colore nella palette.';
 if(/^dyn[A-Z]/.test(key)&&key!=='dynAmount'&&!positive('dynAmount'))return 'Aumenta l’intensità della dinamica.';
 if(['dynWindAngle','dynGust','dynFrequency','dynTurbulence'].includes(key)&&!positive('dynWind'))return 'Aumenta Vento.';
 if(key==='dynFloorY'&&!positive('dynFloor'))return 'Attiva il piano di contatto.';
 if(/^dynObstacle(X|Y|Z|Size|Aspect)$/.test(key)&&!positive('dynObstacle'))return 'Scegli un ostacolo.';
 if(key==='dynObstacleAspect'&&s.dynObstacle===1)return 'L’altezza relativa agisce con scatola e capsula.';
 if(['dynBounce','dynFriction','dynMargin'].includes(key)&&!positive('dynFloor')&&!positive('dynObstacle'))return 'Attiva un piano o un ostacolo per vedere il contatto.';
 if(key==='dynFields'&&![...s.forcePoints||[],...s.forcePaths||[]].some(f=>f.enabled&&Math.abs(f.strength||0)>1e-6))return 'Posiziona un campo attivo in Interazione → Campi.';
 if(key==='thickness'&&!particles&&!['transparency','translucency','scattering','subsurface','iridescence'].some(positive))return 'Aumenta la trasparenza per vedere lo spessore ottico.';
 if(key==='botLeafGrowth'&&!positive('botLeaves'))return 'Aumenta la quantità di foglie.';
 if(key==='wallThickness'&&!positive('hollow'))return 'Apri una cavità nella materia.';
 if(key==='coatRoughness'&&!positive('coat'))return 'Aumenta la vernice.';
 if(key==='anisotropyAngle'&&!positive('anisotropy'))return 'Aumenta i riflessi allungati.';
 if(['textureDepth','textureScale','textureOrganic','textureAngle','textureRandomness','textureWarp','textureLink','texturePatch','textureSeed'].includes(key)&&!['textureWrinkles','textureFolds','textureRipples','textureWear','surfaceTexture'].some(positive))return 'Aggiungi rilievo, per esempio Grinze.';
 if(['colorLayerScale','colorLayerShift','colorLayerMix'].includes(key)&&!positive('colorLayers'))return 'Aumenta Strati di colore.';
 if(/^colorWave/.test(key)&&key!=='colorWaveAmount'&&!positive('colorWaveAmount'))return 'Aumenta Onde di colore.';
 if(['bgHeight','bgSoftness','bgWash','bgShade'].includes(key)&&s.bgMode!=='studio')return 'Scegli Fondale morbido.';
 if(key==='grainSize'&&!positive('grain'))return 'Aumenta la grana.';
 if(['gradientScale','gradientAngle','gradientOffset','colorSoftness','colorWaveAmount','colorLayers','colorLayerScale','colorLayerShift','colorLayerMix','colorWaveHeight','colorWaveRadius','colorWaveSwirl','colorWaveBands','colorWaveWarp','colorWavePhase'].includes(key)&&s.palette?.length<2)return 'Aggiungi un secondo colore nella palette.';
 if(['hollow','wallThickness','fullness'].includes(key)&&!['transparency','scattering','translucency','subsurface'].some(positive))return 'Aumenta Trasparenza o Diffusione interna.';
 if(['dispersion','absorption','tintStrength','environmentRefraction'].includes(key)&&!positive('transparency'))return 'Aumenta la trasparenza.';
 if(['pVolumeSkin','pVolumeLattice','pVolumeDroplets','pVolumePitch','pVolumeCohesion','pVolumeViscosity','pVolumeBounce','pVolumeDensity','pVolumePorosity','pVolumeScale','pVolumeGrain','pVolumeSmoke','pVolumePleat','pVolumeRoll','pVolumeTurbulence','pVolumeFilaments'].includes(key)&&!positive('pVolumeContinuity'))return 'Aumenta Continuità del volume.';
 if(key==='scatterDirection'&&!positive('scattering')&&!positive('translucency')&&!positive('subsurface'))return 'Aumenta la diffusione interna.';
 if(['groundShadow','pShadow','grounding'].includes(key)&&s.bgMode==='solid'&&s.background==='#000000')return 'Scegli un fondale più chiaro per vedere l’ombra.';
 if(key==='filmIslands'&&!positive('filmPattern'))return 'Aumenta Venature di interferenza.';
 if(['filmIslands','filmThickness','iridShift','iridScale','filmPattern','pFilmScale','pFilmVariation'].includes(key)&&!positive('thinFilm')&&!positive('pFilm')&&!positive('iridescence'))return 'Attiva la pellicola o aumenta l’iridescenza.';
 if(key==='pLighting'&&!particles&&!positive('structWeaveNodes')&&!positive('veilAmount')&&!positive('structWeaveMembrane')&&!positive('structWeaveCradle'))return 'Porta Superficie ↔ granelli sopra zero in Forma.';
 const cloudSurface=cloudBody(s)&&!s.pLiving&&surface;
 const movingGrains=['pCycles','pMotionSoftness','pFollow','pCohesion','pPulse','pSignal','pPropagation','pMotionSeed','pRhythm','pPause','pSpeedSpread','pAttract','pRepel','pMagnet','pPoles','pRadius','pField'].includes(key);
 if(!particles&&!cloudSurface&&(movingGrains||['pCloudCore','pSizeVar','pSizeSpread','pLargeCount','pSoftness','pGrainSpacing','pGroupSpacing','pCellAmount','grainDispersal'].includes(key))&&!s.pVolumeContinuity)return 'Porta Superficie ↔ granelli sopra zero in Forma.';
 if(movingGrains&&!positive('grainDispersal')&&!s.pVolumeContinuity&&!s.pLiving)return 'Aumenta Ampiezza del movimento in Movimento.';
 if(key==='edge'&&!surface)return 'Il bordo sfumato segue la superficie. Riduci la quota di granelli.';
 if(key==='structDelay'&&!['structFlap','structBreath','structGrowth','structCurl'].some(positive))return 'Attiva un movimento delle lamine per vedere il ritardo.';
 if(['structSpiral','structFlowPhase'].includes(key)&&!['structRadial','structSlices','structFold','structLayers','structFibres','structWeft','structGrowth','structScallop','structRuffle'].some(positive))return 'Aggiungi divisioni o pieghe per vedere il percorso sulla superficie.';
 if(key==='structShell'&&!['hole','cut','transparency','structSlices','structRadial','structFibres','structWeft'].some(positive))return 'Apri una sezione per vedere l’interno del guscio.';
 if(['rotateX','rotateY','rotateZ','twist','fieldTwist'].includes(key)&&!particles&&!s.baseForm&&s.stretchX===s.stretchY&&s.stretchY===s.stretchZ&&
  !['pLiving','pVolumeContinuity','deform','waves','filLength','hole','cut','bendX','bendY','asymmetry','loopAmount','cellMorph','petalAmount','lobeAmount','structSlices','structRadial','structLayers','structFold','structFibres','structWeave','structWeft','fractalAmount','veilAmount','growthAmount','botGrowth','botBranchGrowth','botFlowerGrowth','botLeafGrowth','fieldShift','surfaceTexture','textureWear','textureFolds','textureWrinkles'].some(positive)&&s.palette?.length===1&&!s.forcePoints?.length&&!s.forcePaths?.length)return 'Una sfera uniforme appare identica quando ruota. Prova una deformazione.';
 if(key==='groundCaustic'&&!positive('transparency'))return 'Rendi la materia trasparente per far passare la luce.';
 if(key==='thickness'&&!['transparency','pVolumeContinuity','translucency','scattering'].some(positive))return 'Lo spessore ottico si vede quando la luce attraversa la materia.';
 if(key==='pColorScatter'&&s.palette?.length<2)return 'Aggiungi un secondo colore nella palette.';
 if(key==='pFollow'&&!positive('pLiving')&&!positive('pTrailLength'))return 'Attiva una rete di fibre o una scia.';
 if(key==='pMotionSeed'&&!['pWander','pSpaceWarp','pVortex','pRandom','pJitter','pVolumeContinuity'].some(positive))return 'Aumenta la deriva per vedere una traiettoria diversa.';
 if(key==='finishFeather'&&(!s.finishRegionsEnabled||!s.finishRegions?.length))return 'Attiva Aree e disegna almeno un riquadro.';
 if(['thinFilm','filmFlow','filmSwirl','filmCycles'].includes(key)&&!positive('iridescence')&&!positive('pFilm')&&!positive('cellPearl'))return 'Aumenta Iridescenza per vedere i colori della pellicola.';
 if(key==='filmCycles'&&!positive('filmFlow')&&!positive('filmSwirl'))return 'Aumenta lo scorrimento della pellicola.';
 if(key==='speed'&&!Object.values(s.motions||{}).some(m=>m.enabled)&&!s.environmentRotate&&!s.dynAmount&&!particles&&!s.filmFlow&&!s.filmSwirl&&!s.lights?.some(l=>l.pulse?.enabled||l.orbit?.enabled))return 'La velocità regola la riproduzione. Anima un parametro per vederla.';

 if(['pColorMode','pColorScatter','pLumaVar','pDepthFade','pLinks','pTrailCount','pOpacity','pCount','pSize'].includes(key)&&!particles&&!(cloudSurface&&['pCount','pOpacity'].includes(key)))return 'Porta Superficie ↔ granelli sopra zero in Forma.';
 if(['pCount','pSize'].includes(key)&&!positive('pOpacity')&&!s.motions?.pOpacity?.enabled)return 'Aumenta Opacità dei granelli per vederli.';
 if(key==='pSize'&&!positive('pCount'))return 'Imposta un numero di granelli maggiore di zero.';
 if(['pSheetRoll','pSheetTurns','pSheetFray','pFill'].includes(key)&&!particles&&!cloudSurface)return 'Porta Superficie ↔ granelli sopra zero in Forma.';
 if(key==='refraction'&&!positive('transparency'))return 'Aumenta Trasparenza per vedere la rifrazione.';
 if(key==='dispersion'&&!surface&&!positive('pLighting'))return 'Attiva Risposta alle luci per separare i colori sui granelli.';
 if(key==='refraction'&&!surface&&!positive('pLighting')&&!positive('pCaustic'))return 'Attiva Risposta alle luci per vedere l’indice dei granelli.';
 if(key==='pCaustic'&&(!particles||!positive('transparency')||s.refraction<=1||s.metal>=1||!s.lights?.some(l=>l.enabled&&l.power>0&&l.y>s.pShadowHeight)))return 'Servono granelli trasparenti, indice sopra 1 e una luce sopra il piano.';
 if(['pSelfShadowSoftness','pSelfShadowBias'].includes(key)&&!positive('pSelfShadow'))return 'Aumenta Ombre di contatto in Luci.';
 if(key==='pOpticalExtent'&&!positive('pSelfShadow')&&!positive('pCaustic'))return 'Attiva ombre reciproche o caustiche.';
 if((key==='grainDispersal'||/^p(?:Orbit|Travel|Vortex|Counterflow|Wander|SpaceWarp|Warp[A-Z]|Reentry|Breath|Life|Random|Jitter|MotionSoftness|Rhythm|Pause|SpeedSpread|TentacleWave|TentacleCycles)/.test(key))&&s.grainMotion===false)return 'Riprendi Movimento dei granelli in Movimento.';
 if(/^p(?:Orbit|Travel|Vortex|Counterflow|Wander|SpaceWarp|Warp[A-Z]|Reentry|Breath|Life|Random|Jitter)/.test(key)&&!positive('grainDispersal'))return 'Aumenta Ampiezza del movimento in Movimento.';
 if(['filBaseWidth','filBaseHeight','filBaseCurve','filRibbon'].includes(key)&&!(s.filWidth>.02))return 'Aumenta lo spessore dei filamenti per distinguere il profilo.';
 if(key.startsWith('finishPrint')&&(!s.finishFeedback||!s.finishFeedbackLumen))return 'Attiva Persistenza e aumenta Impronte luminose.';
 if(key.startsWith('finishPrint')&&key!=='finishPrintLife'&&s.finishPrintLife<=0)return 'Imposta Dimezzamento della luce sopra zero.';
 if(key.startsWith('finishFeedback')&&key!=='finishFeedback'&&!s.finishFeedback)return 'Attiva la persistenza dei fotogrammi in Filtri.';
 if(key==='pCloudCore'&&!s.pFill)return 'Aumenta il riempimento per distribuire i granelli dentro il nucleo.';
 if(key==='pTrailForkSpread'&&!positive('pTrailFork'))return 'Aumenta Quota di scie ramificate.';
 if(['pTrailPulse','pTrailPulseWidth','pTrailStraighten'].includes(key)&&!s.pTrailCount)return 'Attiva le scie in Forma → Scie.';
 if(/^pTrail[A-Z]/.test(key)&&key!=='pTrailCount'&&(!s.pTrailCount||key!=='pTrailOpacity'&&!s.pTrailOpacity))return 'Aumenta Quantità e Opacità delle scie.';
 if(key==='pTrailDensity'&&trailLightCompensation(s)===1)return 'Aumenta le scie per vedere la compensazione della luce.';
 if(/^pLink[A-Z]/.test(key)&&!positive('pLinks'))return 'Aumenta Visibilità dei fili.';
 if(['pSheetTurns','pSheetFray'].includes(key)&&!positive('pSheetRoll'))return 'Aumenta Avvolgimento a strati.';
 if(key==='pLinkTurns'&&!positive('pLinkSurface'))return 'Aumenta Percorso sulla distribuzione.';
 if(cloudBody(s)&&!s.pLiving&&['pSkin','pSkinScale','pSkinThickness','pSkinFollow','pSkinOpening','pSkinOffset','pLivingBlend','pSurfaceBind','pLivingOcclusion','pInflate','pContract','pBundleDelay','pElastic','pBend','pVolumeHold','pSelfContact','pContactClearance','pThreadOpacity','pThreadWidth','pStrands','pWeft','pBundleAmount','pBundles','pBundleSpread','pFray','pFoldCount','pFoldDepth','pPores','pPoreCount'].includes(key))return 'Attiva Superficie connessa alle particelle in Forma → Pelle.';
 if(['pSkinThickness','pPores','pPoreCount'].includes(key)&&!positive('pSkin'))return 'Aumenta la visibilità della pelle.';
 if(['pSkinScale','pSkinFollow','pSkinOpening','pSkinOffset','pBundleAmount','pBundles','pBundleSpread','pFray','pFoldCount','pFoldDepth'].includes(key)&&!positive('pSkin')&&!positive('pThreadOpacity'))return 'Aumenta la visibilità della pelle o l’opacità dei fili della pelle.';
 if(key==='pSkinFollow'&&!positive('pCount'))return 'Aggiungi granelli in Forma.';
 if(['pThreadWidth','pStrands','pWeft'].includes(key)&&!positive('pThreadOpacity'))return 'Aumenta l’opacità dei fili della pelle.';
 if(['pBundles','pBundleSpread'].includes(key)&&!positive('pBundleAmount'))return 'Aumenta Raggruppamento in fasci.';
 if(key==='pPoreCount'&&!positive('pPores'))return 'Aumenta i pori della pelle.';
 if(['pFoldCount','pFoldPhase'].includes(key)&&!positive('pFoldDepth'))return 'Aumenta la profondità delle pieghe.';
 if(key==='structCoreRadius'&&!positive('structCoreDark'))return 'Aumenta Oscurità del nucleo.';
 if(/^filPulse(Cycles|Width)$/.test(key)&&!positive('filPulse'))return 'Aumenta l’intensità degli impulsi sui filamenti.';
 if(/^growth[A-Z]/.test(key)&&key!=='growthAmount'&&!positive('growthAmount'))return 'Aumenta Intensità della reazione-diffusione.';
 if(key==='pContactClearance'&&(!s.pSelfContact||(s.pLiving===1&&!s.pSkin)))return 'Aumenta Contatto tra pieghe in un tessuto o su una superficie.';
 if(key==='pVolumeShadow'&&!positive('pVolumeContinuity')&&(!positive('pSelfShadow')||!s.pCount||!s.pOpacity||!s.pLighting))return 'Attiva Ombre reciproche, granelli visibili e Risposta alle luci.';
 if(key==='pCausticSoftness'&&!positive('pCaustic'))return 'Aumenta la caustica.';
 if(['sssRadius','sssColor'].includes(key)&&!positive('subsurface'))return 'Aumenta Diffusione sotto la superficie.';
 if(key==='internalColor'&&!positive('transparency')&&!positive('scattering')&&!positive('translucency'))return 'Aumenta Trasparenza o Diffusione interna.';
 if(key==='bgAngle'&&s.bgMode!=='gradient')return 'Scegli Gradiente per ruotare il passaggio fra i colori.';
 if(key==='pFlowBalance'&&!positive('pWander'))return 'Aumenta Deriva in Movimento.';
 if(/^pShadow(Height|Softness|Light|Bias|Center|Span)/.test(key)&&!(key==='pShadowLight'&&positive('pSelfShadow'))&&!positive('pShadow')&&!positive('pCaustic'))return 'Aumenta l’ombra sul piano o la caustica.';
 if(key==='pFiberSheen'||key==='pFiberSpread'){
  const [web,nodes,membrane]=surfaceWebWeights(s),weights=livingWeights(s);
  const strokes=positive('pLinks')||positive('grainDispersal')&&['pTrailCount','pTrailLength','pTrailOpacity'].every(positive);
  const threads=particles&&(weights.core>0&&strokes||weights.structure>0&&s.pLiving!==4&&positive('pThreadOpacity'));
  if(!threads&&!web&&!membrane&&!(nodes&&positive('structWeaveGrowth')))return 'Attiva una ragnatela, una scia o i fili della pelle per vedere il riflesso.';
  if(!positive('gloss'))return 'Aumenta Lucentezza per vedere il riflesso delle fibre.';
  if(!positive('pLighting'))return 'Aumenta Risposta alle luci per vedere il riflesso delle fibre.';
  if(key==='pFiberSpread'&&!positive('pFiberSheen'))return 'Aumenta Riflesso setoso.';
 }
 if(/^pWarp(Scale|Cycles|Twist)$/.test(key)&&!positive('pSpaceWarp'))return 'Aumenta Distorsione orbitale.';
 if(/^pWander(Scale|Cycles)$/.test(key)&&!positive('pWander'))return 'Aumenta Deriva.';
 if(Object.hasOwn(FRACTAL_HELP,key)&&key!=='fractalAmount'&&!positive('fractalAmount'))return 'Aumenta Intensità del frattale in Forma.';
 if(key==='fractalPower'&&s.fractalKind!==0&&s.fractalKind!==3)return 'La potenza si applica alla formula Mandelbulb.';
 if(key==='fractalFold'&&(s.fractalKind===0||s.fractalKind===3))return 'Le pieghe si applicano a Menger e Mandelbox.';
 if(['cellFilm','cellColorSpread'].includes(key)&&!positive('cellPearl'))return 'Aumenta Intensità madreperla in Materia.';
 if(/^lights\.\d+\./.test(key)){const l=s.lights?.find(l=>String(l.id)===key.split('.')[1]);if(l?.enabled===false&&!key.endsWith('.enabled'))return 'Attiva questa luce per vedere il risultato.';}
 if(key.startsWith('finish')&&!['finishEnabled','finishCompare'].includes(key)){
  if(s.finishEnabled===false)return 'Attiva i filtri per vedere il risultato.';
  if(s.finishCompare)return 'Disattiva il confronto con l’originale per vedere i filtri.';
  const effect=[['Rgb','Rgb'],['Mosaic','Mosaic'],['Cell','Mosaic'],['Glyph','Glyph'],['Edge','Edge'],['Glitch','Glitch'],['Warp','Warp'],['Glass','Glass'],['Scan','Scan'],['Palette','Palette']].find(([prefix])=>key.startsWith('finish'+prefix));
  if(effect&&key!=='finish'+effect[1]&&!s['finish'+effect[1]])return 'Accendi il filtro nella catena effetti.';
 }
 if(key==='pSizeRatio'){
  if(!particles)return 'Porta Superficie ↔ granelli sopra zero in Forma.';
  if(!positive('pCount'))return 'Aggiungi granelli in Forma.';
  return need('pLargeCount','Scegli quanti granelli usano una misura diversa, in Distribuzione dimensioni.');
 }
 if(key==='pSizeBias')return need('pSizeSpread','Aumenta Escursione dei diametri sopra zero.');
 if(key==='pNodeRatio')return need('pLinks','Attiva i fili: questo rapporto riguarda i granelli usati come nodi.');
 if(key==='pDistributionCells'&&Math.abs((s.pGrainSpacing??1)-1)+Math.abs((s.pGroupSpacing??1)-1)<1e-6)return 'Porta Dispersione o Distanza dei gruppi a un valore diverso da 1.';
 if(key==='pTrailDensity'&&(s.pTrailCount||0)*Math.max(1,(s.pTrailLength||0)/.2)*(1+(s.pTrailPersistence||0))<=4000)return 'La trama attuale non richiede compensazione: servono più scie, più lunghezza o più persistenza.';
 if(key==='finishScanFrequency')return need('finishScanWave','Aumenta Ondulazione sopra zero.');
 if(key==='finishScanCycles'&&!s.finishScanAnimate)return 'Attiva il movimento delle linee e premi Riproduci.';
 if(key==='finishGlyphColor'&&s.finishGlyphSource)return 'Disattiva Usa i colori della scena per scegliere il colore dei segni.';
 if(key==='finishGlitchFlashMs'&&!s.finishGlitchFlash)return 'Attiva Impulsi brevi in millisecondi.';
 if(key==='finishGlitchDuty'&&s.finishGlitchFlash)return 'Disattiva Impulsi brevi in millisecondi per impostare una durata relativa.';
 if(['finishGlitchHorizontal','finishGlitchCross'].includes(key)&&s.finishGlitchShape!==3)return 'Scegli Orizzontali + verticali per regolare le due intensità.';
 if(/^finishRegion(?:[A-Z]|sEnabled)/.test(key)&&key!=='finishRegionsEnabled'&&(!s.finishRegionsEnabled||!s.finishRegions?.length))return 'Attiva Aree e disegna almeno un riquadro.';
 if(key==='finishGlyphSeed'&&!['finishGlyphRandom','finishGlyphFontRandom','finishGlyphSizeRandom','finishGlyphRotation','finishGlyphJitter'].some(positive))return 'Aumenta una variazione casuale dei caratteri, delle dimensioni, della rotazione o della posizione.';
 if(/^finishGlitch(Cycles|FlashMs|Duty|Softness|Rhythm|Scatter|Renew)$/.test(key)&&!s.finishGlitchAnimate)return 'Attiva l’animazione del glitch e premi Riproduci.';
 if(key==='environmentRefraction'&&!positive('transparency'))return 'Aumenta Trasparenza per vedere l’ambiente rifratto.';
 if(key==='environmentCycles'&&!s.environmentRotate)return 'Attiva Ruota ambiente e premi Riproduci.';
 const grows=()=>botanicalActive(s)||botanicalMotion(s);
 if(['stemRadius','stemBend'].includes(key)&&!grows()&&!positive('stemAmount'))return 'Aumenta il gambo.';
 if(key==='filPhase')return need('filWind','Aumenta Ampiezza di oscillazione delle punte sopra zero.');
 if((key==='focusDepth'||key==='focusTilt')&&!positive('focusBlur'))return 'Aumenta la sfocatura fuori fuoco.';
 if(key==='motion'&&!Object.values(s.motions||{}).some(t=>t.enabled&&t.mode!=='cycle'&&t.mode!=='points'&&Math.abs(t.amplitude)>1e-6)&&!s.lights?.some(l=>l.pulse?.enabled||l.orbit?.enabled&&l.orbit.mode!=='cycle'&&l.orbit.mode!=='points'))return 'Attiva una traccia in oscillazione per usare l’ampiezza generale. I punti nel tempo usano i valori impostati nella traccia.';
 return '';
}
// Changes suggested inline are opt-in edits. The same values are useful for
// exercising a dependent control with the procedural renderer.
const conditionValues={
 'Il bordo sfumato segue la superficie. Riduci la quota di granelli.':{sceneGrains:.5},
 'Attiva un movimento delle lamine per vedere il ritardo.':{structFlap:.35,structRadial:.6},
 'Aggiungi divisioni o pieghe per vedere il percorso sulla superficie.':{structRadial:.65},
 'Apri una sezione per vedere l’interno del guscio.':{cut:.5},
 'Una sfera uniforme appare identica quando ruota. Prova una deformazione.':{deform:.25},
 'Rendi la materia trasparente per far passare la luce.':{transparency:.65},
 'Lo spessore ottico si vede quando la luce attraversa la materia.':{transparency:.5},
 'Aumenta Iridescenza per vedere i colori della pellicola.':{iridescence:.75},
 'Aumenta lo scorrimento della pellicola.':{filmFlow:.5},
  'Aumenta la lunghezza di base in Forma → Fibre e ramificazioni → Filamenti su superficie.':{filLength:.26},
  'Aumenta la trasparenza per vedere lo spessore ottico.':{transparency:.58},
  'Aumenta la quantità di foglie.':{botLeaves:.6},
  'Aumenta Ombre di contatto in Luci.':{pSelfShadow:.7},
  'Aumenta la trasparenza.':{transparency:.42},'Aumenta Trasparenza per vedere la rifrazione.':{transparency:.42},
  'Aumenta la diffusione interna.':{scattering:.55},'Scegli un fondale più chiaro per vedere l’ombra.':{background:'#363942'},
  'Attiva la pellicola o aumenta l’iridescenza.':{thinFilm:.58,pFilm:.58},
  'Porta Superficie ↔ granelli sopra zero in Forma.':{sceneGrains:.52},
  'Aumenta Ampiezza del movimento in Movimento.':{grainDispersal:.4},
  'Aumenta i fili trasversali per creare giunzioni.':{structWeft:.7},
  'Attiva Persistenza e aumenta Impronte luminose.':{finishEnabled:true,finishCompare:false,finishFeedback:true,finishFeedbackLumen:.75},
  'Imposta Dimezzamento della luce sopra zero.':{finishPrintLife:.24},
  'Attiva la persistenza dei fotogrammi in Filtri.':{finishFeedback:true},
  'Aumenta il riempimento per distribuire i granelli dentro il nucleo.':{pFill:.8},
  'Aumenta Visibilità dei fili.':{pLinks:.68},'Aumenta Percorso sulla distribuzione.':{pLinkSurface:.8},
  'Attiva Superficie connessa alle particelle in Forma → Pelle.':{pLiving:2},
  'Aumenta la visibilità della pelle.':{pSkin:.75},'Aumenta i pori della pelle.':{pPores:.5},
  'Aumenta la visibilità della pelle o l’opacità dei fili della pelle.':{pSkin:.75},
  'Aumenta l’opacità dei fili della pelle.':{pThreadOpacity:.65},
  'Aumenta Raggruppamento in fasci.':{pBundleAmount:.65},
  'Aumenta la profondità delle pieghe.':{pFoldDepth:.3},
  'Aumenta Oscurità del nucleo.':{structCoreDark:.68},'Aumenta l’intensità degli impulsi sui filamenti.':{filPulse:.75},
  'Aumenta Intensità della reazione-diffusione.':{growthAmount:.62},
  'Aumenta Intensità del frattale in Forma.':{fractalAmount:.75},'Attiva i filtri per vedere il risultato.':{finishEnabled:true},
  'Disattiva il confronto con l’originale per vedere i filtri.':{finishCompare:false},
  'Aumenta Ampiezza di oscillazione delle punte sopra zero.':{filWind:.36},
  'Aggiungi granelli in Forma.':{pCount:400},
  'Aumenta Escursione dei diametri sopra zero.':{pSizeSpread:.7},
  'Aumenta la sfocatura fuori fuoco.':{focusBlur:.48},
  'Aumenta Granelli in Forma → Rappresentazione.':{sceneGrains:.5},
  'Aumenta Continuità del volume.':{pVolumeContinuity:.5},
  'Aumenta Intensità madreperla in Materia.':{cellPearl:.6},
  'Aumenta Ondulazione sopra zero.':{finishScanWave:.35},
  'Aumenta Venature di interferenza.':{filmPattern:.5},
  'Aumenta Opacità dei granelli per vederli.':{pOpacity:.65},
  'Imposta un numero di granelli maggiore di zero.':{pCount:2400},
  'Aumenta l’intensità della dinamica.':{dynAmount:.55},'Aumenta Vento.':{dynWind:.8},
  'Attiva il piano di contatto.':{dynFloor:1},'Scegli un ostacolo.':{dynObstacle:2},
  'L’altezza relativa agisce con scatola e capsula.':{dynObstacle:2},'Attiva un piano o un ostacolo per vedere il contatto.':{dynFloor:1},
  'Apri una cavità nella materia.':{hollow:1},
  'Attiva Risposta alle luci per separare i colori sui granelli.':{pLighting:1},
 'Aumenta la vernice.':{coat:.64},'Aumenta i riflessi allungati.':{anisotropy:.65},
  'Aggiungi rilievo, per esempio Grinze.':{textureWrinkles:.65},'Aumenta Strati di colore.':{colorLayers:.65},
  'Aumenta Onde di colore.':{colorWaveAmount:.61},'Scegli Fondale morbido.':{bgMode:'studio'},'Aumenta la grana.':{grain:.07},
  'Aumenta la caustica.':{pCaustic:.72},'Aumenta l’ombra sul piano o la caustica.':{pShadow:.78},
  'Aumenta Lucentezza per vedere il riflesso delle fibre.':{gloss:.65},'Aumenta Risposta alle luci per vedere il riflesso delle fibre.':{pLighting:1},
  'Aumenta Avvolgimento a strati.':{pSheetRoll:.7},'Aumenta Distorsione orbitale.':{pSpaceWarp:.64},'Aumenta Deriva.':{pWander:.62},
  'Aumenta il gambo.':{stemAmount:.67},
  'Aumenta Diffusione sotto la superficie.':{subsurface:.54},'Aumenta Trasparenza o Diffusione interna.':{transparency:.54},
  'Scegli Gradiente per ruotare il passaggio fra i colori.':{bgMode:'gradient'},
  'Aumenta Deriva in Movimento.':{pWander:.63},'Aumenta Riflesso setoso.':{pFiberSheen:.7},
  'Attiva Ombre reciproche, granelli visibili e Risposta alle luci.':{pSelfShadow:.75,pLighting:1,pCount:16000,pOpacity:.76},
  'Attiva ombre reciproche o caustiche.':{pSelfShadow:.75,pLighting:1},
  'Porta Dispersione o Distanza dei gruppi a un valore diverso da 1.':{pGrainSpacing:1.8},
  'Attiva i fili: questo rapporto riguarda i granelli usati come nodi.':{pLinks:.52},
  'Attiva il movimento delle linee e premi Riproduci.':{finishScanAnimate:true},
  'Disattiva Usa i colori della scena per scegliere il colore dei segni.':{finishGlyphSource:false},
  'Attiva Impulsi brevi in millisecondi.':{finishGlitchFlash:true},'Disattiva Impulsi brevi in millisecondi per impostare una durata relativa.':{finishGlitchFlash:false},
  'Scegli Orizzontali + verticali per regolare le due intensità.':{finishGlitchShape:3},
  'Attiva l’animazione del glitch e premi Riproduci.':{finishGlitchAnimate:true},'Attiva Ruota ambiente e premi Riproduci.':{environmentRotate:true}
};
export function conditionActivation(s,key,condition=controlCondition(s,key),selection){
 if(!condition)return null;
 if(key==='bioTrails')return {...(!s.pTrailCount?{pTrailCount:700}:{}),...(!s.pTrailLength?{pTrailLength:.19}:{}),...(!s.pTrailOpacity?{pTrailOpacity:.62}:{})};
 if(key==='bioTransfer'&&growing(s))return {...(!s.bioAttach?{bioAttach:1}:{}),...(!botanicalActive(s)&&!botanicalMotion(s)&&!surfaceWebWeights(s).some(Boolean)?{structWeaveCradle:.68}:{})};
 if(gardenInputs[key])return {[gardenInputs[key]]:1};
 if(key==='bioCompetition')return {bioLenia:1};
 if(key==='bioRepel')return {bioFan:1};
 if(key.startsWith('bio'))return {bioTree:1};
 if(condition==='Mostra i granelli in Forma per vedere questo controllo.'){
  const setup=hasGrainLayer(s)?{}:{sceneGrains:.66};
  if(!s.pCount)setup.pCount=32000;
  if(!s.pOpacity)setup.pOpacity=.7;
  const next={...s,...setup},needed=controlCondition(next,key,selection);
  return {...setup,...(needed&&needed!==condition?conditionActivation(next,key,needed,selection):{})};
 }
 if(key==='finishGlyphSeed'&&condition.startsWith('Aumenta una variazione casuale'))return {finishGlyphRandom:.65};
 if(key==='fractalFold'&&condition.startsWith('Le pieghe si applicano'))return {fractalKind:1};
 if(condition==='Attiva la risposta alle luci per illuminare i noduli.')return {pLighting:.8};
 if(condition==='Riduci la trasparenza per vedere le pareti delle coppe.')return {transparency:.52};
 if(key==='pCaustic'&&condition.startsWith('Servono granelli')&&s.lights?.some(l=>l.enabled&&l.power>0&&l.y>s.pShadowHeight)){
  const patch={};
  if(!hasGrainLayer(s))patch.sceneGrains=.65;
  if(!s.pCount)patch.pCount=32000;
  if(!s.transparency)patch.transparency=.65;
  if(s.refraction<=1)patch.refraction=1.5;
  if(s.metal>=1)patch.metal=.24;
  if(Object.keys(patch).length)return patch;
 }
 if(condition.startsWith('Per le scie aumenta'))return missingTrailSetup(s,key);
 if(condition.startsWith('Scegli cosa modifica il campo'))return {fieldShift:.38};
 const context=selectionSupport(s,key,selection);
 if(context?.message===condition)return context.patch;
 const support=structureSupport(s,key)||shapeSupport(s,key);
 if(support?.message===condition)return support.patch;
 if(Object.hasOwn(conditionValues,condition))return conditionValues[condition];
 if(condition==='Attiva una ragnatela, una scia o i fili della pelle per vedere il riflesso.'){
  if(cloudBody(s)&&s.pCount===0&&!s.pLiving&&!usesBotanicalWeb(s))return {structWeaveCradle:.65,pCount:2400};
  if(surfaceWebWeights({...s,structWeaveCradle:.65})[0]>0)return {structWeaveCradle:.65};
  return null;
 }
 if(key==='pSizeRatio'&&condition==='Scegli quanti granelli usano una misura diversa, in Distribuzione dimensioni.'){
  return {pLargeCount:Math.min(s.pCount,Math.max(100,Math.round(s.pCount/400)*100))};
 }
 if(condition==='Aggiungi un secondo colore nella palette.')return {palette:[...(s.palette||[]),s.palette?.[0]?.toLowerCase()==='#35a5c0'?'#ecc289':'#35a5c0']};
 if(condition==='Aumenta lo spessore dei filamenti per distinguere il profilo.')return {filWidth:.045};
 if(condition==='Aumenta Quota di scie ramificate.')return {pTrailFork:.52};
 if(condition==='Aumenta Quantità e Opacità delle scie.')return {pTrailCount:s.pTrailCount||320,pTrailOpacity:s.pTrailOpacity||.7};
 if(condition==='Aumenta le scie per vedere la compensazione della luce.')return {pTrailCount:100*Math.ceil(42/(Math.max(1,s.pTrailLength/.2)*(1+s.pTrailPersistence)))};
 if(condition==='Accendi il filtro nella catena effetti.'){
  const type=key.match(/^finish(Rgb|Mosaic|Cell|Glyph|Edge|Glitch|Warp|Glass|Scan)/)?.[1];
  if(type)return {['finish'+(type==='Cell'?'Mosaic':type)]:true};
 }
 return null;
}
export function controlHelp(key,engine,state){
 if(state&&hasHostedGrains(state)){
  if(key==='pCount')return 'Regola la densità della grana sul materiale. A zero resta la superficie continua. Il numero è esatto solo per i punti liberi.';
  if(key==='pOpacity')return 'Regola i punti liberi. La grana sulla materia segue la trasparenza del suo supporto.';
  if(key==='pSize')return 'Allarga la grana sulla materia. Sui punti liberi il valore corrisponde al diametro in pixel a 1080p.';
  if(key==='pColorScatter')return 'Varia la tinta dei singoli granelli anche su un solo colore. A zero conservano il colore locale.';
  if(key==='sceneGrains'&&trailMaterial(state))return 'A sinistra la scia è continua. A destra si divide in granelli lungo il percorso e lungo ogni biforcazione.';
 }
 if(key==='structWeaveCupLight')return 'Porta la luce sul bordo interno dei noduli. Per distinguere la cavità aumenta crescita, apertura e dimensione delle coppe. Una luce laterale e un materiale poco lucido rendono il rilievo più leggibile.';
 if(key==='stemBend'&&state&&hasBotanicalGrowth(state))return 'Piega il fusto in due sensi opposti. Zero conserva il profilo originale. Oltre ±1 l’arco si accentua fino a ±3. Azimut dello stelo orienta il piano di piega.';
 if(key==='stemRadius'&&state&&hasBotanicalGrowth(state))return 'Allarga insieme fusto e rami. Per agire su uno soltanto usa il suo spessore.';
 if(key==='structWeaveReach'&&state&&hasBotanicalGrowth(state))return 'Ridimensiona la pianta intera e gli steli del reticolo. Lunghezza dello stelo e Lunghezza dei rami regolano le proporzioni dei singoli elementi.';
 if(key==='edge'&&state&&hasBotanicalGrowth(state))return 'Sfuma il contorno degli steli, delle foglie e dei fiori.';
 if(key==='roundness'&&state&&hasBotanicalGrowth(state))return 'Rende più squadrata la sezione trasversale della chioma. Quando il supporto è visibile, la squadratura agisce anche sul suo profilo.';
 if(key==='focusBlur')return 'Sfoca i dettagli davanti e dietro il piano di fuoco. Imposta zero per disattivare la sfocatura di profondità.';
 if(key==='focusTilt')return 'Inclina il piano nitido attorno al centro dell’immagine. Con valori positivi il fuoco si avvicina in alto e si allontana in basso. Con valori negativi avviene il contrario.';
 if(key==='focusDepth')return 'Sposta il piano nitido lungo la profondità della scena. I valori positivi sono più vicini alla camera.';

 if(key==='sceneGrains')return 'A sinistra vedi la superficie continua, a destra i granelli. Durante il passaggio entrambi seguono la stessa forma in movimento.';
 if(key==='pFill')return 'Allo 0% i granelli seguono la superficie. Al 100% occupano anche l’interno del volume.';
 if(key==='grainMotion')return 'Ferma il movimento locale nella posa attuale e lo riprende da lì. Vale per superficie e granelli; rotazione dell’insieme, luci, colori e altre animazioni restano indipendenti.';
 if(key==='grainDispersal')return 'Aumenta l’escursione di orbite, correnti e pulsazioni. A zero la forma torna alla posa di riposo.';
 if(key==='refraction')return 'Piega la luce che attraversa la materia trasparente. Un indice più alto devia maggiormente i raggi.';
 if(((state&&!cloudBody(state))||(!state&&engine==='solid'))&&key==='guide.strength')return 'Intensità della deformazione lungo la curva. Attrazione richiama la superficie; repulsione la allontana. A 3, la repulsione svuota il tubo definito dal raggio.';
 if(((state&&!cloudBody(state))||(!state&&engine==='solid'))&&key==='guide.radius')return 'Raggio del tubo 3D che circonda la curva. Regola la zona di superficie influenzata, anche in profondità.';
 if(EXTRA_HELP[key])return EXTRA_HELP[key];
 if(key.startsWith('audio.'))return AUDIO_HELP[key.split('.').at(-1)];
 if(key.startsWith('body.'))return ({moveAmount:'Quanto il gesto sposta la forma rispetto alla posizione neutra. Zero disattiva lo spostamento.',turnAmount:'Quanto i movimenti e l’inclinazione della coppia A/B ruotano la forma. Zero disattiva la rotazione.',sizeAmount:'Quanto la distanza tra A e B modifica la dimensione. Fissa una posizione neutra con entrambe visibili.',gainX:'Amplifica gli spostamenti orizzontali della camera nel campo creativo.',gainY:'Amplifica gli spostamenti verticali.',offsetX:'Sposta il campo rispetto al centro della scena.',offsetY:'Alza o abbassa il campo rispetto al centro.',rotation:'Ruota gli assi del controllo per compensare la camera obliqua. ',smoothing:'Tempo di risposta del campo: valori alti rendono i movimenti più morbidi e ritardati.',deadzone:'Ignora oscillazioni molto piccole del punto misurato.',hold:'Dopo la perdita mantiene brevemente la forza prima di attenuarla.',fade:'Tempo impiegato per spegnere il campo dopo l’attesa.',mirrorX:'Inverte la direzione orizzontale.',mirrorY:'Inverte la direzione verticale.',show:'Mostra sulla scena i punti delle mani e delle braccia, esclusi dagli export.',loss:'Mantieni conserva il campo fermo fino al rientro. Attenua riduce progressivamente la forza.',target:'Attrazione e repulsione deformano la materia vicino alle mani e alle braccia. Muovi l’intera scena sposta, ruota o ridimensiona la figura.',enabled:'Abilita l’influenza di questa parte del corpo.',mode:'Attira avvicina la materia al punto; respingi la allontana. Nello spostamento globale inverte il verso.',strength:'Intensità della risposta a questo punto del corpo.',radius:'Raggio della zona influenzata dal gesto. Aumentalo per raggiungere anche le parti più lontane della figura.',swirl:'Fa ruotare la materia vicino al punto tracciato. Il segno inverte il verso.',z:'Profondità artistica del campo, impostata manualmente.'})[key.split('.').at(-1)];
 if(/^light2?Angle$/.test(key))return 'Sposta la sorgente attorno alla figura in orizzontale.';
 if(/^light2?Height$/.test(key))return 'Regola l’altezza della sorgente luminosa.';
 if(/^light2?Power$/.test(key))return LIGHT.power;
 if(/^light2?Size$/.test(key))return LIGHT.size;
 if(key.startsWith('force.'))return FORCE[key.slice(6)];
 if(key.startsWith('guide.'))return GUIDE[key.slice(6)];
 if(key.startsWith('motions.')||/^lights\.\d+\.(orbit|pulse)\./.test(key))return TRACK[key.split('.').at(-1)];
 if(key.startsWith('lights.'))return LIGHT[key.split('.').at(-1)];
 if(key.startsWith('palette.'))return 'Colore di base della materia. Modifica la casella o inserisci un codice esadecimale; luci e riflessi si aggiungono a questa palette.';
 return FRACTAL_HELP[key]||CELLULAR_HELP[key]||HELP[key];
}
