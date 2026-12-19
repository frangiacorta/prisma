import {lightLabel} from './studio-model.js?v=3946676ab150';
import {DEFORM_KINDS,deformationOrder} from './deformation-stack.js?v=3946676ab150';
import {BOTANICAL_GROWTH_KEYS} from './botanical-model.js?v=3946676ab150';
import {cloudBody,grainMix,hasGrainLayer} from './body-layers.js?v=3946676ab150';
import {controlCondition} from './control-help.js?v=3946676ab150';
import {CONTROL_NAMES} from './control-vocabulary.js?v=3946676ab150';
import {controlLocation,editorTab} from './parameter-directory.js?v=3946676ab150';
import {META} from './model.js?v=3946676ab150';
import {syncMaterialControl} from './studio-model.js?v=3946676ab150';
import {italianNumber,parameterUnits} from './parameter-units.js?v=3946676ab150';
import {pathMeta} from './path-meta.js?v=3946676ab150';
import {icon} from './studio-icons.js?v=3946676ab150';

const groups={
 shape:['sceneGrains','deform','asymmetry','twist','bendX','bendY','taper','roundness','pinch','hole','cut','lobeAmount','waves','filLength','petalAmount','stemAmount','veilAmount','cellMorph','fractalAmount','loopAmount','structShell','structFibres','structWeft','structRadial','structSlices','structLayers','structWeaveCradle','structWeaveNodes','structWeaveMembrane',...BOTANICAL_GROWTH_KEYS,'pCloudCore','pCloudHalo','pCellAmount','pClumps','pNeural','pLiving','pLinks','pTrailCount'],
 material:['transparency','cellPearl','thinFilm','iridescence','coat','subsurface','translucency','scattering','emission','fiberPile','growthAmount','growthFlow','textureWrinkles','textureFolds','textureWear','textureRipples','surfaceTexture','filmFlow','filmSwirl'],
 color:['structCoreDark','colorLayers','colorWaveAmount','glow'],
 light:['lightWrap','lightBounce','pSelfShadow','environmentRotate'],
 background:['pCaustic','pShadow','focusBlur','exposure','brightness','vignette','grain'],
 photo:['finishFeedback','finishScan','finishWarp','finishGlass','finishGlitch','finishGlyph','finishEdge','finishMosaic','finishRgb','finishPalette'],
 motion:['flowWarpAmount','dynAmount','filWind','grainDispersal','pOrganic','pWarp','pTentacle','pOuter','pTravel','pVortex','pCounterflow','pReentry','pLife','pBreath','pRandom','pJitter','pWander','pSpaceWarp']
};
const labels={sceneGrains:'Quota di granelli',pLiving:'Pelle',pLinks:'Connessioni',pTrailCount:'Scie',finishFeedback:'Persistenza',finishScan:'Linee modulate',finishWarp:'Distorsione ricorsiva',finishGlass:'Vetro ottico',finishGlitch:'Glitch',finishGlyph:'Segni e caratteri',finishEdge:'Contorni',finishMosaic:'Mosaico',finishRgb:'Separazione RGB',finishPalette:'Mappa tonale',environmentRotate:'Rotazione dei riflessi'};
const tabLabels={shape:'Forma',material:'Materiale',color:'Colori',light:'Luci',background:'Scena',photo:'Filtri',motion:'Movimento',fields:'Campi',body:'Gesti',audio:'Audio'};
const cloudEffects=new Set(['pCloudHalo','pClumps','pNeural']);
import {sources as bioSources} from './growth-model.js?v=3946676ab150';
groups.shape.push(...bioSources,'fieldShift','fieldTwist','fieldGrainSize','fieldFiberLength','fieldDensity','fieldTint');
const tabFor=(key,fallback)=>editorTab(controlLocation(key)?.group)||fallback;
const nameFor=key=>labels[key]||CONTROL_NAMES[key]||META[key]?.[0]||key;
const nonzero=v=>v===true||Number.isFinite(v)&&Math.abs(v)>1e-7;
export function controlValue(s,key){
 if(key==='sceneGrains')return grainMix(s);
 if(key==='thinFilm'&&cloudBody(s)&&grainMix(s)>=1)return s.pFilm;
 let value=s;
 for(const part of key.split('.'))value=Array.isArray(value)?value.find(item=>String(item?.id)===part):value?.[part];
 return value;
}
export function formatControl(key,value){
 if(typeof value==='boolean')return value?'Acceso':'Spento';
 if(typeof value==='string')return value;
 if(!Number.isFinite(value))return '';
 const meta=META[key]||(/^(lights|motions)\./.test(key)?pathMeta(key):null);
 return meta?parameterUnits(key,meta).format(value):italianNumber(value);
}
export function sceneEffects(s){
 const result=[],grains=hasGrainLayer(s);
 for(const slot of deformationOrder(s)){
  const key='deform'+slot+'Gain',kind=Math.round(s['deform'+slot+'Kind']||0);
  if(kind&&s[key])result.push({key,tab:'motion',title:DEFORM_KINDS[kind]+' '+String.fromCharCode(64+slot),value:formatControl(key,s[key])});
 }
 for(const [tab,keys] of Object.entries(groups)){
  for(const key of keys){
   const value=controlValue(s,key);
   if(!nonzero(value)||controlCondition(s,key))continue;
   if(cloudEffects.has(key)&&!cloudBody(s))continue;
   if(key==='pCloudCore'&&!cloudBody(s)&&!grains)continue;
   if(key==='pCellAmount'&&!cloudBody(s)&&!grains)continue;
   if(['pLinks','pLiving','pTrailCount'].includes(key)&&!grains)continue;
   if(key==='pTrailCount'&&!(s.pTrailOpacity>0&&s.pTrailLength>0))continue;
   if(tab==='photo'&&(s.finishEnabled===false||s.finishCompare||s[key+'Mix']===0||key==='finishPalette'&&s.finishPaletteMap===0))continue;
   const entry={key,tab,title:nameFor(key),value:formatControl(key,value)};
   if(key==='pLiving')entry.selector='[data-living-enabled],[data-layer-toggle="skin"],[data-particle-select="pLiving"]';
   result.push(entry);
  }
 }
 for(const [key,track] of Object.entries(s.motions||{})){
  if(track.enabled)result.push({key:'motions.'+key,tab:'motion',title:nameFor(key),track:true,value:track.mode==='points'?(track.points?.length||0)+' punti':(track.cycles??1)+'×'});
 }
 for(const [index,light] of (s.lights||[]).entries()){
  if(!light.enabled||(!(light.power>0)&&!light.pulse?.enabled))continue;
  const title=lightLabel(light,index),key='lights.'+light.id;
  result.push({key:key+'.enabled',tab:'light',title,value:italianNumber(light.power),light:light.id});
  for(const [type,label] of [['orbit','Orbita'],['pulse','Pulsazione']])if(light[type]?.enabled)result.push({key:key+'.'+type,tab:'motion',title:label+' · '+title,track:true,value:(light[type].cycles??1)+'×'});
 }
 for(const [collection,picker,selector] of [['forcePoints','data-force-select','[data-force-enabled]'],['forcePaths','data-guide-pick','[data-guide-flag="enabled"]']]){
  for(const field of s[collection]||[]){
   if(!field.enabled||!nonzero(field.strength))continue;
   const type=collection==='forcePoints'?(field.strength<0?'Repulsione':'Attrazione'):'Percorso';
   result.push({key:collection+'.'+field.id+'.enabled',tab:'fields',title:type+' '+field.id,value:italianNumber(field.strength),picker:'['+picker+'="'+field.id+'"]',selector});
  }
 }
 return result;
}

