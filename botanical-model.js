export const BOTANICAL_GROWTH_KEYS=['botGrowth','botBranchGrowth','botLeafGrowth','botFlowerGrowth'];
export const botanicalAges=s=>[s.botGrowth??0,s.botBranchGrowth??s.botGrowth??0,s.botLeafGrowth??s.botGrowth??0,s.botFlowerGrowth??s.botGrowth??0];
export const botanicalActive=s=>botanicalAges(s).some(value=>value>0);
export const botanicalMotion=s=>BOTANICAL_GROWTH_KEYS.some(key=>s.motions?.[key]?.enabled);
export const hasBotanicalGrowth=s=>botanicalActive(s)||botanicalMotion(s);

export function botanicalSupportCount(s,hasSurface){
 const shoots=Math.max(1,Math.min(12,Math.round(s.botShoots??1)));
 if(hasSurface||s.pLiving>0)return shoots;
 return Math.min(shoots,Math.max(0,Math.round(s.pCount??0)));
}

// Multipliers preserve authored proportions at 1. Signed edits preserve the
// seeded pose at 0, including in projects saved before these controls existed.
const scale = name => [name, .05, 6, .01];
const signed = name => [name, -1, 1, .01];
const azimuth = name => [name, -180, 180, 1];
const variation = name => [name, 0, 1, .01];
export const BOTANICAL_SCALE_KEYS = new Set([
 'botStemLength','botStemWidth','botBranchLength','botBranchWidth','botLeafSize','botLeafWidth','botFlowerSize','botFlowerDepth'
]);
export const BOTANICAL_META = {
 botGrowth: ['Crescita dello stelo', 0, 1, .01],
 botBranchGrowth: ['Crescita dei rami', 0, 1, .01],
 botLeafGrowth: ['Crescita delle foglie', 0, 1, .01],
 botFlowerGrowth: ['Crescita dei fiori', 0, 1, .01],
 botShoots: ['Numero di germogli', 1, 12, 1],
 botAttach: ['Ancoraggio dei germogli', 0, 1, .01],
 botStemLength: scale('Lunghezza dello stelo'),
 botStemWidth: scale('Spessore dello stelo principale'),
 botStemDirection: signed('Inclinazione dello stelo'),
 botStemAzimuth: azimuth('Azimut dello stelo'),
 botStemVariation: variation('Irregolarità degli steli'),
 botBranching: ['Quantità di rami', 0, 1, .01],
 botBranchDepth: ['Ordini di ramificazione aggiuntivi', 0, 3, 1],
 botBranchLength: scale('Lunghezza dei rami'),
 botBranchWidth: scale('Spessore dei rami'),
 botSpread: ['Apertura dei rami', 0, 1, .01],
 botBranchDirection: signed('Inclinazione dei rami'),
 botBranchAzimuth: azimuth('Azimut dei rami'),
 botBranchBend: signed('Curvatura dei rami'),
 botBranchVariation: variation('Irregolarità dei rami'),
 botLeaves: ['Quantità di foglie', 0, 1, .01],
 botLeafSize: scale('Dimensione delle foglie'),
 botLeafWidth: scale('Larghezza delle foglie'),
 botLeafDirection: signed('Inclinazione delle foglie'),
 botLeafAzimuth: azimuth('Azimut delle foglie'),
 botLeafBend: signed('Curvatura delle foglie'),
 botLeafVariation: variation('Irregolarità delle foglie'),
 botBloom: ['Quantità di fiori', 0, 1, .01],
 botBloomDelay: ['Ritardo della fioritura', 0, 1, .01],
 botFlowerSize: scale('Dimensione dei fiori'),
 botFlowerDepth: scale('Profondità della corolla'),
 botFlowerDirection: signed('Inclinazione dei fiori'),
 botFlowerAzimuth: azimuth('Azimut dei fiori'),
 botFlowerBend: signed('Curvatura dei petali dei fiori'),
 botFlowerVariation: variation('Irregolarità dei fiori')
};
export const BOTANICAL_TRACKS = Object.fromEntries(Object.entries(BOTANICAL_META).map(
 ([key,[name,min,max,step]]) => [key,[name,0,Number((max-min).toFixed(4)),step]]
));
export const BOTANICAL_DEFAULTS = {
 botGrowth: 0, botBranchGrowth: 0, botLeafGrowth: 0, botFlowerGrowth: 0,
 botShoots: 1, botAttach: 1, botStemLength: 1, botStemWidth: 1, botStemDirection: 0, botStemAzimuth: 0, botStemVariation: 0,
 botBranching: .65, botBranchDepth: 0, botSpread: .55, botBranchLength: 1, botBranchWidth: 1,
 botBranchDirection: 0, botBranchAzimuth: 0, botBranchBend: 0, botBranchVariation: 0,
 botLeaves: .45, botLeafSize: 1, botLeafWidth: 1, botLeafDirection: 0, botLeafAzimuth: 0, botLeafBend: 0, botLeafVariation: 0,
 botBloom: .8, botBloomDelay: .56, botFlowerSize: 1, botFlowerDepth: 1, botFlowerDirection: 0, botFlowerAzimuth: 0, botFlowerBend: 0, botFlowerVariation: 0
};
const tiltHelp = subject => `Inclina ${subject} rispetto alla pianta. I valori negativi puntano verso il basso, i positivi verso l’alto. Zero conserva l’inclinazione naturale.`;
const azimuthHelp = subject => `Ruota ${subject} attorno all’asse verticale locale nei due sensi, fino a mezzo giro. Zero conserva l’orientamento originale.`;
const variationHelp = subject => `Varia orientamento e dimensioni ${subject} secondo il seme della scena. Zero conserva la forma originale. A seme fisso ogni elemento conserva la propria variazione durante il movimento.`;
export const BOTANICAL_HELP = {
 botGrowth: 'Regola quanto è cresciuto il fusto principale. A zero il fusto scompare.',
 botBranchGrowth: 'Regola quanto si sono allungati i rami e i rametti che sostengono i fiori.',
 botLeafGrowth: 'Regola quanto si sono sviluppate le foglie. La quantità decide quante foglie sono visibili.',
 botFlowerGrowth: 'Regola lo sviluppo dei boccioli e l’apertura delle corolle. La quantità decide quanti fiori sono visibili.',
 botShoots: 'Numero degli steli principali. Ogni stelo sviluppa i propri rami e conserva il suo punto di origine durante la crescita.',
 botAttach: 'A zero gli steli formano una pianta centrata. Al massimo ogni radice segue un punto della forma o della nuvola di granelli.',
 botStemLength: 'Allunga o accorcia lo stelo principale. I punti di innesto seguono lo stelo. Il valore 1 conserva la lunghezza originale.',
 botStemWidth: 'Moltiplica il diametro del solo stelo principale. Il valore 1 conserva lo spessore originale.',
 botStemDirection: tiltHelp('lo stelo'),
 botStemAzimuth: azimuthHelp('lo stelo'),
 botStemVariation: variationHelp('degli steli'),
 botBranching: 'Regola quanti rami e rametti sono visibili. A zero scompaiono i rami laterali e i loro ordini aggiuntivi. Spessore dei rami regola il diametro.',
 botBranchDepth: 'Aggiunge da uno a tre ordini di rametti ai rami esistenti, con nuovi punti di attacco per foglie e fiori. A zero si conserva la ramificazione originale.',
 botBranchLength: 'Allunga o accorcia i rami a partire dal loro innesto. Il valore 1 conserva la lunghezza originale.',
 botBranchWidth: 'Moltiplica il diametro dei rami. Il valore 1 conserva lo spessore originale.',
 botSpread: 'Regola quanto i rami si aprono rispetto allo stelo. Una chioma stretta cresce in altezza, una più aperta si espande lateralmente.',
 botBranchDirection: tiltHelp('i rami'),
 botBranchAzimuth: azimuthHelp('i rami'),
 botBranchBend: 'Incurva le punte dei rami verso il basso con valori negativi e verso l’alto con valori positivi. Zero conserva la curvatura originale.',
 botBranchVariation: variationHelp('dei rami'),
 botLeaves: 'Regola il fogliame che si sviluppa lungo i rami. A zero rimangono steli e ramificazioni.',
 botLeafSize: 'Ingrandisce o riduce ogni foglia dal suo punto di attacco. Il valore 1 conserva la dimensione originale.',
 botLeafWidth: 'Allarga o restringe la lamina trasversalmente rispetto alla nervatura. Il valore 1 conserva la sua larghezza originale.',
 botLeafDirection: tiltHelp('le foglie'),
 botLeafAzimuth: azimuthHelp('le foglie'),
 botLeafBend: 'Piega la punta della foglia verso il basso con valori negativi e verso l’alto con valori positivi. Zero conserva la curvatura originale.',
 botLeafVariation: variationHelp('delle foglie'),
 botBloom: 'Aumenta il numero di fiori che si aprono su ciascun grappolo. A zero restano steli, rami e foglie.',
 botBloomDelay: 'Ritarda l’apertura delle corolle durante la crescita dei fiori.',
 botFlowerSize: 'Ingrandisce o riduce il diametro delle singole corolle. Il valore 1 conserva la dimensione originale.',
 botFlowerDepth: 'Allunga o comprime la corolla lungo il suo asse, dal calice alle punte dei petali. Il valore 1 conserva il profilo originale.',
 botFlowerDirection: tiltHelp('i fiori'),
 botFlowerAzimuth: azimuthHelp('i fiori'),
 botFlowerBend: 'Con valori negativi i petali si piegano verso l’esterno e in basso. Con valori positivi si raccolgono verso l’asse della corolla. Zero conserva la forma originale.',
 botFlowerVariation: variationHelp('dei fiori')
};

