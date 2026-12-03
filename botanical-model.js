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

// Each organ has its own age. The axes share the same attachment geometry.
export const BOTANICAL_META = {
 botGrowth: ['Crescita dello stelo', 0, 1, .01],
 botBranchGrowth: ['Crescita dei rami', 0, 1, .01],
 botLeafGrowth: ['Crescita delle foglie', 0, 1, .01],
 botFlowerGrowth: ['Crescita dei fiori', 0, 1, .01],
 botShoots: ['Numero di germogli', 1, 12, 1],
 botAttach: ['Ancoraggio dei germogli', 0, 1, .01],
 botBranching: ['Ramificazione', 0, 1, .01],
 botSpread: ['Apertura dei rami', 0, 1, .01],
 botLeaves: ['Quantità di foglie', 0, 1, .01],
 botBloom: ['Quantità di fiori', 0, 1, .01],
 botBloomDelay: ['Ritardo della fioritura', 0, 1, .01],
 botFlowerSize: ['Dimensione dei fiori', .25, 2.5, .01]
};
export const BOTANICAL_TRACKS = {
 ...BOTANICAL_META,
 botShoots: [BOTANICAL_META.botShoots[0], 0, 11, 1],
 botFlowerSize: [BOTANICAL_META.botFlowerSize[0], 0, 2.25, .01]
};
export const BOTANICAL_DEFAULTS = {
 botGrowth: 0, botBranchGrowth: 0, botLeafGrowth: 0, botFlowerGrowth: 0,
 botShoots: 1, botAttach: 1, botBranching: .65, botSpread: .55,
 botLeaves: .45, botBloom: .8, botBloomDelay: .56, botFlowerSize: 1
};
export const BOTANICAL_HELP = {
 botGrowth: 'Regola quanto è cresciuto il fusto principale. A zero il fusto scompare.',
 botBranchGrowth: 'Regola quanto si sono allungati i rami e i rametti che sostengono i fiori.',
 botLeafGrowth: 'Regola quanto si sono sviluppate le foglie. La quantità decide quante foglie sono visibili.',
 botFlowerGrowth: 'Regola lo sviluppo dei boccioli e l’apertura delle corolle. La quantità decide quanti fiori sono visibili.',
 botShoots: 'Numero degli steli principali. Ogni stelo sviluppa i propri rami e conserva il suo punto di origine durante la crescita.',
 botAttach: 'A zero gli steli formano una pianta centrata. Al massimo ogni radice segue un punto della forma o della nuvola di granelli.',
 botBranching: 'Da uno stelo semplice a una chioma con rami laterali e rametti successivi.',
 botSpread: 'Regola quanto i rami si aprono rispetto allo stelo. Una chioma stretta cresce in altezza, una più aperta si espande lateralmente.',
 botLeaves: 'Regola il fogliame che si sviluppa lungo i rami. A zero rimangono steli e ramificazioni.',
 botBloom: 'Aumenta il numero di fiori che si aprono su ciascun grappolo. A zero restano steli, rami e foglie.',
 botBloomDelay: 'Ritarda l’apertura delle corolle durante la crescita dei fiori.',
 botFlowerSize: 'Regola il diametro delle singole corolle.'
};

const jump = (tab, key, label) =>
 `<button type="button" class="quiet" data-jump-tab="${tab}" data-jump-param="${key}">${label}</button>`;

export const sceneSeedButton = location =>
 `<button type="button" class="quiet" data-edit-scene-seed="${location}">Seme della scena…</button>`;

export function botanicalPanel({details, slider}) {
 const rows = keys => keys.map(key => slider(key)).join('');
 return details('Crescita botanica',
  details('Sviluppo', rows(BOTANICAL_GROWTH_KEYS)) +
  details('Distribuzione e rami',
   slider('botShoots') + slider('botAttach', ['Pianta centrata', 'Superficie o granelli']) +
   rows(['botBranching', 'botSpread']) + sceneSeedButton('germogli')) +
  details('Foglie e fiori', rows(['botLeaves', 'botBloom', 'botBloomDelay', 'botFlowerSize'])) +
  jump('shape', 'structWeaveReach', 'Lunghezza, spessore e curvatura degli steli') +
  jump('motion', 'filWind', 'Oscillazione al vento')) +
  details('Dimensioni degli steli', rows(['structWeaveReach', 'stemRadius', 'stemBend']));
}