const representation=['data-param','data-check','data-particle-select','data-finish-select','data-color','data-path','data-path-check','data-path-select','data-path-color'];
export const parameterSelector=key=>representation.map(attr=>'['+attr+'="'+CSS.escape(key)+'"]').join(',');
export const primaryControl=row=>row?.querySelector(representation.map(attr=>'['+attr+']').join(','));
export function describeControl(row,tab){
 const control=primaryControl(row);
 if(!control)return null;
 const attr=representation.find(attr=>control.hasAttribute(attr)),key=control.getAttribute(attr);
 const info=(row.closest('.control-with-help')||row).querySelector('[data-help-label]');
 const label=row.matches('label')?row:row.querySelector('label');
 const words=label&&[...label.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').trim();
 const title=info?.dataset.helpLabel||words||control.getAttribute('aria-label')||nameFor(key);
 if(row.closest('.scene-selection'))tab=key.startsWith('lights.')?'light':
  tabFor(key,'shape');
 return {key,tab,title};
}

const modeNames={active:'Attivi',pinned:'Fissati',recent:'Recenti'};
const emptyText={active:'Nessun effetto o animazione in uso.',pinned:'Clic destro su un cursore → Fissa parametro. Qui puoi regolarlo da qualsiasi scheda.',recent:'Qui trovi gli ultimi parametri che hai modificato.'};
const makeButton=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b;};
export function createParameterShelf({root,getState,getTab,showTab,openTrack,revealControl,edit,setValue,getRange,get,put}){
 // Old shortcuts (stored as tab/key/title) are valid here as well.
 const read=storage=>{
  const list=get(storage,[]);
  if(!Array.isArray(list))return [];
  const unique=new Map();
  for(const entry of list){
   if(!entry||typeof entry.key!=='string'||!tabLabels[entry.tab]||unique.has(entry.key))continue;
   unique.set(entry.key,{...entry,tab:tabFor(entry.key,entry.tab),title:CONTROL_NAMES[entry.key]||entry.title});
  }
  return [...unique.values()];
 };
 const pinned=read('prisma-pinned-controls'),recent=read('prisma-recent-controls');
 let mode=null,host,strip,results,buttons={},effects=[],signature='',scope='';
 const persist=()=>{put('prisma-pinned-controls',pinned);put('prisma-recent-controls',recent);};
 function pin(entry){
  const i=pinned.findIndex(p=>p.key===entry.key);
  if(i>=0)pinned.splice(i,1);else pinned.push(entry);
  persist();refresh();
 }
 function record(entry){
  const i=recent.findIndex(p=>p.key===entry.key);
  if(i>=0)recent.splice(i,1);
  recent.unshift(entry);recent.splice(12);persist();refresh();
 }
 function go(entry){
  if(entry.track){openTrack(entry.key,entry.title);return;}
  mode=null;
  if(getTab()!==entry.tab||root.classList.contains('has-selection'))showTab(entry.tab);
  const selector=entry.selector||parameterSelector(entry.key);
  if(entry.picker)root.querySelector(entry.picker)?.click();
  const light=entry.key.match(/^lights\.(\d+)\./);
  if(light&&!root.querySelector(selector))root.querySelector('[data-light-select="'+light[1]+'"]')?.click();
  const input=root.querySelector(selector);
  if(!input){refresh();revealControl({tab:entry.tab,selector,label:entry.title});return;}
  refresh();
  if(root.classList.contains('only-changed'))root.querySelector('#controls-changed')?.click();
  for(let d=input.closest('details');d;d=d.parentElement.closest('details'))d.open=true;
  const row=input.closest('.param,.field,.check,.color-field')||input;
  row.classList.add('search-highlight');
  requestAnimationFrame(()=>{input.focus({preventScroll:true});row.scrollIntoView({block:'center',behavior:'smooth'});});
  setTimeout(()=>row.classList.remove('search-highlight'),1600);
 }
 function mute(entry,s){
   const parts=entry.key.split('.'),key=parts.pop(),parent=parts.length?controlValue(s,parts.join('.')):s;
   if(!parent)return;
   if(entry.track)parent[key].enabled=false;
   else{
    parent[key]=typeof parent[key]==='boolean'?false:0;
    if(parent===s){if(key==='thinFilm')s.pFilm=0;syncMaterialControl(s,key);if(s.motions?.[key])s.motions[key].enabled=false;}
   }
 }
 function off(entry){edit(s=>mute(entry,s),entry.title+' disattivato');}
 function auditionButton(entry){
  const button=makeButton('Senza',()=>{});
  button.className='shelf-test';
  button.title='Tieni premuto per vedere la scena senza '+entry.title;
  button.setAttribute('aria-label',button.title);
  let held=false;
  const emit=detail=>window.dispatchEvent(new CustomEvent('prisma-audition',{detail}));
  function end(){
   if(!held)return;held=false;emit(null);window.removeEventListener('blur',end);
   window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);
  }
  function start(){
   if(held)return;held=true;emit(s=>mute(entry,s));
   window.addEventListener('blur',end);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);
  }
  button.onpointerdown=e=>{if(e.button===0){button.setPointerCapture(e.pointerId);start();}};
  button.onlostpointercapture=button.onblur=button.onkeyup=end;
  button.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();start();}};
  return button;
 }
 function attach(node){
  host=node;mode=mode&&modeNames[mode]?mode:null;
  strip=document.createElement('div');strip.className='control-shelf-bar';strip.setAttribute('role','group');strip.setAttribute('aria-label','Parametri della scena');
  results=document.createElement('div');results.className='control-shelf-results';results.id='control-shelf-results';
  buttons={};signature='';
  for(const [key,label] of Object.entries(modeNames)){
   const b=makeButton(label,()=>{mode=mode===key?null:key;refresh();});
   b.dataset.controlShelf=key;b.setAttribute('aria-controls',results.id);
   b.insertAdjacentHTML('afterbegin',icon({active:'active',pinned:'pin',recent:'recent'}[key]));
   const count=document.createElement('span');count.className='shelf-count';b.append(count);
   buttons[key]={b,count};strip.append(b);
  }
  const view=host.querySelector('.control-display-menu');if(view)strip.append(view);
  host.prepend(strip,results);
  refresh();
 }
 function refresh(updatedEffects){
  if(!host?.isConnected)return;
  effects=updatedEffects||sceneEffects(getState());
  const collections={active:effects,pinned,recent};
  for(const [key,{b,count}] of Object.entries(buttons)){
   const countText=String(collections[key].length);if(count.textContent!==countText)count.textContent=countText;
   b.setAttribute('aria-expanded',String(mode===key));
   b.title=({active:'Effetti, luci e animazioni in uso in tutta la scena',pinned:'Parametri che hai fissato',recent:'Ultimi parametri modificati'})[key];
  }
  results.hidden=!mode;if(!mode){signature='';return;}
  const entries=collections[mode],view=entries.map(e=>({...e,value:e.value??formatControl(e.key,controlValue(getState(),e.key))}));
  const next=JSON.stringify([mode,scope,view,mode==='recent'?pinned.map(x=>x.key):null]);if(signature===next)return;signature=next;
  const focus=results.contains(document.activeElement)?[document.activeElement.dataset.shelfKey,document.activeElement.dataset.shelfAction]:null;
  const fragment=document.createDocumentFragment(),sections=new Map();
  if(mode==='active'&&view.length){
   const categories=[...new Set(view.map(e=>e.track?'automation':e.tab))];
   if(!categories.includes(scope))scope='';
   if(categories.length>1){
    const filter=document.createElement('select');filter.className='shelf-scope';filter.setAttribute('aria-label','Categoria dei parametri attivi');
    filter.add(new Option('Tutta la scena',''));for(const id of categories)filter.add(new Option(id==='automation'?'Automazioni':tabLabels[id],id));
    filter.value=scope;filter.onchange=()=>{scope=filter.value;refresh();results.querySelector('.shelf-scope')?.focus({preventScroll:true});};fragment.append(filter);
   }
  }
  if(view.length&&mode==='recent'){
   const utils=document.createElement('div');utils.className='shelf-utils';
   utils.append(makeButton('Cancella recenti',()=>{recent.length=0;persist();refresh();}));fragment.append(utils);
  }
  for(const entry of view){
   if(mode==='active'&&scope&&scope!==(entry.track?'automation':entry.tab))continue;
   const group=mode==='recent'?'':entry.track?'Automazioni':tabLabels[entry.tab];
   if(!sections.has(group)){
    const section=document.createElement('div');section.className='control-shelf-group';
    if(group){const title=document.createElement('h3');title.textContent=group;section.append(title);}
    sections.set(group,section);fragment.append(section);
   }
   const row=document.createElement('div');row.className='control-shelf-row';
   const link=makeButton('',()=>go(entry));link.dataset.shelfKey=entry.key;link.dataset.shelfAction='open';link.title='Apri '+entry.title;
   const title=document.createElement('span'),value=document.createElement('span');title.textContent=entry.title;value.textContent=entry.value;value.className='shelf-value';link.append(title);row.append(link);
   // The action acts on the switch. Direct editing adjusts its continuous control.
   const editKey=entry.light&&!entry.track?entry.key.replace(/\.enabled$/,'.power'):
    mode==='active'&&typeof controlValue(getState(),entry.key)==='boolean'&&META[entry.key+'Mix']?entry.key+'Mix':entry.key;
   const state=getState(),original=controlValue(state,editKey);
   const condition=!editKey.includes('.')&&META[editKey]&&controlCondition(state,editKey);
   const editTitle=editKey===entry.key?entry.title:entry.light?'Potenza · '+entry.title:nameFor(editKey);
   const nested=/^(lights|motions)\./.test(editKey);
   const range=!entry.track&&!condition&&Number.isFinite(original)&&(nested?pathMeta(editKey,state):getRange(editKey));
   if(range){
    const units=parameterUnits(editKey,range),field=document.createElement('input'),wrapper=document.createElement('label');
    wrapper.className='shelf-edit';field.type='number';field.dataset.shelfEdit=editKey;
    field.min=units.displayMin;field.max=units.displayMax;field.step=units.numberStep;field.value=units.inputNumber(original);
    field.setAttribute('aria-label',units.field(editTitle));
    // The shelf commits on change; the underlying inspector owns a separate
    // before/after snapshot for its live sliders.
    for(const type of ['pointerdown','focusin'])field.addEventListener(type,e=>e.stopPropagation());
    field.addEventListener('keydown',e=>{
     if(e.key==='Enter'||e.key==='Escape'){
      e.preventDefault();e.stopPropagation();if(e.key==='Escape')field.value=field.defaultValue;
      field.blur();return;
     }
     if(field.step==='any'&&(e.key==='ArrowUp'||e.key==='ArrowDown')){
      e.preventDefault();e.stopPropagation();const v=field.valueAsNumber;
      field.value=units.inputNumber(units.nudge(Number.isFinite(v)?units.raw(v):original,e.key==='ArrowUp'?1:-1,0));
     }
    });
    field.defaultValue=field.value;
    field.oninput=e=>e.stopPropagation();
    const commit=()=>{
     if(field.value===field.defaultValue)return;
     if(field.value===''||!Number.isFinite(field.valueAsNumber)){field.value=field.defaultValue;return;}
     const current=controlValue(getState(),editKey),raw=units.snap(units.raw(field.valueAsNumber));
     if(!Number.isFinite(current))return;
     field.value=units.inputNumber(raw);field.defaultValue=field.value;
     if(raw!==current){
      setValue(editKey,raw);
      record({key:editKey,title:editTitle,tab:entry.tab});
     }
    };
    field.onchange=e=>{e.stopPropagation();commit();};
    field.onblur=commit;
    wrapper.append(field);if(units.unit){const suffix=document.createElement('span');suffix.textContent=units.unit==='u'?'unità':units.unit;wrapper.append(suffix);}
    row.append(wrapper);
    // Let pins work as a compact cross-panel console. While dragging, the
    // preview receives an override. Release commits once via the usual editor.
    const slider=document.createElement('input');
    slider.type='range';slider.min=0;slider.max=1;slider.step='any';
    slider.dataset.pinnedScrub=editKey;slider.setAttribute('aria-label',editTitle);slider.title=editTitle;
    slider.setAttribute('aria-valuemin',units.displayMin);slider.setAttribute('aria-valuemax',units.displayMax);
    if(units.bipolar)slider.dataset.bipolar='';
    const display=raw=>{
     slider.value=units.toFraction(raw);
     slider.style.setProperty(units.bipolar?'--signed-pos':'--meter',100*slider.value+'%');
     slider.setAttribute('aria-valuenow',units.inputNumber(raw));
     slider.setAttribute('aria-valuetext',units.format(raw));
     field.value=units.inputNumber(raw);
    };
    const audition=detail=>window.dispatchEvent(new CustomEvent('prisma-audition',{detail}));
    let active=false;
    const release=()=>{
     if(active)audition(null);
     active=false;window.removeEventListener('blur',cancel);
    };
    const cancel=()=>{release();display(original);};
    const save=()=>{
     const focus=slider===document.activeElement;
     release();commit();
     if(focus&&!slider.isConnected)results.querySelector('[data-pinned-scrub="'+CSS.escape(editKey)+'"]')?.focus({preventScroll:true});
    };
    display(original);
    for(const type of ['pointerdown','focusin'])slider.addEventListener(type,e=>e.stopPropagation());
    slider.oninput=e=>{
     e.stopPropagation();
     const raw=units.fromFraction(slider.valueAsNumber);
     display(raw);active=true;window.addEventListener('blur',cancel);
     audition(s=>{
      const parts=editKey.split('.'),key=parts.pop(),parent=parts.length?controlValue(s,parts.join('.')):s;
      if(!parent)return;
      parent[key]=raw;
      if(parent===s){syncMaterialControl(s,key);if(s.motions?.[key])s.motions[key].enabled=false;}
     });
    };
    slider.onchange=e=>{e.stopPropagation();save();};
    slider.onpointercancel=cancel;
    slider.onlostpointercapture=()=>{if(active)save();};
    slider.onkeydown=e=>{
     e.stopPropagation();
     if(e.key==='Escape'){e.preventDefault();cancel();return;}
     const dir={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageUp:1,PageDown:-1}[e.key];
     if(!dir&&e.key!=='Home'&&e.key!=='End')return;
     e.preventDefault();
     display(dir?units.nudge(units.fromFraction(slider.valueAsNumber),dir,e.key.startsWith('Page')?.1:0):units.fromFraction(e.key==='Home'?0:1));
     save();
    };
    row.classList.add('shelf-with-range');row.append(slider);
   }else{
    if(condition){value.textContent='Requisiti';link.title=condition;link.setAttribute('aria-label',entry.title+' · '+condition);}
    link.append(value);
   }
   if(mode!=='active'&&controlValue(getState(),entry.key)===undefined){value.textContent='Assente nella scena';link.disabled=true;}
   if(mode==='recent'){const hint=document.createElement('small');hint.textContent=tabLabels[entry.tab];title.append(hint);}
   if(mode==='active')row.append(auditionButton(entry));
   if(mode==='recent')row.append(makeButton(pinned.some(e=>e.key===entry.key)?'Rimuovi':'Fissa',()=>pin(entry)));
   if(mode!=='recent'){
    const action=mode==='active'?'Spegni':'Rimuovi',kind=mode;
    const button=makeButton(action,()=>kind==='active'?off(entry):pin(entry));button.className='shelf-secondary';button.dataset.shelfKey=entry.key;button.dataset.shelfAction='remove';button.setAttribute('aria-label',action+' '+entry.title);row.append(button);
   }
   sections.get(group).append(row);
  }
  if(!view.length){const empty=document.createElement('p');empty.textContent=emptyText[mode];fragment.append(empty);}
  results.replaceChildren(fragment);
  if(focus){const nextButton=[...results.querySelectorAll('button')].find(b=>b.dataset.shelfKey===focus[0]&&b.dataset.shelfAction===focus[1]);(nextButton||buttons[mode].b).focus({preventScroll:true});}
 }
 return {attach,refresh,go,pin,record,isPinned:key=>pinned.some(p=>p.key===key)};
}
