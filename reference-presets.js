import {REFERENCE_ALIASES} from './reference-aliases.js?v=90919c9b7dae';
import {PRESET_FAMILIES} from './preset-families.js?v=90919c9b7dae';

export const REFERENCE_FAMILIES=[
 ...PRESET_FAMILIES.map(([key,label])=>[key,key==='branches'?'Rami e fiori':label]),
 ['materials','Materiali e luce'],['filters','Filtri e post-produzione']
];

// Editable reconstructions and their studies, grouped by the main technique.
// The same catalog supplies the studio gallery and both release packages.
const reconstructions={
 volume:[
  ['fumo-cellulare-211','Colonna di fumo cellulare','Una rete di celle e granelli si espande lungo il getto','webp',211],
  ['lenia-211','Flow-Lenia · deriva di colonie','Due specie si contendono lo spazio e deviano lo sciame','webp',211],
  ['gray-scott-211','Gray–Scott · corallo','Superficie estratta dal volume con marching cubes. Modifica la soglia per aprire i pori','webp',211],
  ['fluoddity-208','Corteccia · Fluoddity','136.000 granelli, superficie, torsione e scie nello stesso movimento','jpg',208],
  ['fumo-in-sezione','Fumo in sezione','Campo di densità mobile nella nube con illuminazione interna','jpg',147],
  ['rete-di-studio-granelli','Corrente di granelli · rete di studio','Deformazioni in serie e composizione dei contorni su una corrente granulare','jpg',146],
  ['campo-fluido-granelli','Pieghe di flusso · granelli','Campo di flusso 3D su una membrana granulare con la camera ferma','jpg',144],
  ['studio-film-01','Pieghe di fumo in controluce','zoon_works · veli di densità sovrapposti e illuminazione radente','webp',140],
  ['studio-film-02','Polvere in controluce','zoon_works · fronte di polvere arricciato, granulosità e luce diffusa','webp',140],
  ['primary-fear','Primary Fear','incrprl.dsgn · fumo poroso, materia granulare e lampi locali'],
  ['primary-fear-traversata','Primary Fear · Dentro il fumo','Traversata di camera tra banchi di fumo e sorgenti luminose interne'],
  ['volume-denso','Volume denso di particelle','Volumi di particelle'],
  ['trama-nebulosa','Nube con connessioni','Nebulosa · connessioni tra particelle'],
  ['nube-luce','Nube con luce in orbita','Nebulosa · controluce'],
  ['dinamica-particelle','Granelli e connessioni in dinamica','Particelle e connessioni','png'],
  ['dinamica-solido','Solido elastico','Dinamica sul solido','png'],
  ['mandelbulb-dettaglio','Mandelbulb in dettaglio','Frattali 3D'],
  ['frattali-3d','Mandelbulb','Frattali 3D · studio iniziale','png'],
  ['frattali-menger','Frattale di Menger','Frattali 3D · spugna','png'],
  ['frattali-mandelbox','Frattale Mandelbox','Frattali 3D · piegature','png'],
  ['cellule-istanze','Istanziazione delle cellule','Cellule instanziate'],
  ['cellule-instanziate','Dalla nube alla colonia','Cellule instanziate · transizione'],
  ['cellule-madreperlacee','Cellule madreperlacee','Cellule e spine','png'],
  ['nacre-traslucida','Cellule traslucide','Cellule madreperlacee'],
  ['cellule-porcellana','Cellule di porcellana','Rilievo e smalto','png']
 ],
 ring:[
  ['ricircolo-luminoso','Ricircolo luminoso','Rotazione e ricircolo'],
  ['percorsi-fibre','Percorsi dei granelli e delle scie','Orbita · percorsi delle particelle'],
  ['nodo-laccato','Nodo laccato','Curve toroidali e nodi'],
  ['bolla-su-granelli','Bolla e anello','Pellicola ottica sulle particelle']
 ],
 fibres:[
  ['rete-di-studio','Rame satinato · rete di studio','Torsione e flessione di un nodo fibroso, con un ramo per diffondere le alte luci','jpg',146],
  ['campo-fluido-fibre','Pieghe di flusso · tessuto','Campo di flusso 3D su un guscio e le sue fibre','jpg',144],
  ['reticolo-luce-macro','Reticolo · luce radente','Noduli in controluce · studio in macro da Tessuto germinante di Forside','jpg',143],
  ['reticolo-luce-supporto','Ragnatela su cubo · luce radente','La stessa luce in orbita su un secondo supporto · fibre e trasparenze','jpg',143],
  ['reticolo-giunzioni','Reticolo di fibre · germinazione','Tessuto germinante · giunzioni'],
  ['reticolo-cubo','Reticolo di fibre sul cubo','Ragnatela su superficie'],
  ['reticolo-granelli','Reticolo di fibre sui granelli','Ragnatela su particelle'],
  ['fibre-vive','Fibre che respirano','Fibre vive','png'],
  ['fibre-setose','Fibre di seta','Fibre setose','png'],
  ['fibre-traslucide','Riflessi lungo le fibre','Fibre traslucide'],
  ['velo-fibre','Velo di fibre','Oscillazione delle fibre'],
  ['filamenti-macro','Filamenti in macro','Filamenti su superficie · riccio'],
  ['filamenti-radiali','Filamenti radiali','Pianeti di filamenti · fibre disposte lungo le normali'],
  ['filamenti-ciuffi','Ciuffi di filamenti','Pianeti di filamenti · ciocche pettinate'],
  ['riccio-marino','Riccio marino','Pianeti di filamenti · spine radiali coniche'],
  ['riccio-castagna','Riccio di castagna','Pianeti di filamenti · spine raccolte in ciuffi'],
  ['capelli-distesi','Capelli distesi','Capelli su superficie · fili sottili'],
  ['capelli-ricci','Capelli arricciati','Capelli su superficie · passo e ampiezza del riccio'],
  ['capelli-traslucidi','Capelli arricciati traslucidi','Capelli su superficie · tinta e opacità dei fili'],
  ['filamenti-madreperlacei','Filamenti madreperlacei','Filamenti in macro · madreperla, iridescenza e pellicola'],
  ['impulsi-sottili','Impulsi sui filamenti','Tracce persistenti e ramificazione'],
  ['tessuto-connesso','Tessuto connesso','Membrana e fibre','png'],
  ['trama-viva','Trama viva','Connessioni 3D','png'],
  ['spigoli-tessuto','Contatto tra spigoli · tessuto','Strutture sovrapposte','spigoli-tessuto-dopo.webp'],
  ['dinamica-superficie','Superficie connessa in dinamica','Vincoli del tessuto','png']
 ],
 layers:[
  ['deformazione-locale','Torsione e spostamento locale','Un campo sferico piega una superficie costolata; la seconda scena aggiunge granelli','jpg',148],
  ['studio-film-03','Membrana avvolta · scie di particelle','zoon_works · strati avvolti e dispersione dei granelli lungo i bordi','webp',140],
  ['membrana-ricircolo','Membrana particellare in ricircolo','Granelli e pieghe'],
  ['membrana-viva','Membrana viva','Respirazione periodica','png'],
  ['membrana-contatto','Contatto della membrana','Vincoli e dinamica delle strutture'],
  ['spigoli-membrana','Contatto tra spigoli · membrana','Strutture sovrapposte','spigoli-membrana-dopo.webp'],
  ['veli-aureole','Petali di velo · studio','Veli sovrapposti e aureole','png'],
  ['aureola-a-strati','Aureola a strati','Veli trasparenti · gusci stratificati attorno al nucleo'],
  ['lamelle-a-ventaglio','Lamelle a ventaglio','Veli trasparenti · lamelle radiali ripiegate'],
  ['lamelle-asimmetriche','Lamelle asimmetriche','Suddivisione radiale e strati'],
  ['guscio-ottico','Guscio ottico','Guscio e spessore']
 ],
 materials:[
  ['ferrofluido-213','Ferrofluido','Polarizzazione e trazione sulle cellule. Avvia Audio PC o la prova ritmica per muovere il liquido.','jpg',213],
  ['campo-spaziale','Fibre in sospensione · campo spaziale','Una zona mobile controlla granelli, fibre, densità del fumo e pigmento','jpg',147],
  ['ombre-particelle','Ombra dei granelli','Studio dell’ombra','png'],
  ['ombre-caustiche','Ombre e caustiche','Rifrazione dei granelli','png'],
  ['pellicola-spettrale','Pellicola spettrale','Interferenza di pellicola'],
  ['pellicola-viva','Pellicola viva · fibre','Ottica delle fibre','png'],
  ['cobalto-oro','Cobalto e oro · interferenza','Materiale su superficie','png'],
  ['cobalto-oro-particelle','Cobalto e oro · granelli','Interferenza su particelle'],
  ['venature-rame','Venature di rame','Crescita organica','png'],
  ['trama-reazione','Reazione-diffusione e rilievo','Motivo organico'],
  ['trama-estrusa','Reazione-diffusione estrusa','Displacement e isosuperfici cellulari']
 ],
 filters:[
  ['mappa-vettoriale','Mappa di spostamento · due canali','Distorsione ricorsiva 2D guidata dai colori della scena','jpg',145],
  ['linee-modulate','Linee modulate','Contorni FM · scansione della luminanza','png'],
  ['rifrazione-scene','Vetro scanalato','Rifrazione 2D'],
  ['impronte-moto','Accumulo della luminanza','Impronte luminose animate'],
  ['impronte-luminose','Impronte luminose · superficie','Feedback su forma'],
  ['impronte-particelle','Impronte luminose · granelli','Feedback su particelle'],
  ['distorsione-e-ricircolo','Distorsione e feedback','Distorsione ricorsiva 2D e feedback'],
  ['liquido-sulla-forma','Pittura liquida sulla forma','Pittura interattiva'],
  ['segni-mosaico','Segni, RGB e mosaico','Segni, mosaico e contorni'],
  ['glitch-incrocio','Glitch a lampi','Glitch incrociato · bande orizzontali e verticali','png'],
  ['mosaico-finestre','Mosaico a riquadri','Ordine e aree dei filtri']
 ],
 branches:[
  ['fola-211','Fola · lamine in crescita','Margini suddivisi per repulsione e tre corone con pieghe elastiche','webp',211],
  ['ez-tree-211','EZ-Tree · bosco di rame','Alberi sulle facce del cubo con ramificazioni e foglie esportabili','webp',211],
  ['crescita-botanica','Crescita botanica','Ramificazione e fioritura'],
  ['petali-arrotondati','Corolla a cinque petali arrotondati','Crescita botanica · fiori con petali uniformi'],
  ['petali-appuntiti','Corolla a nove petali appuntiti','Crescita botanica · fiori a stella'],
  ['petali-irregolari','Corolla con petali irregolari','Crescita botanica · fiori con pieghe, dimensioni e pigmenti variabili'],
  ['rami-ottaedro','Crescita sull’ottaedro','Ramificazione su un solido'],
  ['biforcazioni-su-solido','Filamenti biforcati sul cubo','Ramificazione dei filamenti']
 ]
};

