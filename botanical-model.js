// Age controls development throughout the hierarchy. Branch angles, leaves
// and terminal flowers stay editable at any age and on either source.
export const BOTANICAL_META = {
 botGrowth: ['Sviluppo dei germogli', 0, 1, .01],
 botShoots: ['Numero di germogli', 1, 12, 1],
 botAttach: ['Ancoraggio dei germogli', 0, 1, .01],
 botBranching: ['Ramificazione', 0, 1, .01],
 botSpread: ['Apertura dei rami', 0, 1, .01],
 botLeaves: ['Fogliame', 0, 1, .01],
 botBloom: ['Fioritura', 0, 1, .01],
 botBloomDelay: ['Ritardo della fioritura', 0, 1, .01],
 botFlowerSize: ['Dimensione dei fiori', .25, 2.5, .01]
};
export const BOTANICAL_TRACKS = {
 ...BOTANICAL_META,
 botShoots: [BOTANICAL_META.botShoots[0], 0, 11, 1],
 botFlowerSize: [BOTANICAL_META.botFlowerSize[0], 0, 2.25, .01]
};
export const BOTANICAL_DEFAULTS = {
 botGrowth: 0, botShoots: 1, botAttach: 1, botBranching: .65, botSpread: .55,
 botLeaves: .45, botBloom: .8, botBloomDelay: .56, botFlowerSize: 1
};
export const BOTANICAL_HELP = {
 botGrowth: 'Fa emergere gli steli, poi i rami, le foglie e i fiori. Anima questo valore per decidere quando la pianta germoglia e quanto impiega a maturare.',
 botShoots: 'Numero degli steli principali. Ogni stelo sviluppa i propri rami e conserva il suo punto di origine durante la crescita.',
 botAttach: 'A zero gli steli formano una pianta centrata. Al massimo ogni radice segue un punto della forma o della nuvola di granelli.',
 botBranching: 'Da uno stelo semplice a una chioma con rami laterali e rametti successivi.',
 botSpread: 'Regola quanto i rami si aprono rispetto allo stelo. Una chioma stretta cresce in altezza, una più aperta si espande lateralmente.',
 botLeaves: 'Regola il fogliame che si sviluppa lungo i rami. A zero rimangono steli e ramificazioni.',
 botBloom: 'Aumenta il numero di fiori che si aprono su ciascun grappolo. A zero restano steli, rami e foglie.',
 botBloomDelay: 'Sposta la comparsa dei fiori verso le fasi finali dello sviluppo. Anima Sviluppo dei germogli per osservare la differenza.',
 botFlowerSize: 'Regola il diametro delle singole corolle. Per una chioma vaporosa, scegli un diametro piccolo e aumenta Fioritura.'
};

const jump = (tab, key, label) =>
 `<button type="button" class="quiet" data-jump-tab="${tab}" data-jump-param="${key}">${label}</button>`;

export const sceneSeedButton = location =>
 `<button type="button" class="quiet" data-edit-scene-seed="${location}">Seme della scena…</button>`;

export function botanicalPanel({details, slider}) {
 const rows = keys => keys.map(key => slider(key)).join('');
 return details('Crescita botanica',
  slider('botGrowth', ['Seme', 'Pianta matura']) +
  details('Germogli e rami',
   slider('botShoots') + slider('botAttach', ['Pianta centrata', 'Superficie o granelli']) +
   rows(['botBranching', 'botSpread']) + sceneSeedButton('germogli')) +
  details('Foglie e fiori', rows(['botLeaves', 'botBloom', 'botBloomDelay', 'botFlowerSize'])) +
  jump('shape', 'structWeaveReach', 'Lunghezza, spessore e curvatura degli steli') +
  jump('motion', 'filWind', 'Oscillazione al vento')) +
  details('Dimensioni degli steli', rows(['structWeaveReach', 'stemRadius', 'stemBend']));
}
