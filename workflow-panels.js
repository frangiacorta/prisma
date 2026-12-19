import {paletteCollectionMarkup} from './palette-workbench.js?v=6b251bbf4cf8';
import {organizeSections as arrangeSections} from './inspector-navigation.js?v=6b251bbf4cf8';
import {CATEGORIES,controlLocation} from './parameter-directory.js?v=6b251bbf4cf8';
import {PARAMETER_FAMILIES} from './control-vocabulary.js?v=6b251bbf4cf8';
import {BOTANICAL_MOTION_GROUPS,hasBotanicalGrowth} from './botanical-model.js?v=6b251bbf4cf8';
import {VEIL_GROUPS} from './veil-model.js?v=6b251bbf4cf8';
import {clockStatus} from './animation-clock.js?v=6b251bbf4cf8';
import {hasMotionPoints} from './motion-keyframes.js?v=6b251bbf4cf8';
import {ultraParameters} from './ultra.js?v=6b251bbf4cf8';
import {nameControls,CONTROL_NAMES,recipeKey,essentialKeys,EXPERT_KEYS,ESSENTIAL_FLAGS,ESSENTIAL_FIELDS,ESSENTIAL_BUTTONS} from './control-vocabulary.js?v=6b251bbf4cf8';
export const WORK_TABS=[['shape','Forma'],['material','Materiale'],['color','Colori'],['light','Luci'],['background','Scena'],['photo','Filtri'],['motion','Movimento'],['library','Preset']];
const html=s=>{const d=document.createElement('div');d.innerHTML=s;return d;};
const section=(title,id)=>{const d=document.createElement('details');d.className='control-details';if(id)d.id=id;const h=document.createElement('summary');h.textContent=title;d.append(h);return d;};
const exampleSelector='#load-bloom-example,[data-sculpt],[data-material],#material-picker,[data-legacy-material],[data-film-look],[data-film-light],[data-texture-style],[data-motion-preset],[data-mood],#light-rig,[data-light-source],[data-backdrop],[data-audio-preset],[data-growth-study],[data-particle-material],[data-particle-film],[data-fiber-style],[data-link-style],[data-living-style],[data-veil-look]';
const transforms=['scale','positionX','positionY','rotateX','rotateY','rotateZ'];
const rowFor=e=>e.closest('.control-with-help')||e.closest('.param,.field,.check,.color-field')||e;
function organizeSections(root,tab,state){
 arrangeSections(root,tab,state);
 const byKey=new Map([...root.querySelectorAll('input[data-param]')].map(el=>[el.dataset.param,rowFor(el)]));
 for(const {title,keys} of PARAMETER_FAMILIES){
  const rows=keys.map(k=>byKey.get(k)).filter(Boolean);
  if(rows.length<2)continue;
  const parent=rows[0].parentElement;
  // Some sources use different sections. Don't move controls across
  // those boundaries or break conditional wrappers and switches.
  if(!parent.matches('details')||!rows.every(row=>row.parentElement===parent))continue;
  const block=section(title);
  block.dataset.parameterGroup=keys[0];
  rows[0].before(block);block.append(...rows);
 }
}
export function stripEmpty(root){for(const d of [...root.querySelectorAll('details')].reverse())if(!d.querySelector('input,select,button:not(.parameter-info):not([data-help-text]),details,output')&&!d.querySelector('canvas,video'))d.remove();}
const labelFor=(key,fallback)=>CONTROL_NAMES[key]||fallback||key;
const botanicalTrackGroup=new Map(Object.entries(BOTANICAL_MOTION_GROUPS).flatMap(([name,keys])=>keys.map(key=>[key,name])));
function listMotionTracks(list,tracks,state){
 const add=document.createElement('select');
 add.id='add-animation';add.setAttribute('aria-label','Aggiungi animazione');
 add.add(new Option('Aggiungi animazione…',''));
 const activeGroups=new Map(),optionGroups=new Map(),plant=hasBotanicalGrowth(state);
 const common=document.createDocumentFragment(),botany=document.createDocumentFragment(),spatial=document.createDocumentFragment();
 const ordered=[...tracks].sort(([a],[b])=>(controlLocation(a.split('.')[1])?.order??1e6)-(controlLocation(b.split('.')[1])?.order??1e6));
 for(const [path,track] of ordered){
  const [scope,key,field]=path.split('.');
  const botGroup=scope==='motions'&&(plant||key.startsWith('bot'))&&botanicalTrackGroup.get(key);
  const spatialTrack=scope==='motions'&&key.startsWith('field');
  const group=scope==='motions'&&key.startsWith('bio')?'Crescita e simulazioni':spatialTrack?'Campo spaziale':botGroup&&'Botanica · '+botGroup;
  const name=labelFor(key,track.querySelector('summary').textContent);
  const option=new Option(name,path);
  const location=scope==='motions'&&controlLocation(key);
  const category=group||(location?CATEGORIES[location.group]+' · '+location.section:scope==='lights'?'Luci':null);
  if(category){
   if(!optionGroups.has(category)){
    const options=document.createElement('optgroup');options.label=category;
    optionGroups.set(category,options);(spatialTrack?spatial:botany).append(options);
   }
   optionGroups.get(category).append(option);
  }else common.append(option);
  const value=scope==='motions'?state.motions?.[key]:state.lights.find(l=>String(l.id)===key)?.[field];
  if(!value?.enabled)continue;
  const button=document.createElement('button');
  button.className='animation-link';button.dataset.animatePath=path;
  button.textContent=name+' · '+(hasMotionPoints(value)?`${value.points.length} punti`:`${value.cycles}×`);
  if(group){
   if(!activeGroups.has(group)){
    const subgroup=section(group);subgroup.dataset.defaultOpen='true';
    activeGroups.set(group,subgroup);list.append(subgroup);
   }
   activeGroups.get(group).append(button);
  }else list.append(button);
 }
 if(plant)add.append(botany,spatial,common);else add.append(common,spatial,botany);
 // Fluoddity keys need the saved simulation, switched on or off, and a value to start from.
 if(state.ultra){
  const options=document.createElement('optgroup');options.label='Simulazione organica';add.append(options);
  for(const entry of ultraParameters({...state.ultra,enabled:true},state)){
   const key=entry.ultra.at(-1),path='ultra.motions.'+key,value=state.ultra.motions?.[key];
   if(!Number.isFinite(entry.ultra.reduce((obj,k)=>obj?.[k],state.ultra)))continue;
   options.append(new Option(entry.label,path));
   if(!hasMotionPoints(value))continue;
   const button=document.createElement('button');
   button.className='animation-link';button.dataset.animatePath=path;button.dataset.animationLabel=entry.name;
   button.textContent=entry.name+' · '+value.points.length+' punti';list.append(button);
  }
 }
 const search=document.createElement('input');
 search.type='search';search.placeholder='Cerca un parametro da animare';search.className='track-filter';
 search.setAttribute('aria-label',search.placeholder);
 search.setAttribute('aria-controls',add.id);
 list.prepend(search,add);
}
function moveRows(source,target,keys){for(const k of keys){const el=source.querySelector(`[data-param="${k}"]`);if(el&&!target.querySelector(`[data-param="${k}"]`))target.append(rowFor(el));}}
function motionOrigin(key){
 if(/^environment/.test(key))return 'light';
 if(/^(film|growth)/.test(key))return 'material';
 return 'motion';
}
function trackMap(raw){
 const map=new Map(),root=html(raw('motion'));
 for(const el of root.querySelectorAll('[data-path-check$=".enabled"]')){
  const path=el.dataset.pathCheck.replace(/\.enabled$/,'');
  if(!map.has(path))map.set(path,el.closest('details'));
 }
 return map;
}
export function animationMarkup(path,raw){return trackMap(raw).get(path)?.outerHTML||'';}
export function motionGroups(raw){
 const root=html(raw('motion'));
 for(const el of root.querySelectorAll('[data-dynamics-panel],[data-grain-motion-panel],[data-motion-preset],#roots-flow-loop,#roots-orbit-loop,#vary-motion'))el.remove();
 for(const el of root.querySelectorAll('[data-path-check$=".enabled"]'))el.closest('details').remove();
 for(const el of root.querySelectorAll('[data-param]')){
  const key=el.dataset.param;
  if(motionOrigin(key)!=='motion'||['duration','speed','motion','pCycles'].includes(key)||VEIL_GROUPS.motion.includes(key))rowFor(el).remove();
 }
 for(const el of root.querySelectorAll('[data-check],[data-particle-select]'))rowFor(el).remove();
 stripEmpty(root);
 return [...root.children].filter(d=>d.matches('details')&&d.querySelector('[data-param],select[data-finish-select]'));
}
function addAnimationLinks(root,tracks,state){
 for(const el of root.querySelectorAll('[data-param]')){
  const key=el.dataset.param,path='motions.'+key;if(!tracks.has(path))continue;
  const line=rowFor(el).querySelector('.param-line'),label=line?.querySelector('label');
  if(!label)continue;
  const track=state.motions?.[key],button=document.createElement('button');
  button.type='button';button.className='animate-toggle';button.dataset.animatePath=path;
  button.dataset.animateOpen=key;button.dataset.animationLabel=label.textContent;
  button.textContent=track?.enabled&&!hasMotionPoints(track)?'∿ '+track.cycles+'×':'∿';
  button.setAttribute('aria-label','Anima '+label.textContent);
  button.setAttribute('aria-pressed',String(!!track?.enabled));line.append(button);
 }
}
export function selectionRows(root,state){
 nameControls(root);
 addAnimationLinks(root,{has:path=>Object.hasOwn(state.motions||{},path.slice(8))},state);
}
function baseMarkup(id,raw,state){
 const root=html(raw(id));
 if(id==='shape'){
  for(const key of transforms)root.querySelector(`[data-param="${key}"]`)?.closest('.param')?.remove();
  for(const e of root.querySelectorAll('#force-controls,#guide-controls'))e.remove();
 }
 if(id==='material')root.querySelector('#add-inside-light')?.remove();
 if(id==='background'){
  const frame=section('Inquadratura','scene-frame');moveRows(root,frame,['pVolumeDolly',...transforms]);moveRows(html(raw('shape')),frame,transforms);frame.insertAdjacentHTML('beforeend','<button type="button" class="quiet" data-jump-tab="shape" data-jump-param="volume">Proporzioni X, Y, Z in Forma →</button>');root.prepend(frame);root.innerHTML+=raw('tone');
 }
 if(['material','light'].includes(id)){
  const extra=section(id==='light'?'Rotazione dei riflessi':'Scorrimento del materiale');
  for(const e of html(raw('motion')).querySelectorAll('[data-param],[data-check]')){const key=e.dataset.param||e.dataset.check;if(motionOrigin(key)===id&&!root.querySelector(`[data-param="${key}"],[data-check="${key}"]`))extra.append(rowFor(e));}if(extra.querySelector('input'))root.append(extra);
 }
 const seen=new Set();for(const e of [...root.querySelectorAll('[data-param]')]){const key=e.dataset.param;if(seen.has(key))rowFor(e).remove();else seen.add(key);}
 stripEmpty(root);return root;
}
export function composePanel(id,getRaw,state){
 // Raw motion includes the definitions of every track. Generate it once for
 // this panel, even when building the library from several categories.
 const cache=new Map(),raw=key=>{
  if(!cache.has(key))cache.set(key,getRaw(key));
  return cache.get(key);
 };
 if(['body','audio','fields'].includes(id)){
  let markup=raw(id);
  if(id==='body')markup=markup.replace(/Usa (mano|braccio) ([ab])/g,(_,part,side)=>'Usa '+part+' '+side.toUpperCase());
  if(id==='audio')markup=markup.replace(/>Ritmo</g,'>Battito<');
  const root=html(markup);organizeSections(root,id);return root.innerHTML;
 }
 if(id==='library'){
  const root=html('<button type="button" id="library-saved" class="outline full">I miei preset</button><details class="control-details" open data-default-open="true" data-library-category="reference"><summary>Creazioni Prisma <span class="reference-total"></span></summary><div id="library-reference-grid"></div></details><details class="control-details" data-library-category="complete"><summary>Scene di base</summary><div id="complete-presets-slot"></div></details>');
  const seen=new Set();for(const [tab,label]of WORK_TABS.filter(([t])=>t!=='library')){const source=baseMarkup(tab,raw,state),group=section(label),subgroups=new Map();group.dataset.libraryCategory=tab;
   if(tab==='color'){group.querySelector('summary').textContent='Preset di colore';group.insertAdjacentHTML('beforeend',paletteCollectionMarkup());root.append(group);continue;}
   for(const e of [...source.querySelectorAll(exampleSelector)]){const key=recipeKey(e)||e.id;if(seen.has(key))continue;seen.add(key);if(e.id==='material-picker'){for(const o of e.options)if(o.value!==''){const b=document.createElement('button');b.type='button';b.className='outline library-card';b.dataset.material=o.value;b.textContent=o.textContent;group.append(b);}continue;}const title=e.closest('details')?.querySelector(':scope > summary')?.textContent||label;let target=subgroups.get(title);if(!target){target=section(title);target.dataset.librarySubgroup=title;subgroups.set(title,target);group.append(target);}target.append(e.matches('select')?rowFor(e):e);}
   const cards=[...group.querySelectorAll(':scope > [data-material],:scope > [data-mood]')];if(cards.length){const grid=document.createElement('div');grid.className='library-card-grid';cards[0].before(grid);for(const c of cards)c.classList.add('library-card');grid.append(...cards);}if(group.querySelector('button,select'))root.append(group);
  }return root.innerHTML;
 }
 const tracks=trackMap(raw);
 if(id==='motion'){
  const original=html(raw('motion')),root=document.createElement('div'),time=section('Tempo del loop','motion-time'),list=section('Animazioni','animation-list'),recipes=section('Movimenti pronti','motion-recipes');time.dataset.defaultOpen='true';list.dataset.defaultOpen='true';const grainMotion=original.querySelector('[data-grain-motion-panel]');if(grainMotion)root.append(grainMotion);
  for(const e of original.querySelectorAll('[data-param],[data-check],[data-particle-select]'))if(['duration','speed','motion','pCycles','pDirection','perfectLoop'].includes(e.dataset.param||e.dataset.check||e.dataset.particleSelect))time.append(rowFor(e));
  listMotionTracks(list,tracks,state);
  const routes=section('Collegamenti','parameter-routes');
  routes.insertAdjacentHTML('beforeend','<div data-route-list></div><button type="button" class="outline" data-route-add>Aggiungi collegamento</button><p class="help">Al minimo della sorgente, questo collegamento aggiunge zero. Al massimo, una quantità di +25% aggiunge un quarto dell’intervallo della destinazione. Usa una quantità negativa per ridurne il valore.</p>');
  routes.dataset.defaultOpen=String(Boolean(state.parameterRoutes?.length));
  root.append(routes);
  const motionSections=motionGroups(raw);
  for(const e of original.querySelectorAll('[data-motion-preset],#roots-flow-loop,#roots-orbit-loop,#vary-motion'))recipes.append(e);
  const preserve=document.createElement('label');preserve.className='check';preserve.innerHTML='<input type="checkbox" data-check="keepMotionSpeed" '+(state.keepMotionSpeed!==false?'checked':'')+'> Mantieni la velocità dei moti procedurali';time.append(preserve);const status=document.createElement('p');status.className='help';status.id='motion-clock-status';status.setAttribute('role','status');status.textContent=clockStatus(state);time.append(status);const duration=document.createElement('p');duration.className='help';duration.setAttribute('role','status');duration.innerHTML='Durata video: <strong id="effective-duration">'+(state.duration/state.speed).toFixed(1)+' s</strong>';time.append(duration);const loopLabel=time.querySelector('[data-check=perfectLoop]')?.closest('label');if(loopLabel)for(const text of loopLabel.childNodes)if(text.nodeType===3)text.textContent=' Cicli interi per colori, luci e forma';if(loopLabel)loopLabel.title='Il render usa il numero intero più vicino. I valori che hai inserito restano salvati.';root.append(time);const dynamics=original.querySelector('[data-dynamics-panel]');root.append(list);const veilMotion=section('Movimento dei veli','motion-veils');moveRows(original,veilMotion,VEIL_GROUPS.motion);if(veilMotion.querySelector('input'))root.append(veilMotion);if(dynamics)root.append(dynamics);root.append(...motionSections,recipes);nameControls(root);addAnimationLinks(root,tracks,state);organizeSections(root,id);return root.innerHTML;
 }
 const root=baseMarkup(id,raw,state);for(const e of [...root.querySelectorAll(exampleSelector)])(e.matches('select')?rowFor(e):e).remove();
 // The editor is created on demand; no animation form is hidden in the panel DOM.
 for(const e of [...root.querySelectorAll('[data-path-check$=".enabled"]')]){const path=e.dataset.pathCheck.replace(/\.enabled$/,'');if(!/\.(orbit|pulse)$/.test(path))continue;const d=e.closest('details'),b=document.createElement('button');b.type='button';b.className='animation-link';b.dataset.animatePath=path;b.textContent=d.querySelector('summary').textContent;d.replaceWith(b);}
 nameControls(root);if(id==='shape'){const first=root.querySelector(':scope > details');if(first)first.dataset.defaultOpen='true';}
 addAnimationLinks(root,tracks,state);
 stripEmpty(root);organizeSections(root,id,state);return root.innerHTML;
}
export function refinePanel(root,level='simple',{state={},baseline={},tab='shape'}={}){
 root.dataset.level=level;root.omittedControls=[];const essential=essentialKeys(tab);
 if(tab==='shape'&&hasBotanicalGrowth(state)){essential.add('botAttach');essential.add('roundness');essential.add('edge');}
 if(['body','audio','fields','library'].includes(tab))return;
 for(const e of [...root.querySelectorAll('input[data-param],input[data-path]')]){
  const key=e.dataset.param||e.dataset.path,suffix=key.split('.').at(-1),row=rowFor(e),changed=e.dataset.param&&typeof baseline[key]==='number'&&Math.abs(state[key]-baseline[key])>1e-7;
  const expert=EXPERT_KEYS.has(key)||/Seed$|Contact|Collision|Octaves/.test(key);
  const keep=level==='expert'||(level==='complete'&&!expert)||(level==='simple'&&essential.has(e.dataset.param||suffix)&&!expert);
  if(!keep){root.omittedControls.push({key,label:row.querySelector('label')?.textContent||key,html:row.outerHTML,changed:!!changed,expert});row.remove();}
 }
 // Detail levels choose parameters, never remove precision or help from a visible one.
 if(level==='simple'){
  for(const e of [...root.querySelectorAll('input[data-check],select')]){const key=e.dataset.check||e.dataset.particleSelect||e.dataset.finishSelect||e.id;if(!(e.matches('select')?ESSENTIAL_FIELDS.has(key)||key==='add-animation':ESSENTIAL_FLAGS.has(key)))rowFor(e).remove();}
  for(const e of [...root.querySelectorAll('button')])if(!e.matches(ESSENTIAL_BUTTONS+',.parameter-info,[data-help-text],[data-color-move],[data-color-remove],[data-route-add]')&&!e.closest('.base-form-grid,.light-list,.finish-order,.palette-workbench'))e.remove();
 }
 if(level==='simple')for(const layer of root.querySelectorAll('[data-particle-layer]'))for(const d of [...layer.querySelectorAll('details')].reverse()){d.querySelector(':scope > summary')?.remove();for(const p of d.querySelectorAll(':scope > .help'))p.remove();d.replaceWith(...d.childNodes);}
 if(level==='simple')for(const [i,keys]of [['pOpening','pFill','pThickness','pOrganic'],['pCount','pSize','pSprite','pOpacity'],['pLinks','pLinkNodes','pLinkWidth','pLinkReach'],['pTrailLength','pTrailWidth','pTrailCount'],['pSkin','pFoldDepth','pPores']].entries()){const layer=root.querySelector('[data-particle-layer="'+i+'"]');if(!layer)continue;let anchor=layer.querySelector('summary');for(const key of keys){const input=layer.querySelector('[data-param="'+key+'"],[data-particle-select="'+key+'"]');if(input){const row=rowFor(input);anchor.after(row);anchor=row;}}}
 for(const d of root.querySelectorAll('[data-layer-off=true]')){for(const child of [...d.children])if(child.tagName!=='SUMMARY')child.remove();d.open=false;}
 // Reduced levels can leave singletons. Give those inputs back to their
 // parent without adding another disclosure to reach one slider.
 for(const block of root.querySelectorAll('[data-parameter-group]')){
  const rows=[...block.querySelectorAll(':scope > .param')];
  if(rows.length<2)block.replaceWith(...rows);
 }
 for(const d of root.querySelectorAll('details')){
  const notes=[...d.querySelectorAll(':scope > p.help')].filter(p=>!p.hasAttribute('role'));if(notes.length){const b=document.createElement('button');b.type='button';b.className='parameter-info section-info';b.textContent='i';b.dataset.helpLabel=d.querySelector('summary')?.textContent||'Informazioni';b.dataset.helpText=notes.map(p=>p.textContent).join('\n\n');b.setAttribute('aria-label','Informazioni: '+b.dataset.helpLabel);d.querySelector('summary')?.append(b);notes.forEach(p=>p.remove());}
 }
 for(const p of root.querySelectorAll(':scope > p.help,:scope > p.control-intro'))p.remove();
 stripEmpty(root);
 // Replace the third/fourth click by an inline heading. Do not unwrap
 // conditional tools or any details with an id or their own controller.
 for(const d of [...root.querySelectorAll('details.control-details details.control-details details.control-details')].reverse()){
  if(d.id||d.querySelector('details,select,textarea,canvas,button:not(.parameter-info,.animate-toggle,[data-help-text])')||!d.querySelector('[data-param]'))continue;
  if(Object.keys(d.dataset).some(k=>!['parameterGroup','disclosurePath','disclosureKey','defaultOpen'].includes(k)))continue;
  const h=d.querySelector(':scope > summary');if(!h)continue;
  const band=document.createElement('div'),heading=document.createElement('div');
  band.className='pr-band';band.setAttribute('role','group');band.setAttribute('aria-label',h.firstChild.textContent.trim());
  heading.className='pr-band-heading';heading.append(...h.childNodes);h.remove();
  band.append(heading,...d.childNodes);d.replaceWith(band);
 }
}
