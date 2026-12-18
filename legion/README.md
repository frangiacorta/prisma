# Prisma 207 · Fluoddity3D e OptiX

[Filmato di prova con 250.000 filamenti, 1080p a 30 fps](https://frangiacorta.github.io/prisma/previews/fluoddity-207.mp4)

Nel menu in alto apri **Fluoddity** e premi **Attiva**. La scena esistente resta nel progetto. Con **Mix con la scena** a 1 vedi la colonia, a 0 vedi la scena di partenza. Premi **Flow** nell’editor per continuare in scena unica. Nel Playground scegli A o B prima di modificare una colonia. Gli effetti finali si applicano anche al risultato della simulazione.

## Sul Legion

1. Dopo un riavvio di Windows apri **Avvia-Prisma-RTX.cmd** e lascia la finestra aperta finché usi il motore. Se il servizio è già in esecuzione non serve riaprirlo.
2. Apri [Prisma](https://frangiacorta.github.io/prisma/?v=207) sullo stesso PC. Se Chrome chiede l’accesso alla rete locale, consentilo per questo sito per collegare il renderer.
3. Scegli **Legion · Fluoddity / RTX**, una regola e un disegno. Punti usa OpenGL. Volume usa il tracciatore volumetrico GLSL. Filamenti e Particelle usano OptiX con CUDA.
4. Usa **Congela** per fermare l’evoluzione e cambiare camera o luce, **Riparti** per inizializzare di nuovo la colonia. **Regola** permette di prelevare il comportamento di una particella e scambiare codici SIM7. Per conservare anche la resa, salva il progetto Prisma.
5. In **Esporta → Video in loop** puoi accodare più scene, salvare la coda in JSON e scegliere la cartella di destinazione in Chrome. Le scene usano risoluzione e frequenza scelte al momento dell’export. La coda contiene i progetti. Condividila solo se vuoi condividere anche i dati di progetto.

Il servizio ascolta su 127.0.0.1, porta 8247. Il browser invia al processo locale i parametri e, se richiesti, campioni della forma. Per chiuderlo premi Ctrl+C nella finestra. Non accetta percorsi di file né comandi di shell dalla pagina. Il Site e GitHub Pages distribuiscono l’interfaccia. Un altro computer non può accedere alla RTX del Legion tramite questi link.

Per una nuova installazione Windows servono Git, uv, un driver NVIDIA compatibile con CUDA 13 e OptiX 9.1 e l’estensione GL_NV_shader_atomic_fp16_vector. Scarica la cartella completa dal repository, poi avvia il file cmd. Scarica in locale le revisioni fissate di [Fluoddity3D](https://github.com/aphid91/Fluoddity3D/tree/3d0ab24630c56c3e7c65267ea7637c7646c48d78) e [OptiX](https://github.com/NVIDIA/optix-dev/tree/f1f6dd803f3159992d248178f6e09421c6eb8b6d), con le rispettive licenze. L’ambiente Python è isolato.

## Cosa cambia tra le modalità

- Le 151 regole provengono da Fluoddity3D di Jesse Gelders. Il servizio esegue il simulatore originale. In **Browser · studio a punti** viene usato invece un calcolo WebGPU compatto con campo vettoriale 3D e una risposta di Fourier ridotta. Il risultato è diverso. Non richiede il servizio NVIDIA.
- **Segui forma** usa campioni 3D per le superfici che espongono i punti di aggancio. Per gli altri passaggi usa il contorno visibile con profondità sintetica. **Legame con Prisma** dosa la risposta a colore, spinta, torsione e filamenti della scena. Le destinazioni Fluoddity disponibili dipendono dal disegno selezionato.
- La simulazione è dinamica. Un progetto memorizza i parametri e il passo di congelamento, senza archiviare l’intera memoria della GPU. Un nuovo calcolo può divergere, in particolare dopo una sessione dal vivo. Per conservare una performance registra il mix durante l’esecuzione.
- In live il servizio invia fino a 1120 × 720 con un solo frame in volo per banco. L’export richiede immagini PNG alla risoluzione scelta, fino a 9 megapixel. La scia da subpassi agisce con più passi di simulazione fra due fotogrammi, in mono. Sopra un milione di filamenti si usano segmenti rettilinei. Con due banchi molto densi si può esaurire la memoria. Parti dalla quantità di base e aumenta gradualmente.
- In caso di timeout o di GPU non disponibile la scena sottostante resta visibile. L’export RTX si interrompe con un errore se il servizio non consegna un fotogramma. Non sostituisce il fotogramma con un’immagine precedente.

## Verifiche

Con PRISMA_RUNTIME impostato sulla cartella che contiene fluoddity-src e optix-dev esegui **verify.py** con il Python dell’ambiente bultra-env per provare le regole e misurare i punti a 640 × 360. La prova comprende la codifica JPEG ed esclude il trasporto HTTP e il compositing. Per le verifiche di modello esegui **node legion/check.mjs** dalla radice della distribuzione.

Il catalogo, il calcolo di Fourier adattato e le estensioni al renderer riutilizzano il lavoro di Jesse Gelders, © 2026, [licenza MIT](LICENSE).
