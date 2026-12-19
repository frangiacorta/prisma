import {MOODS} from './model.js?v=718f362643c8';
import {MAX_COLORS} from './studio-model.js?v=718f362643c8';

const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const signature = colors => colors.join('/').toLowerCase();
const matchingPreset = colors => MOODS.find(preset => signature(preset.colors) === signature(colors));
const collections = [['studio', 'Studio'], ['reference', 'Moodboard']];
let selected = 0;

export function normalizeHex(value) {
 const raw = value.trim().replace(/^#/, '');
 if (/^[\da-f]{3}$/i.test(raw)) return '#' + raw.toLowerCase().split('').map(char => char + char).join('');
 return /^[\da-f]{6}$/i.test(raw) ? '#' + raw.toLowerCase() : null;
}

function bands(colors) {
 return '<span class="palette-bands" aria-hidden="true">' +
  colors.map(color => `<i style="background:${color}"></i>`).join('') + '</span>';
}

function card(preset, index) {
 return `<button type="button" class="palette-card" data-mood="${index}" aria-label="Applica palette ${preset.name}" data-search-aliases="${preset.referenceFamily || 'Studio'}">${bands(preset.colors)}<span class="palette-card-name">${preset.name}</span></button>`;
}

export function paletteCollectionMarkup() {
 return collections.map(([key, label]) => {
  const cards = MOODS.map((preset, i) => ({preset, i})).filter(({preset}) => Boolean(preset.referenceFamily) === (key === 'reference'))
   .sort((a, b) => a.preset.name.localeCompare(b.preset.name, 'it'));
  return `<section class="palette-shelf" data-palette-collection="${key}"><h3>${label}</h3><div class="palette-cards">${cards.map(({preset, i}) => card(preset, i)).join('')}</div></section>`;
 }).join('');
}

function stops(colors) {
 const i = Math.min(selected, colors.length - 1), color = colors[i], count = colors.length;
 return `<div class="palette-title"><strong data-palette-name>${matchingPreset(colors)?.name || 'Palette corrente'}</strong><span>${count} ${count === 1 ? 'colore' : 'colori'}</span></div>
  <div class="palette-stops" role="group" aria-label="Colori della palette">${colors.map((hex, k) =>
   `<button type="button" draggable="true" data-palette-stop="${k}" style="--swatch:${hex}" aria-label="Seleziona colore ${k + 1}, ${hex}" aria-pressed="${k === i}" title="Colore ${k + 1} · ${hex}"></button>`).join('')}</div>
  <div class="palette-inspector">
   <label class="palette-value" title="Apri selettore colore"><input type="color" data-palette="${i}" value="${color}" aria-label="Modifica colore ${i + 1}"></label>
   <label class="palette-code"><span>HEX</span><input class="hex-input" data-palette-hex="${i}" value="${color.toUpperCase()}" maxlength="7" spellcheck="false" aria-label="Codice esadecimale colore ${i + 1}"></label>
   <div class="palette-actions" role="group" aria-label="Ordine dei colori">
    <button type="button" data-color-move="${i}" data-direction="-1" ${i === 0 ? 'disabled' : ''} title="Sposta a sinistra" aria-label="Sposta a sinistra">←</button>
    <button type="button" data-color-move="${i}" data-direction="1" ${i === count - 1 ? 'disabled' : ''} title="Sposta a destra" aria-label="Sposta a destra">→</button>
    <button type="button" data-color-remove="${i}" ${count === 1 ? 'disabled' : ''} title="Rimuovi colore" aria-label="Rimuovi colore">−</button>
    <button type="button" id="add-color" ${count >= MAX_COLORS ? 'disabled' : ''} title="Aggiungi colore" aria-label="Aggiungi colore">+</button>
   </div>
  </div>
  <div class="palette-order" ${count<2?'hidden':''}>
   <button type="button" data-color-reverse ${count<2?'disabled':''}>Inverti ordine</button>
   <button type="button" data-color-blend ${count<2||count>=MAX_COLORS?'disabled':''} title="Inserisci un colore a metà fra il campione selezionato e il suo vicino">Inserisci tono intermedio</button>
  </div>`;
}

export function paletteWorkbench(colors) {
 return `<div class="palette-workbench"><div data-palette-editor>${stops(colors)}</div>
  <div class="palette-preset-bar"><strong>Scelte rapide</strong><button type="button" data-palette-browse aria-haspopup="dialog">Sfoglia tutte <span>${MOODS.length}</span></button></div>
  <div class="palette-quick">${['Oceano', 'Tramonto', 'Perla'].map(name => {
   const i = MOODS.findIndex(preset => preset.name === name);
   return `<button type="button" data-palette-quick="${i}" aria-label="Applica palette ${name}">${bands(MOODS[i].colors)}<span>${name}</span></button>`;
  }).join('')}</div></div>`;
}

function hueTerm(hex) {
 const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
 const max = Math.max(r, g, b), delta = max - Math.min(r, g, b);
 if (delta < .08) return max > .88 ? 'bianco' : max < .15 ? 'nero' : 'grigio';
 const angle = ((max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4) * 60 + 360) % 360;
 if (angle < 15 || angle >= 345) return 'rosso';
 if (angle < 45) return 'arancio arancione rame';
 if (angle < 70) return 'giallo oro';
 if (angle < 165) return 'verde';
 if (angle < 200) return 'ciano turchese';
 if (angle < 255) return 'blu azzurro';
 if (angle < 300) return 'viola lilla';
 return 'rosa magenta';
}

export const paletteCount = MOODS.length;

let disposePreview;
export function mountPaletteBrowser(panel, current, apply) {
 disposePreview?.();
 panel.innerHTML = `<div class="palette-browse-tools"><input type="search" placeholder="Cerca per nome o colore" aria-label="Cerca palette"><select aria-label="Raccolta di palette"><option value="">Tutte le raccolte</option><option value="studio">Studio</option><option value="reference">Moodboard</option></select></div>
  <div class="palette-audition"><span>Passa sui colori per provarli. Clic per applicare.</span></div>
  <div class="palette-browser-results">${paletteCollectionMarkup()}<p class="palette-empty" hidden>Nessuna palette trovata.</p></div>
  <footer><span role="status"></span><button type="button" id="random-palette">Palette casuale</button></footer>`;
 const search = panel.querySelector('input'), source = panel.querySelector('select');
 const dialog=panel.closest('dialog'), hint=panel.querySelector('.palette-audition span');
 const desktop=matchMedia('(min-width:901px) and (hover:hover)');
 const initial=hint.textContent;
 const audition=detail=>window.dispatchEvent(new CustomEvent('prisma-audition',{detail}));
 let timer,active;
 function reset(){
  clearTimeout(timer);
  if(active){active.removeAttribute('data-previewing');active=null;hint.textContent=initial;audition(null);}
 }
 function preview(button){
  if(!desktop.matches||!button||button===active)return;
  clearTimeout(timer);
  timer=setTimeout(()=>{
   if(!dialog?.open||panel.hidden||button.hidden)return;
   active?.removeAttribute('data-previewing');
   active=button;active.setAttribute('data-previewing','');
   const preset=MOODS[Number(button.dataset.mood)];
   hint.textContent='Anteprima · '+preset.name;
   audition(scene=>{scene.palette=[...preset.colors];});
  },150);
 }
 const results=panel.querySelector('.palette-browser-results');
 results.onpointerover=event=>preview(event.target.closest('[data-mood]'));
 results.onpointerout=event=>{
  const from=event.target.closest('[data-mood]');
  if(from&&!from.contains(event.relatedTarget))reset();
 };
 results.onfocusin=event=>{if(event.target.matches(':focus-visible'))preview(event.target.closest('[data-mood]'));};
 results.onfocusout=reset;
 const lifecycle=new MutationObserver(()=>{if(!dialog.open||panel.hidden)dispose();});
 function dispose(){
  reset();lifecycle.disconnect();desktop.removeEventListener('change',reset);
  if(disposePreview===dispose)disposePreview=null;
 }
 disposePreview=dispose;
 desktop.addEventListener('change',reset);
 if(dialog)lifecycle.observe(dialog,{attributes:true,attributeFilter:['open']});
 lifecycle.observe(panel,{attributes:true,attributeFilter:['hidden']});
 const cards = [...panel.querySelectorAll('[data-mood]')].map(button => {
  const preset = MOODS[Number(button.dataset.mood)];
  button.setAttribute('aria-pressed', String(signature(preset.colors) === signature(current)));
  return {button, source: preset.referenceFamily ? 'reference' : 'studio',
   keywords: normalize([preset.name, preset.referenceFamily || 'Studio', ...preset.colors, ...preset.colors.map(hueTerm)].join(' '))};
 });
 function filter() {
  reset();
  const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
  let visible = 0;
  for (const card of cards) {
   card.button.hidden = Boolean(source.value && source.value !== card.source) || !terms.every(term => card.keywords.includes(term));
   if (!card.button.hidden) visible++;
  }
  for (const group of panel.querySelectorAll('.palette-shelf')) group.hidden = !group.querySelector('button:not([hidden])');
  panel.querySelector('.palette-empty').hidden = visible !== 0;
  panel.querySelector('[role=status]').textContent = visible + ' palette';
  panel.querySelector('#random-palette').disabled = visible === 0;
 }
 search.addEventListener('input', filter);
 search.addEventListener('keydown', event => {
  if(event.key==='Escape'){
   event.preventDefault();event.stopPropagation();panel.closest('dialog')?.close();
  }
 });
 source.addEventListener('change', filter);
 panel.onclick = event => {
  let choice = event.target.closest('[data-mood]');
  if(event.target.closest('#random-palette')){
   const visible = cards.map(card=>card.button).filter(button=>!button.hidden);
   const others = visible.filter(button=>button.getAttribute('aria-pressed')!=='true');
   const pool = others.length ? others : visible;
   choice=pool[Math.floor(Math.random()*pool.length)];
  }
  if(choice){dispose();apply(Number(choice.dataset.mood));}
 };
 filter();
}

export function mountPaletteWorkbench(root, {read, commit, begin, live, notify, browse}) {
 const focusStop = () => root.querySelector(`[data-palette-stop="${selected}"]`)?.focus({preventScroll:true});
 function refresh() {
  const editor = root.querySelector('[data-palette-editor]');
  if (editor) editor.innerHTML = stops(read());
 }
 function change(colors, index, label) {
  selected = Math.max(0, Math.min(index, colors.length - 1));
  if (signature(colors) === signature(read())) { refresh(); return; }
  commit(colors, label);
 }
 function applyPreset(index) {
  const preset = MOODS[index];
  if (preset) { change([...preset.colors], 0, 'Palette ' + preset.name); notify('Palette ' + preset.name); }
 }
 function move(from, to) {
  const colors = [...read()];
  if (from === to || to < 0 || from < 0 || from >= colors.length || to >= colors.length) return;
  colors.splice(to, 0, colors.splice(from, 1)[0]);
  change(colors, to, 'Ordine dei colori');focusStop();
 }
 function remove(index) {
  const colors = [...read()];
  if (colors.length < 2) return;
  colors.splice(index, 1);change(colors, index, 'Rimuovi colore');focusStop();
 }
 function duplicate(index) {
  const colors = [...read()];
  if (colors.length >= MAX_COLORS) return;
  colors.splice(index + 1, 0, colors[index]);change(colors, index + 1, 'Duplica colore');focusStop();
 }
 function popup(event, index) {
  event.preventDefault();event.stopPropagation();
  const menu = document.createElement('div'), ctl = new AbortController();
  menu.className = 'palette-context';menu.setAttribute('popover','auto');menu.setAttribute('role','group');menu.setAttribute('aria-label','Azioni colore');
  const options = [['Modifica colore', () => root.querySelector('[data-palette]')?.click()],
   ['Duplica colore', () => duplicate(index), read().length >= MAX_COLORS],
   ['Rimuovi colore', () => remove(index), read().length === 1]];
  selected = index;refresh();
  for (const [label, action, disabled] of options) {
   const button = document.createElement('button');button.type='button';button.textContent=label;button.disabled=!!disabled;
   button.onclick=()=>{menu.hidePopover();action();};menu.append(button);
  }
  document.body.append(menu);menu.showPopover();
  const anchor = root.querySelector(`[data-palette-stop="${index}"]`).getBoundingClientRect();
  menu.style.left = Math.max(6, Math.min(event.clientX || anchor.left, innerWidth - menu.offsetWidth - 6)) + 'px';
  menu.style.top = Math.max(6, Math.min(event.clientY || anchor.bottom, innerHeight - menu.offsetHeight - 6)) + 'px';
  menu.querySelector('button').focus({preventScroll:true});
  menu.addEventListener('toggle', e => { if (e.newState === 'closed') { ctl.abort();menu.remove(); } });
  menu.addEventListener('keydown', e => { if(e.key==='Escape'){ e.stopPropagation();menu.hidePopover();focusStop();} });
  root.addEventListener('click', () => menu.hidePopover(), {signal:ctl.signal,once:true});
 }
 root.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const d = button.dataset;
  if (d.paletteBrowse !== undefined) browse();
  else if (d.mood !== undefined || d.paletteQuick !== undefined) applyPreset(Number(d.mood ?? d.paletteQuick));
  else if (d.paletteStop !== undefined) { selected = Number(d.paletteStop);refresh();focusStop(); }
  else if (d.colorMove !== undefined) move(Number(d.colorMove), Number(d.colorMove) + Number(d.direction));
  else if (d.colorRemove !== undefined) remove(Number(d.colorRemove));
  else if (d.colorReverse !== undefined) {
   const colors=[...read()].reverse();
   change(colors,colors.length-1-Math.min(selected,colors.length-1),'Inverti ordine dei colori');focusStop();
  }
  else if (d.colorBlend !== undefined) {
   const colors=[...read()];
   if(colors.length<2||colors.length>=MAX_COLORS)return;
   const i=Math.min(selected,colors.length-2);
   const channel=(color,k)=>parseInt(color.slice(k,k+2),16);
   const hex='#'+[1,3,5].map(k=>Math.round((channel(colors[i],k)+channel(colors[i+1],k))/2).toString(16).padStart(2,'0')).join('');
   colors.splice(i+1,0,hex);
   change(colors,i+1,'Inserisci tono intermedio');focusStop();
  }
  else if (button.id === 'add-color') {
   const colors = read(), index = Math.min(selected, colors.length - 1);
   if (colors.length >= MAX_COLORS) return;
   // Match the edited colour initially so inserting a stop does not introduce an unrelated hue.
   duplicate(index);root.querySelector('[data-palette]')?.click();
  }
 });
 root.addEventListener('keydown',event=>{
  if(event.target.matches('[data-palette-hex]')&&event.key==='Enter'){event.preventDefault();event.target.blur();return;}
  const stop=event.target.closest('[data-palette-stop]');
  if(!stop||!['ArrowLeft','ArrowRight'].includes(event.key))return;
  event.preventDefault();event.stopPropagation();
  const from=Number(stop.dataset.paletteStop),to=from+(event.key==='ArrowLeft'?-1:1);
  if(event.shiftKey)move(from,to);
  else if(to>=0&&to<read().length){selected=to;refresh();focusStop();}
 });
 root.addEventListener('contextmenu', event => {
  const stop = event.target.closest('[data-palette-stop]');
  if (stop && HTMLElement.prototype.showPopover) popup(event, Number(stop.dataset.paletteStop));
 });
 let moving;
 root.addEventListener('dragstart', event => {
  const stop = event.target.closest('[data-palette-stop]');if(!stop)return;
  moving=Number(stop.dataset.paletteStop);event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',String(moving));
 });
 root.addEventListener('dragover', event => { if(moving !== undefined && event.target.closest('[data-palette-stop]'))event.preventDefault(); });
 root.addEventListener('drop', event => {
  const stop=event.target.closest('[data-palette-stop]');
  if(moving !== undefined && stop){event.preventDefault();move(moving,Number(stop.dataset.paletteStop));}moving=undefined;
 });
 root.addEventListener('dragend', () => {moving=undefined;});
 let editStart;
 root.addEventListener('input', event => {
  const input = event.target;
  if (input.dataset.palette === undefined) return;
  const i = Number(input.dataset.palette), color = input.value, colors = [...read()];
  if(colors[i] === color) return;
  if(editStart !== input){begin('Modifica colore ' + (i + 1));editStart=input;}
  colors[i]=color;live(colors);
  const stop=root.querySelector(`[data-palette-stop="${i}"]`);
  if(stop){stop.style.setProperty('--swatch',color);stop.title='Colore '+(i+1)+' · '+color;stop.setAttribute('aria-label','Seleziona colore '+(i+1)+', '+color);}
  root.querySelector('[data-palette-hex]').value=color.toUpperCase();
  root.querySelector('[data-palette-name]').textContent=matchingPreset(colors)?.name||'Palette corrente';
 });
 root.addEventListener('change', event => {
  const input = event.target;
  if(input.dataset.palette !== undefined)editStart=undefined;
  if(input.dataset.paletteHex === undefined)return;
  const colors=[...read()], i=Number(input.dataset.paletteHex), color=normalizeHex(input.value);
  if(!color){input.value=colors[i].toUpperCase();notify('Inserisci un colore HEX di 3 o 6 cifre.');return;}
  colors[i]=color;change(colors,i,'Modifica colore '+(i+1));
 });
 return {applyPreset};
}
