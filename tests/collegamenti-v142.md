# Collegamenti tra parametri

In **Movimento → Collegamenti** scegli una sorgente e una destinazione. Dal menu destro di un parametro, **Collega a un parametro…** compila la sorgente. La quantità indica la frazione dell’intervallo della destinazione da aggiungere al suo valore di base quando la sorgente raggiunge il massimo. I valori negativi la riducono. Per osservare la differenza durante la riproduzione, disattiva e riattiva la casella del collegamento.

Il preset conserva i collegamenti in `state.parameterRoutes`. Ogni riga ha una sorgente, una destinazione, una quantità tra −1 e 1 e uno stato di attivazione. Quando una luce o un campo indirizzato per ID viene rimosso, il collegamento resta nel preset e viene sospeso.

La **Risposta** stabilisce dove avviene la variazione lungo la corsa della sorgente. Per far reagire due destinazioni in successione, crea due collegamenti dalla stessa sorgente. Scegli **Prima metà** nel primo e **Seconda metà** nel secondo. Il piccolo grafico mostra l’andamento scelto.

Un esempio indipendente dalla forma usa **Rugosità → Dimensione della figura** con quantità +25%. Anima la rugosità con una curva, ferma la riproduzione e sposta la testina. Disattiva il collegamento e verifica che la dimensione torni al valore impostato per quell’istante. Riapri il preset per riprendere la stessa configurazione.

## Riprodurre le verifiche dal repository pubblico

Esegui i comandi dalla radice del checkout con Node.js 22 o successivo. Per le verifiche nel browser servono Google Chrome e una configurazione WebGL2 funzionante.

```sh
npm ci
node tests/parameter-routing.mjs
node tests/parameter-route-editor.mjs
node tests/parameter-routing-render.mjs
node tests/touchdesigner-studio.mjs
```

Il primo test verifica il calcolo delle catene, la gestione dei cicli, i componenti per ID e la compatibilità dei progetti. Il secondo esegue i gesti nell’interfaccia, inclusi salvataggio, riapertura, bypass e annullamento. Il terzo confronta i pixel della scena con quelli ottenuti impostando la stessa destinazione direttamente.

La quarta prova usa un componente simulato per verificare in Chrome l’abbinamento, i parametri, il trasporto, il ritorno dell’immagine e la scelta del deck. Per verificare anche la rete e il componente nativo sul PC, segui [Componente e istruzioni](../integrations/touchdesigner/index.html).