// The board links these projects to a tutorial by technique, without a
// comparison frame. Keep the authors' titles searchable as well.
const tutorialTitles={
 'distorsione-e-ricircolo':'Recursive Displace II · PAKETA12',
 'liquido-sulla-forma':'Interactive Liquid Painting · PPPANIK',
 'impronte-moto':'Audioreactive Lumen-Print · PPPANIK',
 'cellule-istanze':'Cellular Noise with Instancing · elekktronaut'
};

export const REFERENCE_PRESETS=Object.entries(reconstructions).flatMap(([family,entries])=>
 entries.map(([slug,name,description,image='webp',release=0])=>({
  slug,name,description,family,release,aliases:[...new Set([...(REFERENCE_ALIASES[slug]||[]),tutorialTitles[slug]].filter(Boolean))],
  file:'previews/'+slug+'.prisma.json',
  image:'previews/'+(image.includes('.')?image:slug+'.'+image)
 })));

// Keep one entry per project in every picker. New additions lead the catalog
// for one batch, then return to their permanent technique when another arrives.
const latestRelease=Math.max(...REFERENCE_PRESETS.map(entry=>entry.release));
const isLatest=entry=>latestRelease>0&&entry.release===latestRelease;
export const CREATION_GROUPS=[
 ['latest','Ultime creazioni',REFERENCE_PRESETS.filter(isLatest)],
 ...REFERENCE_FAMILIES.map(([key,label])=>[key,label,REFERENCE_PRESETS
  .filter(entry=>entry.family===key&&!isLatest(entry)).sort((a,b)=>a.name.localeCompare(b.name,'it'))])
].filter(([, ,entries])=>entries.length);
