// Topology and shader controls use the same timeline and live routes.
export const sources=['bioTree','bioFan','bioSmoke','bioCoral','bioLenia','bioWater','bioSwarm'];
const unit=label=>[label,0,1,.01], signed=label=>[label,-1,1,.01];
export const BIO_META={
 bioTree:unit('Ramificazione · EZ-Tree'),bioFan:unit('Crescita differenziale · Fola'),
 bioSmoke:unit('Colonna di fumo'),bioCoral:unit('Corallo · Gray–Scott 3D'),
 bioLenia:unit('Colonie · Flow-Lenia'),bioWater:unit('Onde nel liquido'),bioSwarm:unit('Sciame'),
 bioTransfer:unit('Radici sui rami e sui fili'),bioCubes:['Lato dei cubi',0,1.2,.002],bioTrails:unit('Scie sulla struttura'),
 bioSupport:unit('Visibilità della sorgente'),bioAttach:unit('Adesione alla sorgente'),bioSites:['Punti di germinazione',1,24,1],
 bioScale:['Scala della crescita',.04,3,.01],bioTurn:['Orientamento (°)',-180,180,1],
 bioFlow:unit('Evoluzione del campo'),bioFlex:unit('Flessione elastica'),
 bioBranches:['Rami per livello',1,9,1],bioLevels:['Livelli dei rami',1,3,1],
 bioAngle:['Apertura dei rami (°)',5,88,1],bioLeaves:unit('Chioma'),
 bioLaminae:['Lamine radiali',1,24,1],bioLayers:['Corone sovrapposte',1,5,1],
 bioFold:signed('Ripiegamento del lembo'),bioRepel:unit('Repulsione dei bordi e dei germogli'),
 bioLift:signed('Spinta verticale'),bioNet:unit('Pareti delle celle'),
 bioCompetition:unit('Competizione fra specie'),bioIso:['Soglia di estrazione',.06,.86,.01]
};
export const BIO_DEFAULTS={...Object.fromEntries(sources.map(k=>[k,0])),bioTransfer:0,bioCubes:0,bioTrails:0,bioSupport:1,bioAttach:1,bioSites:1,bioScale:1,bioTurn:0,bioFlow:.68,bioFlex:.33,bioBranches:5,bioLevels:2,bioAngle:52,bioLeaves:.62,bioLaminae:9,bioLayers:2,bioFold:.38,bioRepel:.56,bioLift:.64,bioNet:.72,bioCompetition:.5,bioIso:.34};
export const BIO_TRACKS=Object.fromEntries(Object.keys(BIO_META).map(k=>{const [label,lo,hi,step]=BIO_META[k];return [k,[label,0,Math.max(Math.abs(lo),hi),step]]}));
export const growthTarget=path=>typeof path==='string'&&/^param:[AB]:bio/.test(path)&&Object.hasOwn(BIO_META,path.slice(8));
export const hasSource=(s,k)=>s[k]>0||!!s.motions?.[k]?.enabled||!!s._bioRoutes?.includes(k);
export function bioValue(key,value){
 const [,a,b,step]=BIO_META[key];
 return Math.max(a,Math.min(b,Math.round(value/step)*step));
}
export const growing=s=>sources.some(k=>hasSource(s,k));
// Acyclic order: the editable carrier, plant, woven graph, growth and its emissions.
export const emitters=s=>hasSource(s,'bioCubes')||hasSource(s,'bioTrails');
export const structureVolume=s=>s.pVolumeSource===3&&(s.pVolumeContinuity>0||s.motions?.pVolumeContinuity?.enabled);
export const followsStructure=s=>emitters(s)||structureVolume(s)||growing(s)&&hasSource(s,'bioTransfer');
export const BIO_HELP={
 bioTransfer:'Sposta le radici dal corpo ai rami o ai fili già disegnati. Regola Adesione alla sorgente per avvicinarle al centro.',
 bioCubes:'Fa crescere cubi sulla struttura più esterna. Punti di germinazione sceglie quanti. Il colore viene dalla superficie a cui sono ancorati.',
 bioTrails:'Fa uscire scie dalla crescita, dai fili o dai rami. Usa lunghezza, spessore, numero, dissolvenza e opacità delle scie. Per il fumo scegli Struttura nella sorgente del volume.',
 bioTree:'Fa avanzare la crescita dalla base del tronco alle punte. I livelli regolano le biforcazioni.',
 bioFan:'Suddivide il margine di ciascuna lamina e allunga il tessuto verso la punta.',
 bioSmoke:'Fa salire una rete di celle e particelle lungo la corrente. Inverti Spinta verticale per farla scendere.',
 bioCoral:'Fa emergere una superficie dalle concentrazioni chimiche. In Materia regola alimentazione, rimozione, diffusione e iterazioni.',
 bioLenia:'Trasporta due popolazioni che si contendono lo spazio. La massa di ogni specie si conserva.',
 bioWater:'Dà altezza alle onde e sposta le altre crescite nello stesso campo.',
 bioSwarm:'Distribuisce particelle lungo le correnti delle colonie. Diametro e opacità seguono i granelli.',
 bioSites:'Ogni punto ospita tutte le crescite attive. Aumenta il numero per coprire la forma. Con adesione a zero le radici coincidono al centro.',
 bioSupport:'A zero nasconde il supporto. Rami, fili e innesti restano agganciati alla geometria in movimento.',
 bioAttach:'A zero la crescita parte dal centro. A uno segue i punti mobili della forma.',
 bioScale:'Dimensione di ogni crescita rispetto alla forma di origine.',
 bioTurn:'Ruota le crescite attorno al loro asse locale.',
 bioFlow:'A zero ferma il campo interno. Le animazioni della scena restano attive.',
 bioFlex:'Ritarda e piega le estremità rispetto alla radice.',
 bioBranches:'Numero di nuove diramazioni da ogni ramo in EZ-Tree.',
 bioLevels:'Numero di generazioni dopo il tronco. Ogni generazione moltiplica i rami.',
 bioAngle:'Inclina i rami rispetto al tronco.',
 bioLeaves:'Apre o ritira le foglie alle estremità di EZ-Tree.',
 bioLayers:'Ripete le lamine in anelli concentrici, sfasati fra loro.',
 bioLaminae:'Numero di lamine attorno a ciascuna radice.',
 bioFold:'Arrotola il bordo di Fola verso l’interno o verso l’esterno.',
 bioRepel:'Separa i bordi delle lamine. Con più radici allontana le estremità dai punti di germinazione vicini.',
 bioNet:'Dà corpo ai legami della colonna e rende visibili le pareti tra le celle.',
 bioLift:'Cambia direzione alla colonna di fumo e ne regola l’altezza.',
 bioCompetition:'Regola la repulsione tra le specie di Flow-Lenia e la traiettoria dello sciame.',
 bioIso:'Nel corallo mantiene le regioni sopra questa concentrazione. Più alta è la soglia, meno volume rimane.'
};
export function bioPanel(s,h){
 const controls=keys=>keys.map(k=>h.slider(k)).join('');
 const group=(title,keys)=>h.details(title,controls(keys));
 return h.section('Crescita e simulazioni',
 controls(sources.slice(0,4))+controls(['bioSites','bioAttach','bioScale'])+
 '<div class="bio-distribution"><span>Distribuisci</span><button type="button" data-roots="1">Singola</button><button type="button" data-roots="5">5 punti</button><button type="button" data-roots="12">12 punti</button><button type="button" data-roots="24">24 punti</button></div>'+
 controls(sources.slice(4))+group('Innestare sulla struttura',['bioCubes','bioTrails','bioTransfer'])+group('Origine e movimento',['bioSupport','bioTurn','bioFlow','bioFlex','bioRepel'])+
 group('Albero',['bioBranches','bioLevels','bioAngle','bioLeaves'])+group('Lamine e strati',['bioLaminae','bioLayers','bioFold'])+
 group('Fumo e celle',['bioLift','bioNet'])+group('Colonie e corallo',['bioCompetition','bioIso'])+
 '<p class="help">Le radici seguono la forma o i granelli. Con adesione a zero crescono dal centro. Il corallo usa la reazione-diffusione di Materia.</p><button id="bio-glb" type="button">Esporta crescita in GLB</button>');
}

