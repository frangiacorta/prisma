// The continuous parameters are ordinary Prisma tracks. Topology changes
// are discrete edits and stay out of audio / per-frame modulation.
export const sources=['bioTree','bioFan','bioSmoke','bioCoral','bioLenia','bioWater','bioSwarm'];
const unit=label=>[label,0,1,.01], signed=label=>[label,-1,1,.01];
export const BIO_META={
 bioTree:unit('Ramificazione · EZ-Tree'),bioFan:unit('Crescita differenziale · Fola'),
 bioSmoke:unit('Colonna di fumo'),bioCoral:unit('Corallo · Gray–Scott 3D'),
 bioLenia:unit('Colonie · Flow-Lenia'),bioWater:unit('Onde nel liquido'),bioSwarm:unit('Sciame'),
 bioSupport:unit('Visibilità della sorgente'),bioAttach:unit('Adesione alla sorgente'),bioSites:['Punti di germinazione',1,12,1],
 bioScale:['Scala della crescita',.04,3,.01],bioTurn:['Orientamento (°)',-180,180,1],
 bioFlow:unit('Evoluzione del campo'),bioFlex:unit('Flessione elastica'),
 bioBranches:['Rami per livello',1,9,1],bioLevels:['Livelli dei rami',1,3,1],
 bioAngle:['Apertura dei rami (°)',5,88,1],bioLeaves:unit('Chioma'),
 bioLaminae:['Lamine radiali',1,24,1],bioLayers:['Corone sovrapposte',1,5,1],
 bioFold:signed('Ripiegamento del lembo'),bioRepel:unit('Repulsione dei bordi e dei germogli'),
 bioLift:signed('Spinta verticale'),bioNet:unit('Pareti delle celle'),
 bioCompetition:unit('Competizione fra specie'),bioIso:['Soglia di estrazione',.06,.86,.01]
};
export const BIO_DEFAULTS={...Object.fromEntries(sources.map(k=>[k,0])),bioSupport:1,bioAttach:1,bioSites:1,bioScale:1,bioTurn:0,bioFlow:.68,bioFlex:.33,bioBranches:5,bioLevels:2,bioAngle:52,bioLeaves:.62,bioLaminae:9,bioLayers:2,bioFold:.38,bioRepel:.56,bioLift:.64,bioNet:.72,bioCompetition:.5,bioIso:.34};
export const BIO_TRACKS=Object.fromEntries([...sources,'bioScale','bioTurn','bioFlow','bioFlex','bioFold','bioLift','bioNet','bioLeaves','bioAttach','bioSupport'].map(k=>{const [label,lo,hi,step]=BIO_META[k];return [k,[label,0,Math.max(Math.abs(lo),hi),step]]}));
export const hasSource=(s,k)=>s[k]>0||!!s.motions?.[k]?.enabled;
export const growing=s=>sources.some(k=>hasSource(s,k));
export const BIO_HELP={
 bioTree:'Fa avanzare la crescita dalla base del tronco alle punte. I livelli regolano le biforcazioni.',
 bioFan:'Suddivide il margine di ciascuna lamina e allunga il tessuto verso la punta.',
 bioSmoke:'Fa salire una rete di celle e particelle lungo la corrente. Inverti Spinta verticale per farla scendere.',
 bioCoral:'Fa emergere una superficie dalle concentrazioni chimiche. In Materia regola alimentazione, rimozione, diffusione e iterazioni.',
 bioLenia:'Trasporta due popolazioni che si contendono lo spazio. La massa di ogni specie si conserva.',
 bioWater:'Dà altezza alle onde e sposta le altre crescite nello stesso campo.',
 bioSwarm:'Distribuisce particelle lungo le correnti delle colonie. Diametro e opacità seguono i granelli.',
 bioSites:'Numero di radici campionate sulla forma o fra i granelli. Apri una crescita per usarle.',
 bioSupport:'Nasconde il corpo di partenza lasciando la crescita ancorata alla geometria.',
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
 controls(sources)+group('Origine e movimento',['bioSupport','bioAttach','bioSites','bioScale','bioTurn','bioFlow','bioFlex','bioRepel'])+
 group('Albero',['bioBranches','bioLevels','bioAngle','bioLeaves'])+group('Lamine e strati',['bioLaminae','bioLayers','bioFold'])+
 group('Fumo e celle',['bioLift','bioNet'])+group('Colonie e corallo',['bioCompetition','bioIso'])+
 '<p class="help">Le radici seguono la forma o i granelli. Con adesione a zero crescono dal centro. Il corallo usa la reazione-diffusione di Materia.</p><button id="bio-glb" type="button">Esporta crescita in GLB</button>');
}

export function meshConfig(s){
 const on=sources.map(k=>hasSource(s,k));
 return {on,seed:s.seed,tree:on[0]?[s.bioBranches,s.bioLevels,s.bioAngle]:null,fan:on[1]?[s.bioLaminae,s.bioLayers,s.bioRepel]:null,
  coral:on[3]?[s.bioIso,s.growthFeed,s.growthKill,s.growthDiffusion,s.growthAge,s.growthSeed]:null,
  field:on.slice(4).some(Boolean)?s.bioCompetition:null};
}
