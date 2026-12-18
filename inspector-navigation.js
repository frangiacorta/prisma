import {META} from './model.js?v=1761fc660e50';
import {controlCondition,controlHelp} from './control-help.js?v=1761fc660e50';
import {controlValue,formatControl} from './inspector-shelf.js?v=1761fc660e50';
import {PANEL_GUIDES} from './workspace-layout.js?v=1761fc660e50';
import {referenceCards} from './preset-library.js?v=1761fc660e50';
import {hasBotanicalGrowth} from './botanical-model.js?v=1761fc660e50';
import {CONTROL_NAMES,BOTANICAL_SEARCH_ALIASES,FORM_SEARCH_ALIASES,SECTION_NAMES,recipeKey} from './control-vocabulary.js?v=1761fc660e50';
// An intent points to existing controls, never to a replacement preset.
// Keep the first result actionable and leave related controls after it.
const intentGroups=[
 ['polvere finissima|puntini piccoli|polvere sottile|granelli piccolissimi|particelle fini|pulviscolo','pSize pCount pSoftness','Riduci il diametro. Aumenta il numero per riempire la scena.'],
 ['granelli giganti|palline grosse|particelle grandi|nodi enormi','pSize pNodeRatio pSizeSpread','Aumenta il diametro, poi regola la dimensione relativa dei nodi.'],
 ['vernice bagnata|vernice lucida|effetto bagnato|smalto|effetto laccato','coat coatRoughness roughness gloss','Aumenta la vernice e riduci la sua ruvidità.'],
 ['rami che oscillano|vento tra i rami|rami al vento|rami mossi|far oscillare i rami','dynWind dynAmount dynGust dynStiffness','Attiva la dinamica e alza il vento. Le raffiche variano la spinta.'],
 ['tutto a fuoco|senza sfocatura|togli sfocatura|nessuna sfocatura|immagine nitida|metti a fuoco','focusBlur focusDepth','Imposta la sfocatura a zero per mantenere nitidi tutti i piani.'],
 ['ragnatela morbida|rete soffice|tela di ragno|fibre morbide','structWeaveMembrane structWeaveFinesse structWeaveFlex fiberPile','Aggiungi il velo tra i rami e regola finezza e flessione.'],
 ['luce dentro il fumo|fumo luminoso|fumo illuminato|illuminare il fumo|luce nella nebbia','pVolumeBounce pVolumeDensity pVolumeShadow','Con una luce accesa, aumenta la diffusione nelle zone in ombra.'],
 ['palline di cotone|lana|velluto|superficie pelosa|peluria|effetto cotone','fiberPile fiberLength fiberGrowth','Aumenta la peluria e poi allunga le fibre.'],
 ['fumo denso|nuvola densa|nebbia fitta|piu fumo','pVolumeDensity pVolumeContinuity pVolumeTurbulence','Aumenta la densità e regola la continuità del volume.'],
 ['entrare nel fumo|attraversare la nube|viaggio dentro il fumo','pVolumeDolly pVolumeDensity','Avanza con la camera attraverso il volume.'],
 ['capelli ricci|fili arricciati|arricciare i fili','filCurl filCurlTurns filLength','Aumenta la curvatura e regola i giri.'],
 ['scie lunghe|strisce di luce|strascico|coda luminosa','pTrailLength pTrailOpacity pTrailPersistence','Allunga le scie e controlla quanto rimangono visibili.'],
 ['film iridescente|colori cangianti|riflessi arcobaleno|riflessi colorati','iridescence thinFilm filmThickness','Regola l’iridescenza e lo spessore del film.'],
 ['aprire i fiori|sbocciare|fioritura|fiori che crescono','botFlowerGrowth botBloom botBloomDelay','Anima la crescita dei fiori e distribuisci le aperture nel tempo.'],
 ['steli lunghi|allungare il gambo','botStemLength botGrowth','Allunga lo stelo o animane lo sviluppo.'],
 ['piu rami|moltiplicare i rami|rami fitti','botBranching botBranchDepth botBranchGrowth','Regola il numero delle biforcazioni e la profondità.'],
 ['buco al centro|sfera bucata|bucare la sfera','hole holeAspect holeX holeY','Apri un foro e spostane il centro sui due assi.'],
 ['effetto vetro|vetro trasparente|vetro colorato|rendere trasparente','transparency refraction thickness','Aumenta la trasparenza e regola la rifrazione.'],
 ['vetro satinato|vetro opaco','roughness transparency','Alza la ruvidità di un materiale trasparente.'],
 ['aprire i petali|petali aperti','petalOpen petalCurl petalGrowth','Aumenta l’apertura. Regola quanto si piegano le punte.'],
 ['ombre morbide|ombre soffici','pSelfShadowSoftness pShadowSoftness','Allarga la penombra sulla forma o sul piano.'],
 ['punti lontani|distanziare i granelli|separare le particelle','pGrainSpacing pGroupSpacing','Aumenta lo spazio tra punti o tra gruppi.'],
 ['rete di punti|unire i punti|collegare le particelle|fili tra granelli','pLinks pLinkReach pLinkNeighbors pLinkWidth','Collega i granelli e scegli distanza e numero dei vicini.'],
 ['ruotare in orizzontale|un giro solo|fare un giro|rotazione completa','rotateY rotateX rotateZ','Anima l’angolo con un ciclo di 360° per giro.'],
 ['glitch verticale|disturbo verticale','finishGlitchShape finishGlitchAngle','In Struttura scegli Bande verticali.'],
 ['glitch brevissimo|glitch lampo|flash veloce','finishGlitchDuty finishGlitchFlashMs','Riduci la durata oppure attiva Impulsi brevi in millisecondi.'],
 ['fiamme|turbolenza nel fumo|vortici di fumo','pVolumeTurbulence pVolumeSmoke','Aumenta la turbolenza e il moto interno.'],
 ['mare mosso|onde liquide','bioWater pVolumeRoll','Regola l’ampiezza delle onde nel liquido.'],
 ['creare un vortice|risucchio|mulinello','pVortex pCounterflow pReentry','Aumenta il vortice e regola il ritorno delle particelle.'],
 ['materia che respira|membrana che si gonfia|effetto respiro','pBreath structBreath','Regola l’espansione ritmica della forma.'],
 ['fondere i colori|sfumare i colori|sovrapporre colori','colorSoftness colorLayers colorLayerMix','Allarga la sfumatura e mescola gli strati di colore.'],
 ['fondo sfocato|sfondo sfocato|profondita di campo','focusBlur focusDepth','Alza la sfocatura e scegli il piano nitido.'],
 ['effetto metallo|specchio|riflessi metallici','metal roughness','Alza la componente metallica e riduci la ruvidità.'],
 ['sfera in polvere|sgretolare la sfera|trasformare in granelli','sceneGrains grainDispersal pSize','Sposta la quota verso i granelli e regola la dispersione.'],
 ['pieghe della pelle|rughe organiche|superficie rugosa','textureWrinkles textureFolds textureRandomness','Aumenta le grinze e spezza la regolarità della trama.']
];
const contentWords=s=>s.split(' ').filter(x=>x.length>1&&!/^(come|far|fare|vorrei|per|piu|togliere|una|un|che|il|lo|la|le|di|da|nei|nel|nella|del|delle|sui|sul|con|su|al|alla)$/.test(x));
const intentIndex=intentGroups.flatMap(([names,keys,hint])=>names.split('|').map(name=>({words:contentWords(name),keys:keys.split(' '),hint})));
function searchIntent(terms){
 if(!terms.length)return null;
 return intentIndex.find(item=>item.words.length===terms.length&&item.words.every(x=>terms.includes(x)));
}
// Navigation only: the creation and its renderer are never changed here.
export const NAV_GROUPS=[
 {id:'shape',label:'Forma',tabs:[['shape','Forma','shape']]},
 {id:'material',label:'Materiale',tabs:[['material','Materiale','material']]},
 {id:'color',label:'Colori',tabs:[['color','Colori','palette']]},
 {id:'light',label:'Luci',tabs:[['light','Luci','sun']]},
 {id:'scene',label:'Scena',tabs:[['background','Scena','background']]},
 {id:'photo',label:'Filtri',tabs:[['photo','Filtri','photo']]},
 {id:'motion',label:'Movimento',tabs:[['motion','Movimento','motion']]},
 {id:'interaction',label:'Interazione',tabs:[['fields','Campi','move'],['body','Mani e braccia','orbit'],['audio','Audio','audio']]},
 {id:'library',label:'Libreria',tabs:[['library','Libreria','palette']]}
];
const PROCEDURES=[{"label": "Guscio e spessore", "aliases": ["Membrana", "Membrane vive"], "description": "Svuota il volume della forma mantenendo una parete di spessore regolabile. È una costruzione geometrica; non simula una membrana fisica."}, {"label": "Reticolo di fibre", "aliases": ["Fibre e tessitura", "Tessuto e connessioni"], "description": "Modella fili portanti, ponti di microfibre e noduli. Dagli stessi noduli puoi far crescere steli e coppe."}, {"label": "Suddivisione radiale e strati", "aliases": ["Lamelle e strati", "Veli e aureole", "Veli trasparenti e aureole"], "description": "Apre intervalli radiali, sezioni e gusci concentrici nella forma corrente. Trasparenza ed emissione si regolano nel materiale."}, {"label": "Filamenti su superficie", "aliases": ["Filamenti e spine", "Pianeti di filamenti"], "description": "Distribuisce filamenti ancorati alla superficie. Lunghezza, diametro, curvatura e raggruppamento permettono pelo, ciuffi e spine."}, {"label": "Curve toroidali e nodi", "aliases": ["Anelli e nodi", "Nodi morbidi"], "description": "Costruisce tubi o nastri lungo percorsi chiusi. Raggio, sezione, torsione e intreccio sono indipendenti."}, {"label": "Reazione-diffusione", "aliases": ["Crescita organica", "Gray Scott"], "description": "Il modello Gray–Scott genera un campo 3D. Qui il campo modifica colore, rugosità e normali (bump), non il contorno. Scorrimento trasporta il campo già calcolato."}, {"label": "Interferenza di pellicola", "aliases": ["Interferenza e iridescenza", "Cobalto e oro", "Pellicola madreperlacea"], "description": "I riflessi dipendono dallo spessore ottico e dalla variazione della pellicola. Cobalto e oro è un esempio di valori, non una modalità."}, {"label": "Bump procedurale", "aliases": ["Texture organica", "Grinze", "Pieghe della materia"], "description": "Una trama perturba le normali usate dalla luce. Produce l’aspetto di un rilievo senza cambiare la silhouette della geometria."}, {"label": "Distorsione ricorsiva 2D", "aliases": ["Warp ricorsivo", "Warp"], "description": "Ripete una deformazione delle coordinate dell’immagine nello stesso fotogramma. Non conserva immagini precedenti: il feedback temporale è un’altra funzione."}, {"label": "Rifrazione 2D", "aliases": ["Vetro", "Vetro ottico"], "description": "Deforma e filtra l’immagine della scena. È un trattamento finale, distinto dalla rifrazione del materiale 3D."}, {"label": "Oscillazione delle fibre", "aliases": ["Fibre che respirano", "Respiro delle fibre"], "description": "Varia periodicamente la posa delle fibre. Ampiezza, fase e ritardo regolano il movimento; non implica una simulazione di vento."}];
export const navigationTabs=engine=>NAV_GROUPS.flatMap(g=>g.tabs.map(t=>({id:t[0],label:t[1],icon:t[2],group:g.id,groupLabel:g.label})));
const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
PROCEDURES.push({label:'Campo di flusso',aliases:['flusso volumetrico','deformazione dello spazio','curl','advezione','vortici'],description:'Deforma superficie, fibre e granelli nello stesso campo. Intensità, dimensione e pieghe fini si possono automatizzare in Movimento.'});
PROCEDURES.push({label:'Deformazioni in serie',aliases:['torsione','flessione','rastremazione','bend','twist','taper'],description:'Applica fino a tre deformazioni nell’ordine scelto. Ogni passaggio ha un asse, un centro, un’estensione e un’intensità.'});
PROCEDURES.push({label:'Crescita botanica',aliases:['germinazione','pianta','fiore','infiorescenza','fioritura','albero','foglie','rami'],description:'Stelo, rami, foglie e fiori crescono con quattro controlli indipendenti. Scegli una pianta centrata oppure fai partire i germogli dalla superficie o dai granelli.'});
PROCEDURES.push({label:'Cellule e spine',aliases:['Cellule madreperlacee','Bolle iridescenti'],description:'Sviluppo cellulare fa crescere cellule e spine 3D sulla forma di base. Regola la madreperla in Materiale e anima crescita, respiro e flessione in Movimento.'});
export function renderNavigation(root,engine,tab,icon){
 const tabs=navigationTabs(engine),current=tabs.find(t=>t.id===tab)||tabs[0];
 root.innerHTML='<button type="button" class="library-entry '+(tab==='library'?'active':'')+'" data-tab="library" aria-pressed="'+(tab==='library')+'">Libreria</button><div class="nav-groups" aria-label="Aree di lavoro">'+NAV_GROUPS.filter(g=>g.id!=='library').map(g=>`<button id="nav-${g.id}" type="button" data-tab="${g.tabs[0][0]}" aria-pressed="${current.group===g.id}" class="nav-group ${current.group===g.id?'active':''}">${g.label}</button>`).join('')+'</div>'+(current.group==='interaction'?'<div class="nav-subtabs" aria-label="Interazione">'+NAV_GROUPS.find(g=>g.id==='interaction').tabs.map(([id,label])=>`<button type="button" data-tab="${id}" aria-pressed="${id===tab}">${label}</button>`).join('')+'</div>':'');
 for(const b of root.querySelectorAll('[data-tab]'))b.title=PANEL_GUIDES[b.dataset.tab]||'';
 document.getElementById('controls').setAttribute('aria-label',current.label);
 document.getElementById('panel-location').textContent=current.label;let guide=document.getElementById('panel-guide');if(!guide){guide=document.createElement('p');guide.id='panel-guide';root.after(guide);}guide.textContent=PANEL_GUIDES[tab]||'';
}
// Organize the actual markup once so the inspector, search breadcrumbs and
// disclosure memory all use the same structure, including for imported projects.
export function organizeSections(root,tab,state={}){
 if(tab==='library')return;
 for(const legacy of root.querySelectorAll('section.control-section')){
  const details=document.createElement('details'),heading=legacy.querySelector(':scope > h2');
  details.className='control-details';details.id=legacy.id;
  const summary=document.createElement('summary'),title=heading?.textContent||'';
  summary.textContent=title===title.toLocaleUpperCase('it')?title.charAt(0)+title.slice(1).toLocaleLowerCase('it'):title;
  heading?.remove();details.append(summary,...legacy.childNodes);legacy.replaceWith(details);
 }
 const top=()=>[...root.querySelectorAll(':scope > details')];
 const heading=node=>node?.querySelector(':scope > summary');
 const title=node=>heading(node)?.textContent;
 const find=name=>top().find(node=>title(node)===name);
 function rename(node,name){
  const summary=heading(node);if(!summary||summary.textContent===name)return;
  summary.dataset.searchAliases=summary.textContent;summary.textContent=name;
 }
 function nest(parent,names){
  if(parent)for(const name of names){const node=find(name);if(node&&node!==parent)parent.append(node);}
 }
 function group(label,id,names){
  const nodes=names.map(find).filter(Boolean);if(!nodes.length)return;
  const parent=document.createElement('details'),summary=document.createElement('summary');
  parent.className='control-details';parent.id=id;summary.textContent=label;
  nodes[0].before(parent);parent.append(summary,...nodes);return parent;
 }
 function merge(target,extra){
  if(!target||!extra||target===extra)return;
  heading(extra)?.remove();target.append(...extra.childNodes);extra.remove();
 }
 function order(names){
  // Keep the filter rack and any other non-section UI at the top.
  const rank=node=>{const index=names.indexOf(title(node));return index<0?names.length:index;};
  for(const node of top().sort((a,b)=>rank(a)-rank(b)))root.append(node);
 }
 if(tab==='shape'){
  const base=find('Forma di base')||find('Corpo')||find('Modifica la forma di partenza')||find('Inquadratura');
  const plant=hasBotanicalGrowth(state)&&[...root.querySelectorAll('details')].find(d=>title(d)==='Crescita botanica');
  if(base){base.id='shape-base';rename(base,'Forma di base');}
  const geometry=find('Trasformazione')||find('Inquadratura');if(base&&geometry&&base!==geometry)merge(base,geometry);
  const representation=find('Rappresentazione');
  if(representation){
   representation.id='shape-representation';
   if(base){
    const blend=representation.querySelector('[data-param="sceneGrains"]')?.closest('.param');
    const firstParameter=base.querySelector(':scope > .param');
    if(blend)base.insertBefore(blend,firstParameter);
    representation.querySelector(':scope > .help')?.remove();
   }
   nest(representation,['Granelli','Integrazione con la struttura','Connessioni','Scie']);
   rename(representation,'Granelli, connessioni e scie');
  }
  const growth=find('Appendici: petali e radici');
  if(growth){growth.id='shape-growth';nest(growth,['Gambo']);}
  group('Deformazioni e ritagli','shape-profile',['Deformazioni','Lobi e onde','Lobi, rami e addensamenti','Foro','Ritaglio','Piegatura e curvatura']);
  group('Gusci, anelli e frattali','shape-structure',['Composizione della struttura','Nucleo della nuvola','Volume particellare','Guscio e spessore','Curve toroidali e nodi','Frattali 3D']);
  group('Veli e strati','shape-layers',['Veli','Dalla forma ai veli','Disposizione degli strati','Suddivisione radiale e strati']);
  const bot=find('Crescita botanica');
  if(bot){
   bot.id='shape-botanical';
   const stems=find('Dimensioni degli steli');
   if(stems)merge([...bot.querySelectorAll('details')].find(x=>title(x)==='Stelo')||bot,stems);
  }
  if(plant){
   root.prepend(plant);plant.id='shape-botanical';
   const development=plant.querySelector('[data-param="botGrowth"]')?.closest('details');
   if(development)development.dataset.defaultOpen='true';
   const support=base?.querySelector('[data-base-form]')?.closest('details');
   if(support)rename(support,'Forma di supporto');
  }
  const web=find('Reticolo di fibre');if(web)web.id='shape-fibres';
  rename(find('Appendici: petali e radici'),'Petali e radici');
  rename(find('Filamenti su superficie'),'Filamenti e peli');
  const profile=find('Profilo 3D');
  if(profile)root.querySelector('#shape-profile')?.append(profile);
  order([...(plant?['Crescita botanica']:[]),'Forma di supporto','Forma di base','Deformazioni e ritagli','Granelli, connessioni e scie','Filamenti e peli','Reticolo di fibre','Veli e strati','Gusci, anelli e frattali','Cellule e spine',...(!plant?['Crescita botanica']:[]),'Petali e radici','Crescita e simulazioni','Campo spaziale']);
  for(const name of ['Reticolo di fibre','Filamenti e peli','Crescita botanica','Petali e radici']){
   const section=find(name);if(section)heading(section).dataset.searchAliases=(heading(section).dataset.searchAliases||'')+' fibre e ramificazioni';
  }
 }
 if(tab==='material'){
  const [film,...layers]=top().filter(d=>title(d)==='Iridescenza');
  for(const layer of layers)merge(film,layer);
  const surface=find('Superficie'),optics=find('Trasparenza e luce interna');
  if(surface&&optics){
   const rows=['transparency','fullness','thinShellMode','internalColor'].map(key=>{
    const el=surface.querySelector(`[data-param="${key}"],[data-check="${key}"],[data-color="${key}"]`);
    return el?.closest('.param,.check,.color-field');
   }).filter(Boolean);
   heading(optics).after(...rows);
  }
  nest(film,['Scorrimento del materiale']);
  rename(find('Fibre · riflessi')||find('Riflessi delle fibre'),'Riflessi delle fibre');
  const veil=find('Trasparenza degli strati');
  if(veil){rename(veil,'Materiale dei veli');nest(veil,['Nucleo']);}
  group('Trame e rilievi','material-texture',['Rilievo di superficie','Motivi organici']);
  group('Fibre e veli','material-fibres',['Peluria','Riflessi delle fibre','Materiale dei veli']);
  nest(surface,['Satinatura ed emissione']);
  order(['Superficie','Fumo e volume','Trasparenza e luce interna','Rivestimento','Iridescenza','Madreperla','Trame e rilievi','Fibre e veli']);
 }
 if(tab==='color'){
  const palette=find('Palette');
  if(palette){palette.id='color-palette';palette.dataset.defaultOpen='true';}
  const gradient=find('Gradiente');if(gradient)gradient.id='color-distribution';
  rename(find('Distribuzione sulle particelle'),'Colore dei granelli');
  rename(find('Colore sui veli'),'Colore dei veli');
  group('Colore per elemento','color-parts',['Colore dei granelli','Colore dei petali','Colore dei filamenti','Colore dei veli','Fasce dell’anello']);
  group('Centro e alone','color-glow',['Nucleo scuro','Alone']);
  order(['Palette','Gradiente','Strati di colore','Onde di colore','Colore per elemento','Centro e alone']);
 }
 if(tab==='light'){
  const lights=find('Luci'),selected=top().find(d=>/^luce [0-9]+$/i.test(title(d)));
  if(lights&&selected){nest(selected,['Posizione','Sorgente','Animazione']);lights.append(selected);}
  nest(find('Ambiente'),['Riflessi ambiente','Rotazione dei riflessi']);
  nest(find('Luce e ombre'),['Illuminazione','Luce sui veli']);
  order(['Luci','Ambiente','Luce e ombre']);
 }
 if(tab==='background'){
  nest(find('Ombre e caustiche'),['Ombra e caustica dei granelli']);
  group('Correzione immagine','scene-image',['Colore ed esposizione','Lente e grana']);
  order(['Inquadratura','Messa a fuoco','Sfondo','Ombre e caustiche','Correzione immagine']);
 }
 if(tab==='motion'){
  const grains=root.querySelector('[data-grain-motion-panel]');
  nest(grains,['Interpolazione del moto','Orbite','Pulsazione','Casualità del movimento','Correnti organiche','Tentacoli in movimento','Fasci esterni','Distorsione delle orbite','Ritmo e cadenze','Vincoli di distanza e flessione']);
  group('Movimento della forma','motion-structure',['Posa','Vento','Curve toroidali e nodi','Cellule e spine','Movimento dei veli']);
  group('Fili e reticolo','motion-fibres',['Filamenti su superficie','Impulsi sui filamenti','Reticolo di fibre']);
  group('Botanica e radici','motion-plant',['Crescita botanica','Radici: scorrimento','Radici: crescita','Radici: distribuzione']);
  order(['Tempo del loop','Animazioni','Collegamenti','Campo di flusso','Deformazioni in serie','Movimento della forma','Movimento dei granelli','Fili e reticolo','Botanica e radici','Dinamica','Movimenti pronti']);
 }
 if(tab==='photo'){
  group('Colore e canali','effects-color',['Mappa tonale','Separazione dei colori']);
  group('Campionamento e segni','effects-sampling',['Mosaico','Segni e caratteri','Linee modulate','Contorni']);
  group('Distorsione e persistenza','effects-distortion',['Glitch','Vetro ottico','Distorsione ricorsiva','Persistenza']);
  order(['Colore e canali','Campionamento e segni','Distorsione e persistenza','Aree','Preset filtri']);
 }
 if(tab==='audio'){
  const response=root.querySelector('#audio-response-controls'),input=root.querySelector('#audio-input-controls');if(response&&input)input.after(response);
 }
 for(const button of root.querySelectorAll('button[id^="reset-"]')){
  const parent=button.closest('details')||root,footer=document.createElement('div');footer.className='section-reset';
  parent.append(footer);footer.append(button);button.classList.remove('full');
 }
 for(const node of root.querySelectorAll('details')){
  const name=title(node),term=PROCEDURES.find(t=>(SECTION_NAMES[t.label]||t.label)===name);
  if(term){const p=document.createElement('p');p.className='help procedure-help';p.textContent=term.description;heading(node).after(p);}
 }
}
const searchable='input:not(.number):not(.hex-input):not([type=file]):not([type=hidden]),select,button:not([data-help-text]):not(.audio-link):not([data-animate-open])';
const everydayNames={
 pVolumeDolly:'zoom macro entra nella scena camera attraversamento',
 focusBlur:'tutto a fuoco messa a fuoco sfocatura sfocato profondita di campo nitidezza',
 pCount:'numero quantita punti particelle granelli densita',pSize:'punti diametro particelle',
 structWeaveCradle:'spider spiderweb tela ragno ragnatela rete',structWeaveCupSize:'diametro noduli palline',
 structWeaveFinesse:'microfibre sottili ragnatela',structWeaveTension:'elasticita tela tensione',
 pLinks:'link linee legami fili fra particelle',filLength:'fili capelli spine peli filamenti',
 botFlowerGrowth:'crescita fiori botanica',pVolumeContinuity:'nuvola nube fumo volumetrico',
 pVolumeDensity:'fumo densita nebbia vaporosa',grainDispersal:'particelle ferme movimento granelli'
};
function address(el){
 for(const a of el.attributes)if(a.name==='id')return '#'+CSS.escape(a.value);
 const attrs=[...el.attributes].filter(a=>a.name.startsWith('data-'));
 return attrs.length?el.tagName.toLowerCase()+attrs.map(a=>'['+a.name+'='+JSON.stringify(a.value)+']').join(''):null;
}
function entryLabel(el){
 const host=el.closest('.param,.field,.check,.color-field');
 if(host){const clone=host.cloneNode(true);clone.querySelectorAll('input,select,output,button,.range-ends,.parameter-unit,.condition-note').forEach(n=>n.remove());return clone.textContent.trim();}
 return el.getAttribute('aria-label')||el.textContent.trim();
}
export function mountControlSearch({assets=()=>[],getState=()=>null,getEngine,getMarkup,showTab,revealControl,prepare}){
 const input=document.getElementById('control-search'),results=document.getElementById('control-search-results'),status=document.getElementById('control-search-status');let entries=[],needsRefresh=true,loadingPanels=null;
 let group='',resources=[],limit=24;
 input.placeholder='Cerca comandi, preset e palette';
 const categories=[['','Tutto'],['parameter','Comandi'],['reference','Moodboard'],['saved','Salvati'],['palette','Palette']];
 function close(){results.hidden=true;status.textContent='';group='';limit=24;input.setAttribute('aria-expanded','false');}
 function drawTabs(){
  const tabs=document.createElement('div');tabs.className='search-facets';
  for(const [id,title] of categories){
   const b=document.createElement('button');b.type='button';b.textContent=title;b.setAttribute('aria-pressed',String(group===id));
   b.onclick=()=>{group=id;input.focus({preventScroll:true});search();};tabs.append(b);
  }
  results.append(tabs);
 }
 function refresh(){
  entries=[];
  const recipes=new Map();
  for(const tab of navigationTabs(getEngine())){
   const template=document.createElement('template');template.innerHTML=getMarkup(tab.id);
   if(tab.id==='library'){
    const presets=document.getElementById('presets');
    if(presets)template.content.append(presets.cloneNode(true));
   template.content.querySelector('#library-reference-grid')?.append(...referenceCards());
   }
   for(const el of template.content.querySelectorAll(searchable)){
    // The rack mirrors controls already indexed in their editable sections.
    // Moving a slot and toggling a slot would otherwise fill effect searches.
    if(el.closest('[data-finish-row]'))continue;
    const selector=address(el),label=CONTROL_NAMES[el.dataset.param]||entryLabel(el);if(!selector||!label)continue;
    const ancestors=[],legacy=[];let d=el.closest('details,section.control-section');while(d){const h=d.querySelector(':scope > summary,:scope > h2');ancestors.unshift(h?.textContent||'');if(h?.dataset.searchAliases)legacy.push(h.dataset.searchAliases);d=d.parentElement?.closest('details,section.control-section');}
    const aliases={tone:'esposizione luminosita saturazione correzione colore fotografia',photo:'filtri effetti finitura post processing',motion:'moto animazione animare muovere movimento ritmo velocita',fields:'attrazione repulsione magneti poli interazione',body:'webcam tracking mani braccia'};
    const oldNames=PROCEDURES.filter(t=>ancestors.some(a=>a.includes(t.label)||a.includes(SECTION_NAMES[t.label]||t.label))).flatMap(t=>[t.label,...t.aliases]);
    const parameterAliases={...BOTANICAL_SEARCH_ALIASES,structWeaveReach:['altezza dei rami','lunghezza dei germogli'],cellPearl:['cellule madreperlacee','madreperla','riflessi perlacei'],cellFilm:['spessore madreperla'],pAttract:['attrazione','campo orbitale','poli'],pRepel:['repulsione','campo orbitale','poli'],veilAmount:['veli','aureola','ventaglio','lamine','sfera in veli'],fiberGrowth:['peluria durante la crescita','pelo dei germogli'],fiberPile:['pelo','pelosità','cotone','lana','velluto'],fiberLength:['lunghezza peluria','fibrille'],structWeaveCradle:['ragnatele','tela','rete','fili'],structWeaveNodes:['palline','nodulo','giunzioni'],structWeaveCupSize:['grandezza delle palline'],structWeaveCupLight:['controluce','coppe illuminate'],lightBounce:['luce indiretta','riflessi vicini','rimbalzi','luce riflessa'],lightWrap:['luce morbida','ombra morbida'],pSelfShadow:['ombra di contatto','ombre reciproche'],hole:['buco','foro','buca','apertura'],rotateX:['gira','giro','ruota'],rotateY:['gira','giro','ruota'],rotateZ:['gira','giro','ruota'],transparency:['trasparente','vetro','opaco'],sceneGrains:['passaggio','morph','dissolvi','particelle','superficie'],pSize:['dimensione','grandezza','ingrandisci','spessore granelli'],pNodeRatio:['dimensione dei nodi'],structWeaveBranching:['ramificazione del reticolo','rami del reticolo'],pVeilTwist:['avvolgimento'],structDelay:['ritardo','sfasamento'],pReentry:['ricircolo','membrana particellare','ripiegamento','rivoltare','cavità'],growthFeed:['Nutrimento'],growthKill:['Consumo'],growthAge:['Sviluppo della trama'],growthDepth:['Incisione / rilievo'],filPhase:['Scorrimento'],filWind:['Oscillazione delle punte'],structBreath:['Dilatazione del respiro'],structFlap:['Apertura del battito'],glow:['Diffusione alone'],emission:['Luce propria']};
    const parameter=el.dataset.param||el.dataset.path||el.dataset.color||el.dataset.finishSelect;
    oldNames.push(...legacy,...(parameterAliases[parameter]||[]),...(FORM_SEARCH_ALIASES[parameter]||[]),everydayNames[parameter]||'');
    const haystack=clean([label,parameter,META[parameter]?.[0],entryLabel(el),...ancestors,...oldNames,el.dataset.searchAliases||'',tab.label,({structure:'geometria forma',look:'materiale luce aspetto',post:'post processing filtri',interaction:'modulazione interazione'})[tab.group]||'',aliases[tab.id]||''].join(' '));
    const key=recipeKey(el);
    if(key&&recipes.has(key)){recipes.get(key).haystack+=' '+haystack;continue;}
    const entry={tab:tab.id,label,key:parameter,parameter:el.matches('input,select'),path:[...(tab.groupLabel===tab.label?[tab.label]:[tab.groupLabel,tab.label]),...ancestors].join(' › '),selector,haystack};
    entry.tokens=haystack.split(' ');
    if(parameter&&META[parameter])entry.help=clean(controlHelp(parameter,getEngine())||'');
    entries.push(entry);if(key)recipes.set(key,entry);
   }
  }
 }
 function search(more=false){
  if(more!==true){limit=group?60:24;results.scrollTop=0;}
  input.setAttribute('aria-expanded','true');
  const words=clean(input.value).split(' ').filter(Boolean);
  if(!words.length&&!group){
   results.replaceChildren();results.hidden=false;drawTabs();status.textContent='';
   const list=document.createElement('div');list.className='search-examples';
   for(const [label,query] of [['Polvere finissima','polvere finissima'],['Ragnatela morbida','ragnatela morbida'],['Luce dentro il fumo','luce dentro il fumo'],['Vernice bagnata','vernice bagnata'],['Tutto a fuoco','tutto a fuoco'],['Rami che oscillano','rami che oscillano'],['Audio PC','audio pc']]){
    const button=document.createElement('button');button.type='button';button.textContent=label;
    button.onclick=()=>{input.value=query;input.focus({preventScroll:true});search();};list.append(button);
   }
   results.append(list);return;
  }
  if(needsRefresh){
   refresh();resources=assets().map(a=>({...a,haystack:clean([a.label,a.path,a.keywords||''].join(' '))}));needsRefresh=false;
  }
  if(prepare&&!loadingPanels){
   loadingPanels=prepare().then(()=>{
    needsRefresh=true;
    if(document.activeElement===input&&input.value.trim())search();
   }).catch(()=>{loadingPanels=null;});
  }
  const snapshot=getState();
  const full=words.join(' '),terms=contentWords(full),intent=searchIntent(terms),score=entry=>{
   const label=clean(entry.label),tokens=entry.tokens||entry.haystack.split(' ');
   if(!full)return 1;
   if(label===full)return entry.key?110:entry.run?105:entry.tab==='library'?84:100;
   if(intent&&entry.key&&intent.keys.includes(entry.key))return 108-intent.keys.indexOf(entry.key);
   if(entry.parameter&&words.every(word=>label.split(' ').includes(word)))return 90;
   if(label.startsWith(full))return 70;
   if(words.every(w=>tokens.includes(w)))return 50;
   if(words.every(w=>tokens.some(t=>t.startsWith(w))))return 30;
   if(terms.length&&entry.help&&terms.every(w=>entry.haystack.includes(w)||entry.help.includes(w)))return 12;
   return 0;
  };
  const actions=[['Flow','#single-flow-open','evoluzione scena unica mix'],['Nuova creazione','#reset','ricomincia sfera semplice'],['Salva preset','#favorite','aggiungi alla libreria'],['Fluoddity','.topbar .ultra-open','simulazione particelle'],['TouchDesigner','#td-open','connessione td'],['Rifai','#redo','ripeti redo'],['Guida pratica','#guide-open','tutorial'],['Prestazioni','#performance-open','gpu qualità risoluzione'],['Audio PC','.pc-options','suono musica modula audio pc spotify ritardo tempo cassa'],['Esporta','#export-open','scarica video video mp4 immagine png'],['Playground','#playground-open','live performance consolle'],['Preset','#gallery-open','reference dalla moodboard i miei preset importa json apri salva'],['Annulla','#undo','indietro annulla undo'],['Variazione casuale','#randomize','varia casuale'],['Schermo intero','#fullscreen','grande fullscreen']].map(([label,selector,aliases])=>({label,selector,path:'Comando',haystack:clean(label+' '+aliases),action:true}));
  const found=[...entries.filter(e=>!e.selector.includes('data-recipe-file')&&!e.selector.includes('data-mood=')),...actions,...resources]
   .filter(e=>!group||group===(e.group||'parameter')).map(entry=>({entry,rank:score(entry)})).filter(x=>x.rank>0).sort((a,b)=>b.rank-a.rank).map(x=>x.entry);
  const top=results.scrollTop;
  results.replaceChildren();results.hidden=false;status.textContent=found.length?found.length+(found.length===1?' risultato':' risultati'):'';
  drawTabs();
  if(intent&&found.some(e=>intent.keys.includes(e.key))){
   const note=document.createElement('p');note.className='pr-intent';note.textContent=intent.hint;results.append(note);
  }
  if(!found.length){const empty=document.createElement('p');empty.className='search-empty';empty.textContent=group==='saved'&&!words.length?'Non hai ancora salvato preset.':'Nessun risultato. Cambia la ricerca o la categoria.';results.append(empty);}
  for(const entry of found.slice(0,limit)){
   const b=document.createElement('button');b.type='button';b.className='control-search-result';if(entry.key)b.dataset.resultKey=entry.key;const title=document.createElement('strong'),path=document.createElement('small');title.textContent=entry.label;path.textContent=entry.path;b.append(title,path);
   if(entry.key&&snapshot){
    const value=controlValue(snapshot,entry.key);
    if(typeof value==='number'||typeof value==='boolean'){
     const condition=controlCondition(snapshot,entry.key);
     const readout=document.createElement('span');readout.textContent=formatControl(entry.key,value);readout.className='search-value';
     title.after(readout);b.classList.add('search-parameter');
     if(condition){
      const reason=document.createElement('small');reason.className='search-condition';reason.textContent=condition;b.append(reason);
     }
    }
   }
   if(entry.image){
    const img=document.createElement('img');img.src=entry.image;img.alt='';img.loading='lazy';b.classList.add('with-thumb');b.prepend(img);
   }
   if(entry.colors){
    const strip=document.createElement('span');strip.className='search-swatches';
    for(const c of entry.colors){const swatch=document.createElement('i');swatch.style.background=c;strip.append(swatch);}
    b.append(strip);
   }
   b.onclick=()=>{input.value='';close();if(entry.run){input.blur();entry.run();return;}if(entry.action){document.querySelector(entry.selector)?.click();return;}showTab(entry.tab);const panel=document.getElementById('controls');if(panel.classList.contains('only-changed'))panel.querySelector('#controls-changed')?.click();const target=panel.querySelector(entry.selector);if(!target){revealControl?.(entry);return;}
    if(target.hidden&&target.matches('[data-library-item]'))document.querySelector('#preset-browser .quiet')?.click();
    const picker=target.closest('.base-form-grid')?.previousElementSibling;
    if(picker?.matches('.primitive-select[aria-expanded=false]'))picker.click();
    let d=target.closest('details');while(d){d.open=true;d=d.parentElement.closest('details');}const host=target.closest('.param,.field,.check,.color-field')||target;host.classList.add('search-highlight');requestAnimationFrame(()=>{document.getElementById('controls').classList.add('search-reveal');target.focus({preventScroll:true});target.scrollIntoView({block:'center',behavior:'smooth'});});setTimeout(()=>host.classList.remove('search-highlight'),2200);};results.append(b);
  }
  if(found.length>limit){
   const next=document.createElement('button');next.type='button';next.className='search-more';
   const count=Math.min(48,found.length-limit);next.textContent='Mostra altri '+count;
   next.onclick=()=>{const index=limit;limit+=count;search(true);results.querySelectorAll('.control-search-result')[index]?.focus({preventScroll:true});};
   results.append(next);
  }
  if(more===true)results.scrollTop=top;
 }
 input.addEventListener('focus',e=>{if(results.contains(e.relatedTarget))return;needsRefresh=true;search();});input.addEventListener('input',search);
 document.getElementById('control-search-clear').onclick=()=>{input.value='';close();input.focus();};
 input.addEventListener('keydown',e=>{if(e.key==='Escape'){input.value='';close();}if(e.key==='ArrowDown'){e.preventDefault();if(results.hidden)search();(results.querySelector('.control-search-result')||results.querySelector('.search-examples button,.search-facets button'))?.focus();}if(e.key==='Enter'){e.preventDefault();if(!results.hidden)results.querySelector('.control-search-result')?.click();}});
 results.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const buttons=[...results.querySelectorAll('button')],i=buttons.indexOf(document.activeElement),next=e.key==='Home'?0:e.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,i+(e.key==='ArrowDown'?1:-1)));buttons[next]?.focus();}if(e.key==='Escape'){input.value='';input.focus();close();}});
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('.inspector-search'))close();});
 return {close};
}