export function meshConfig(s){
 const on=sources.map(k=>hasSource(s,k));
 const values={};
 for(const k of ['bioBranches','bioLevels','bioAngle','bioLaminae','bioLayers','bioRepel','bioCompetition','bioIso'])values[k]=bioValue(k,s[k]??BIO_DEFAULTS[k]);
 s={...s,...values};
 return {on,seed:s.seed,tree:on[0]?[s.bioBranches,s.bioLevels,s.bioAngle]:null,fan:on[1]?[s.bioLaminae,s.bioLayers,s.bioRepel]:null,
  coral:on[3]?[s.bioIso,s.growthFeed,s.growthKill,s.growthDiffusion,s.growthAge,s.growthSeed]:null,
  field:on.slice(4).some(Boolean)?s.bioCompetition:null};
}

export const FLOW_GROWTH=[['auto','Automatica'],['off','Nessuna'],...sources.map(k=>[k,BIO_META[k][0]])];
// Seed ordinary controls on new scenes. Manual and imported decks keep their
// anchors, animations and material. A warm take keeps its existing topology.
export function composeGrowth(s,f,r){
 const key=f.growth||'auto';
 if(key==='off'||key==='auto'&&r(800)>.14+.32*f.variety)return;
 const families={organic:[0,1,3,4],calm:[1,5,0],electric:[2,6,4],atmosphere:[2,3,5,6]};
 const family=families[f.mood]&&r(820)>.4*f.variety?families[f.mood]:[0,1,2,3,4,5,6];
 const k=key==='auto'?sources[family[Math.floor(family.length*r(801))]]:key;
 if(!sources.includes(k))return;
 s[k]=.75+.23*r(802);
 const partner={bioTree:'bioFan',bioFan:'bioSwarm',bioSmoke:'bioSwarm',bioCoral:'bioWater',bioSwarm:'bioLenia',bioWater:'bioLenia',bioLenia:'bioSwarm'};
 if(key==='auto'&&r(803)<f.variety*.46)s[partner[k]]=.3+.44*r(804);
 s.bioSites=k==='bioSmoke'?1:1+Math.floor(3*r(805));
 s.bioScale=(.5+.45*r(806))/Math.sqrt(s.bioSites);
 s.bioAttach=.62+.38*r(807);s.bioFlow=.47+.51*r(808);s.bioFlex=.15+.7*r(809);
 s.bioLaminae=4+Math.floor(10*r(810));s.bioLayers=1+Math.floor(3*r(811));
 s.bioBranches=3+Math.floor(r(812)*4);s.bioAngle=Math.round(24+r(813)*50);
 s.bioFold=1.6*r(814)-.8;s.bioTurn=Math.round(r(815)*240-120);
 s.bioNet=.4+.53*r(816);s.bioCompetition=r(817);s.bioIso=.22+.26*r(818);
 if(key==='auto'){
  if(s.botGrowth||s.botFlowerGrowth||s.structWeaveNodes||s.structWeaveCradle||s.structWeaveMembrane)s.bioTransfer=.65+.35*r(821);
  if(r(822)<.33*f.variety){
   if(r(823)<.5)s.bioCubes=.035+.11*r(824);
   else if(s.pTrailCount&&s.pTrailOpacity&&s.pTrailLength)s.bioTrails=.42+.54*r(825);
  }
 }
 s.motions[k]={...s.motions[k],enabled:true,mode:'wave',amplitude:.13+.16*f.intensity,phase:Math.round(360*r(819)),cycles:1};
}