const jump = (tab, key, label) =>
 `<button type="button" class="quiet" data-jump-tab="${tab}" data-jump-param="${key}">${label}</button>`;

export const sceneSeedButton = location =>
 `<button type="button" class="quiet" data-edit-scene-seed="${location}">Seme della scena…</button>`;

export const BOTANICAL_GROUPS = {
 Sviluppo: BOTANICAL_GROWTH_KEYS,
 Stelo: ['botShoots','botStemLength','botStemWidth','botStemDirection','botStemAzimuth','stemBend','botStemVariation'],
 Rami: ['botBranching','botBranchDepth','botBranchLength','botBranchWidth','botSpread','botBranchDirection','botBranchAzimuth','botBranchBend','botBranchVariation'],
 Foglie: ['botLeaves','botLeafSize','botLeafWidth','botLeafDirection','botLeafAzimuth','botLeafBend','botLeafVariation'],
 Fiori: ['botBloom','botFlowerSize','botFlowerDepth','botFlowerDirection','botFlowerAzimuth','botFlowerBend','botFlowerVariation','botBloomDelay'],
 'Pianta e supporto': ['botAttach','structWeaveReach','stemRadius']
};
const supportKeys=['structWeaveReach','stemRadius','stemBend'];

export function botanicalPanel({details, slider}, active) {
 const ends = {
  botAttach: ['Pianta centrata','Superficie o granelli'],
  botFlowerBend: ['Petali rivolti in basso','Petali raccolti'],
  stemBend: ['Piega a sinistra','Piega a destra']
 };
 function captions(key){
  if(ends[key])return ends[key];
  if(key.endsWith('Azimuth'))return ['−180°','+180°'];
  if(key.endsWith('Direction')||key.endsWith('Bend'))return ['Verso il basso','Verso l’alto'];
  if(BOTANICAL_SCALE_KEYS.has(key))return ['0,05×','6×'];
 }
 const rows = keys => keys.map(key=>slider(key,captions(key))).join('');
 const groups=Object.entries(BOTANICAL_GROUPS).map(([name,keys])=>{
  const controls=rows(active?keys:keys.filter(key=>!supportKeys.includes(key)));
  const actions=name==='Pianta e supporto'?sceneSeedButton('germogli')+jump('motion','filWind','Oscillazione al vento'):'';
  return details(name,controls+actions);
 });
 return details('Crescita botanica',groups.join('')) + (active?'':details('Dimensioni degli steli',rows(supportKeys)));
}
