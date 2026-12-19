import {controlCondition} from './control-help.js?v=718f362643c8';
import {CONTROL_NAMES} from './control-vocabulary.js?v=718f362643c8';
import {sceneEffects} from './inspector-shelf.js?v=718f362643c8';
import {trackSampler} from './modulation-view.js?v=718f362643c8';
import {lightLabel} from './studio-model.js?v=718f362643c8';
import {timelineGraph} from './timeline-lane.js?v=718f362643c8';
import {controlLocation,editorTab} from './parameter-directory.js?v=718f362643c8';
import {mountWorkspaceNavigation} from './workspace-navigation.js?v=718f362643c8';
import {bindDesktopMenu} from './desktop-menu.js?v=718f362643c8';

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('prisma-desk-'+key))??fallback;}catch{return fallback;}};
const write=(key,value)=>{try{localStorage.setItem('prisma-desk-'+key,JSON.stringify(value));}catch{}};
const number=value=>value.toLocaleString('it-IT',{maximumFractionDigits:2});
function button(name,action){
 const el=document.createElement('button');el.type='button';el.textContent=name;el.onclick=action;return el;
}
function sizeGrip({label,axis,measure,apply,finish,reset,sign=()=>1}){
 const grip=document.createElement('div'),corner=axis==='both';
 grip.className='desk-size-grip';grip.dataset.resizeAxis=axis;grip.tabIndex=0;
 grip.setAttribute('role',corner?'button':'separator');
 if(!corner)grip.setAttribute('aria-orientation',axis==='width'?'vertical':'horizontal');
 grip.setAttribute('aria-label',label);
 grip.title=label+' · trascina o usa le frecce. Doppio clic o Home per ripristinare.';
 let drag=null;
 function resize(start,dx,dy){
  apply({width:axis==='height'?undefined:start.width+dx*sign(),
   height:axis==='width'?undefined:start.height+dy});
 }
 grip.onpointerdown=e=>{
  if(e.button!==0||drag)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,size:measure()};
  grip.focus({preventScroll:true});grip.setPointerCapture(e.pointerId);e.preventDefault();
 };
 grip.onpointermove=e=>{if(drag?.id===e.pointerId)resize(drag.size,e.clientX-drag.x,e.clientY-drag.y);};
 grip.onlostpointercapture=e=>{if(drag?.id===e.pointerId){drag=null;finish();}};
 grip.onkeydown=e=>{
  if(e.key==='Home'||corner&&(e.key==='Enter'||e.key===' ')){e.preventDefault();reset();return;}
  const step=e.shiftKey?48:16,x={ArrowLeft:-step,ArrowRight:step}[e.key],y={ArrowUp:-step,ArrowDown:step}[e.key];
  if(axis==='height'?y==null:axis==='width'?x==null:x==null&&y==null)return;
  e.preventDefault();
  // An arrow on the diagonal handle only changes the requested axis.
  if(corner)apply({width:x==null?undefined:measure().width+x*sign(),height:y==null?undefined:measure().height+y});
  else resize(measure(),x||0,y||0);
  finish();
 };
 grip.ondblclick=reset;
 return grip;
}
function box(el){
 const {width,height}=el.getBoundingClientRect();
 return {width,height};
}
function dimension(value,min,max){
 return Number.isFinite(value)&&value>0?clamp(Math.round(value),Math.min(min,max),max):0;
}
function range(grip,current,min,max){
 grip.setAttribute('aria-valuemin',String(Math.round(min)));
 grip.setAttribute('aria-valuemax',String(Math.round(max)));
 grip.setAttribute('aria-valuenow',String(Math.round(current)));
}
const icons={shape:'shape',material:'material',color:'palette',light:'sun',background:'background',photo:'photo',motion:'motion',fields:'fields',library:'library'};

export function mountDesk({getState,showTab,openTrack,motionPanel,createTrack,removeTrack,seek,getPosition,icon,remember,mark,setPlaying,onTrackChange}){
 const workspace=document.querySelector('.workspace'),studio=workspace.querySelector('.studio');
 const inspector=workspace.querySelector('.inspector'),head=inspector.querySelector('.inspector-head');
 const tabs=document.querySelector('#tabs'),controls=document.querySelector('#controls'),guide=document.querySelector('#panel-guide');
 const toolbar=studio.querySelector('.stage-toolbar'),actions=studio.querySelector('.scene-actions');
 const stage=studio.querySelector('#viewport'),foot=studio.querySelector('.stage-foot');
 const compact=matchMedia('(max-width:900px)');
 workspace.classList.add('studio-desk');workspace.prepend(tabs);
 if(guide)inspector.insertBefore(guide,controls);
 const navLabel=head.querySelector('span');
 const panelClose=button('×',()=>setPanel(false));panelClose.className='desk-icon';
 panelClose.title='Chiudi pannello';panelClose.setAttribute('aria-label',panelClose.title);head.append(panelClose);panelClose.innerHTML=icon('close');
 const monitorLink=button('Anteprima',()=>window.scrollTo({top:0,behavior:'instant'}));monitorLink.className='desk-monitor-link';panelClose.before(monitorLink);
 const reopen=button('Pannelli',()=>setPanel(true));reopen.id='desk-reopen';toolbar.append(reopen);reopen.insertAdjacentHTML('afterbegin',icon('panel'));
 const subslot=document.createElement('div');subslot.className='desk-subtabs';head.after(subslot);
 subslot.onclick=e=>{const el=e.target.closest('[data-tab]');if(el)showTab(el.dataset.tab);};
 function setPanel(on){
  workspace.classList.toggle('desk-panel-closed',!on);reopen.hidden=on;
  if(!on)reopen.focus({preventScroll:true});
 }
 const deskNavigation=mountWorkspaceNavigation({workspace,tabs,head,controls,showTab,openPanel:()=>setPanel(true)});
 function navigation(){
  const active=tabs.querySelector('[aria-pressed=true]');
  navLabel.textContent=controls.classList.contains('has-selection')?'Selezione':tabs.querySelector('.nav-subtabs [aria-pressed=true]')?.textContent||active?.textContent||'Parametri';
  for(const el of tabs.querySelectorAll('.nav-group,.library-entry')){
   const label=el.dataset.tab==='library'?'Libreria':el.textContent;
   el.innerHTML=icon(icons[el.dataset.tab]);el.append(document.createTextNode(label));
  }
  const subs=tabs.querySelector('.nav-subtabs');subslot.replaceChildren(...(subs?[subs]:[]));
  deskNavigation.update(subslot.querySelector('[aria-pressed=true]')?.dataset.tab||active?.dataset.tab||'shape');
 }
 tabs.addEventListener('keydown',e=>{
  if(compact.matches||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  const buttons=[...tabs.querySelectorAll('.nav-group'),tabs.querySelector('.library-entry')].filter(Boolean);
  const i=buttons.indexOf(e.target);if(i<0)return;
  const index=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)+buttons.length)%buttons.length;
  e.preventDefault();const id=buttons[index].dataset.tab;showTab(id);tabs.querySelector('[data-tab="'+id+'"]')?.focus({preventScroll:true});
 });
 tabs.addEventListener('click',()=>setPanel(true),true);
 tabs.addEventListener('click',e=>{if(compact.matches&&e.target.closest('[data-tab]'))requestAnimationFrame(()=>{
  const top=window.scrollY+inspector.getBoundingClientRect().top-tabs.getBoundingClientRect().height;
  window.scrollTo({top,behavior:'instant'});
 });},true);
 const layoutKey=()=>compact.matches?'mobile-sizes':'sizes';
 const getSizes=()=>{
  const prefs=read(layoutKey(),{})||{};
  if(compact.matches||prefs.panel?.width!=null)return prefs;
  try{
   const width=JSON.parse(localStorage.getItem('prisma-inspector-width'));
   if(Number.isFinite(width)&&width>0)prefs.panel={...prefs.panel,width};
  }catch{}
  return prefs;
 };
 let sizes=getSizes();
 const saveSizes=()=>write(layoutKey(),sizes);
 const rememberSize=(key,value)=>{sizes[key]={...sizes[key],...value};};
 const px=(host,property,value)=>{
  if(value)host.style.setProperty(property,value+'px');
  else host.style.removeProperty(property);
 };
 const columnWidth=()=>{
  const style=getComputedStyle(studio);
  return Math.max(1,studio.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight));
 };
 const stageLimits=()=>({w:columnWidth(),h:Math.max(95,Math.floor(innerHeight*(compact.matches?.69:.79)))});
 function sizeMonitor(wanted={}){
  const {w,h}=stageLimits(),minWidth=Math.min(205,w);
  const current=sizes.monitor||{};
  if(wanted.width!==undefined)rememberSize('monitor',{width:wanted.width===0?0:dimension(Math.max(1,wanted.width),minWidth,w)});
  if(wanted.height!==undefined)rememberSize('monitor',{height:wanted.height===0?0:dimension(Math.max(1,wanted.height),95,h)});
  const {width,height}=sizes.monitor||current;
  const fittedHeight=dimension(height??(compact.matches?read('monitor-height',0):0),95,h);
  px(studio,'--desk-monitor-w',dimension(width,minWidth,w));
  px(stage,'--desk-monitor-h',fittedHeight);stage.classList.toggle('desk-monitor-sized',!!fittedHeight);
  range(monitorWidth,stage.offsetWidth,minWidth,w);
  range(monitorGrip,stage.offsetHeight,95,h);
 }
 const previewGrip=(label,axis)=>sizeGrip({label,axis,measure:()=>box(stage),apply:sizeMonitor,finish:saveSizes,
  reset:()=>{sizeMonitor({width:axis==='height'?undefined:0,height:axis==='width'?undefined:0});saveSizes();}});
 const monitorGrip=previewGrip('Altezza anteprima','height');monitorGrip.classList.add('monitor-grip');
 const monitorWidth=previewGrip('Larghezza anteprima','width');monitorWidth.classList.add('desk-monitor-edge');
 const monitorCorner=previewGrip('Dimensioni anteprima','both');monitorCorner.classList.add('desk-resize-corner');
 stage.append(monitorWidth,monitorCorner);

 function sizePanel(wanted={}){
  const minWidth=Math.min(compact.matches?230:278,workspace.clientWidth);
  const maxWidth=Math.max(minWidth,compact.matches?workspace.clientWidth:Math.min(670,workspace.clientWidth-tabs.offsetWidth-380));
  const minHeight=235,maxHeight=Math.max(minHeight,compact.matches?innerHeight*.86:workspace.clientHeight);
  if(wanted.width!==undefined)rememberSize('panel',{width:wanted.width===0?0:dimension(Math.max(1,wanted.width),minWidth,maxWidth)});
  if(wanted.height!==undefined)rememberSize('panel',{height:wanted.height===0?0:dimension(Math.max(1,wanted.height),minHeight,maxHeight)});
  const {width,height}=sizes.panel||{};
  px(workspace,'--inspector-width',dimension(width,minWidth,maxWidth));
  px(inspector,'--desk-inspector-h',dimension(height,minHeight,maxHeight));
  inspector.classList.toggle('desk-inspector-sized',!!height);
  range(panelWidth,inspector.offsetWidth,minWidth,maxWidth);
  range(panelHeight,inspector.offsetHeight,minHeight,maxHeight);
  sizeMonitor();sizeTimelineWidth();
 }
 const panelGrip=(label,axis)=>sizeGrip({label,axis,measure:()=>box(inspector),apply:sizePanel,finish:saveSizes,sign:()=>-1,
  reset:()=>{sizePanel({width:axis==='height'?undefined:0,height:axis==='width'?undefined:0});saveSizes();}});
 const panelWidth=panelGrip('Larghezza pannello parametri','width');panelWidth.classList.add('inspector-width');
 const panelHeight=panelGrip('Altezza pannello parametri','height');panelHeight.classList.add('desk-inspector-bottom');
 const panelCorner=panelGrip('Dimensioni pannello parametri','both');panelCorner.classList.add('desk-resize-corner','desk-inspector-corner');
 inspector.append(panelWidth,panelHeight,panelCorner);
 const rack=document.createElement('section');rack.id='desk-timeline';rack.setAttribute('aria-label','Timeline delle animazioni');
 rack.innerHTML='<div class="desk-divider" tabindex="0" role="separator" aria-label="Altezza della timeline" aria-orientation="horizontal"></div><header class="rack-head"><button type="button" class="rack-toggle" aria-controls="rack-body"></button><span class="rack-count"></span><button type="button" class="rack-add">+ Traccia</button></header><div id="rack-body"><div class="rack-ruler"><span>Parametro</span><div class="rack-time" role="slider" tabindex="0" aria-label="Posizione sulla timeline" aria-valuemin="0"></div></div><div class="rack-lanes"></div></div>';
 const assistant=studio.querySelector('.description-bar');
 const prompt=button('Assistente',()=>{
  assistant.open=!assistant.open;
  if(assistant.open)assistant.querySelector('textarea')?.focus({preventScroll:true});
 });
 prompt.className='rack-assistant';prompt.title='Mostra o nascondi l’assistente';
 prompt.insertAdjacentHTML('afterbegin',icon('prompt'));
 prompt.setAttribute('aria-controls',assistant.id);prompt.setAttribute('aria-expanded',String(assistant.open));
 assistant.addEventListener('toggle',()=>prompt.setAttribute('aria-expanded',String(assistant.open)));
 rack.querySelector('.rack-head').append(prompt);
 // Scene tools above the image, transport and automation below it.
 toolbar.after(actions.querySelector('.random-bar'));stage.after(monitorGrip,foot,actions,rack,assistant);
 const toggle=rack.querySelector('.rack-toggle'),count=rack.querySelector('.rack-count'),content=rack.querySelector('#rack-body');
 const ruler=rack.querySelector('.rack-time'),lanes=rack.querySelector('.rack-lanes'),divider=rack.querySelector('.desk-divider');
 const mobileDefault=compact.matches;
 let timelinePreference=read(mobileDefault?'mobile-timeline':'timeline',null);
 let opened=timelinePreference??false,height=read('timeline-height',204);
 let previousTracks='',previousDuration=0,previousDivisions=0,frame=0,lastPosition=null,previousState=null;
 let editingTimeline=false;
 // Saved curves predate the per-track membership flag. Keep them editable
 // when muted, just like tracks explicitly added to a current project.
 const retain=track=>track?.enabled||track?.inTimeline||track?.points?.length>1;
 function resize(h,save=false){
  height=clamp(Math.round(h),100,Math.max(100,Math.min(510,innerHeight*.56)));
  rack.style.setProperty('--rack-height',height+'px');
  divider.setAttribute('aria-valuemin','100');divider.setAttribute('aria-valuemax',String(Math.round(Math.min(510,innerHeight*.56))));divider.setAttribute('aria-valuenow',String(height));if(save)write('timeline-height',height);
 }
 function sizeTimelineWidth(wanted={}){
  const max=columnWidth(),min=Math.min(240,max);
  if(wanted.width!==undefined)rememberSize('timeline',{width:wanted.width===0?0:dimension(Math.max(1,wanted.width),min,max)});
  px(rack,'--desk-rack-w',dimension(sizes.timeline?.width,min,max));
  range(timelineWidth,rack.offsetWidth,min,max);
 }
 const timelineGrip=(label,axis)=>sizeGrip({label,axis,measure:()=>({width:rack.offsetWidth,height}),apply:wanted=>{
  if(wanted.height!==undefined)resize(wanted.height);
  if(wanted.width!==undefined)sizeTimelineWidth(wanted);
 },finish:()=>{write('timeline-height',height);saveSizes();},reset:()=>{
  if(axis!=='width')resize(204,true);
  sizeTimelineWidth({width:0});saveSizes();
 }});
 const timelineWidth=timelineGrip('Larghezza timeline','width');timelineWidth.classList.add('desk-rack-edge');
 const timelineCorner=timelineGrip('Dimensioni timeline','both');timelineCorner.classList.add('desk-resize-corner');
 rack.append(timelineWidth,timelineCorner);
 function fold(on,save=true){
  opened=on;content.hidden=!on;toggle.setAttribute('aria-expanded',String(on));divider.hidden=!on;
  timelineCorner.hidden=!on;
  toggle.innerHTML=icon('motion')+'Timeline <span aria-hidden="true">'+(on?'⌄':'›')+'</span>';
  if(save){timelinePreference=on;write(compact.matches?'mobile-timeline':'timeline',on);}
  if(on){previousTracks='';schedule();}
 }
 toggle.onclick=()=>fold(!opened);
 const undoAction=()=>{const undo=document.getElementById('undo');return {label:'Annulla ultima modifica',shortcut:'Ctrl+Z',disabled:!undo||undo.disabled,action:()=>undo.click()};};
 bindDesktopMenu(rack,(target,event)=>{
  if(target.closest('[data-lane],.desk-divider,.desk-size-grip'))return null;
  const isRuler=ruler.contains(target),isEmpty=lanes.contains(target);
  if(!isRuler&&!isEmpty&&!target.closest('.rack-head'))return null;
  const bounds=ruler.getBoundingClientRect();
  const mouse=event.type==='contextmenu'&&(event.clientX||event.clientY);
  const position=isRuler&&mouse?clamp((event.clientX-bounds.left)/bounds.width,0,1):getPosition();
  const items=[];
  if(isRuler)items.push({label:'Porta la testina a '+number(position*(getState().duration/getState().speed))+' s',action:()=>seek(position)},
   {label:'Vai a inizio loop',action:()=>seek(0)},{label:'Vai a fine loop',action:()=>seek(1)});
  items.push({label:'Aggiungi traccia',action:()=>rack.querySelector('.rack-add').click()},
   {label:opened?'Richiudi timeline':'Apri timeline',action:()=>{fold(!opened);toggle.focus();}},undoAction());
  return {anchor:isRuler?ruler:isEmpty?target.closest('.rack-empty')||lanes:target.closest('button')||toggle,label:'Timeline',items};
 });
 const addButton=rack.querySelector('.rack-add');
 const picker=document.createElement('div');picker.popover='auto';picker.id='pr-tracks';
 picker.setAttribute('role','dialog');picker.setAttribute('aria-label','Aggiungi traccia');
 picker.innerHTML='<header><strong>Aggiungi traccia</strong><button type="button" aria-label="Chiudi">×</button></header><input type="search" aria-label="Cerca parametro da animare" placeholder="Cerca parametro da animare" autocomplete="off"><div class="pr-track-list"></div>';
 document.body.append(picker);
 addButton.setAttribute('aria-haspopup','dialog');addButton.setAttribute('aria-controls',picker.id);
 const filter=picker.querySelector('input'),options=picker.querySelector('.pr-track-list');
 const normalize=t=>t.toLocaleLowerCase('it').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 let choices=[];
 const place=()=>{
  const r=addButton.getBoundingClientRect();
  picker.style.left=Math.max(8,Math.min(innerWidth-picker.offsetWidth-8,r.right-picker.offsetWidth))+'px';
  picker.style.top=Math.max(8,Math.min(r.top-picker.offsetHeight-6,innerHeight-picker.offsetHeight-8))+'px';
 };
 picker.querySelector('header button').onclick=()=>{picker.hidePopover();addButton.focus();};
 picker.addEventListener('toggle',()=>{addButton.setAttribute('aria-expanded',String(picker.matches(':popover-open')));if(picker.matches(':popover-open'))place();});
 const draw=()=>{
  const tokens=normalize(filter.value.trim()).split(/\s+/),out=document.createDocumentFragment();
  let last=-1,found=0;
  for(const item of choices){
   if(!tokens.every(t=>item.words.includes(t)))continue;
   if(last!==item.rank){
    const category=document.createElement('strong');last=item.rank;
    category.textContent=['In evidenza','Già in timeline','Disponibili','Da attivare'][item.rank];out.append(category);
   }
   const b=button(item.name,()=>{
    picker.hidePopover();fold(true);
    if(item.present)openTrack(item.path,item.name);
    else createTrack(item.path,item.name);
   });
   const row=document.createElement('div');row.className='pr-track-entry';row.append(b);
   if(item.condition){
    const show=button('Requisiti',()=>{
     picker.hidePopover();
     const search=document.getElementById('control-search');setPanel(true);
     search.focus();search.value=item.name;search.dispatchEvent(new Event('input',{bubbles:true}));
     const match=[...document.querySelectorAll('.control-search-result')].find(el=>el.dataset.resultKey===item.key);
     match?.click();
    });
    show.setAttribute('aria-label','Requisiti · '+item.name);
    show.className='pr-track-help';row.append(show);
   }
   b.dataset.trackChoice=item.path;
   const hint=document.createElement('small');hint.textContent=item.present?'Apri':'＋';b.append(hint);
   if(item.condition){const detail=document.createElement('span');detail.textContent=item.condition;b.append(detail);}
   out.append(row);found++;
  }
  if(!found){const empty=document.createElement('p');empty.textContent='Nessuna traccia corrispondente';out.append(empty);}
  options.replaceChildren(out);options.scrollTop=0;
 };
 filter.oninput=draw;
 picker.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();picker.hidePopover();addButton.focus();return;}
  if(e.target===filter&&e.key==='Enter'){e.preventDefault();options.querySelector('button')?.click();return;}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  const items=[filter,...options.querySelectorAll('button')];
  items[clamp(items.indexOf(e.target)+(e.key==='ArrowDown'?1:-1),0,items.length-1)]?.focus();
 };
 addButton.onclick=()=>{
  if(picker.matches(':popover-open')){picker.hidePopover();return;}
  if(!matchMedia('(min-width:901px)').matches){
   setPanel(true);showTab('motion');const add=controls.querySelector('#add-animation');if(!add)return;
   for(let p=add.closest('details');p;p=p.parentElement.closest('details'))p.open=true;
   add.scrollIntoView({block:'nearest'});add.focus({preventScroll:true});try{add.showPicker?.();}catch{}return;
  }
  // Source the choices from the editor, including light IDs and the active rig.
  const source=document.createElement('template');source.innerHTML=motionPanel();
  const state=getState(),active=sceneEffects(state).map(e=>e.key);
  const preferred=[...readList('prisma-pinned-controls'),...readList('prisma-recent-controls'),...active,'rotateY','rotateX','scale','deform','twist','waves'];
  function readList(id){try{return JSON.parse(localStorage.getItem(id)||'[]').map(e=>e.key);}catch{return [];}}
  choices=[...source.content.querySelectorAll('#add-animation option')].filter(o=>o.value).map(o=>{
   const path=o.value,[kind,id,part]=path.split('.'),key=kind==='motions'?id:path;
   const lightIndex=kind==='lights'?state.lights.findIndex(l=>String(l.id)===id):-1;
   const present=retain(lightIndex<0?state.motions?.[id]:state.lights[lightIndex][part]);
   const condition=!present&&kind==='motions'?controlCondition(state,key):null;
   const name=lightIndex<0?(CONTROL_NAMES[key]||o.label):lightLabel(state.lights[lightIndex],lightIndex)+' · '+(part==='orbit'?'Orbita':'Pulsazione');
   const i=preferred.indexOf(key),rank=condition?3:present?1:i>=0?0:2;
   return {name,path,key,condition,rank,present,i,words:normalize([name,key,o.label,o.closest('optgroup')?.label].join(' '))};
  }).sort((a,b)=>a.rank-b.rank||(a.rank===0?a.i-b.i:a.name.localeCompare(b.name,'it')));
  filter.value='';draw();picker.showPopover();place();filter.focus();
 };
 let drag=null;
 divider.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();drag={y:e.clientY,h:height};divider.setPointerCapture(e.pointerId);};
 divider.onpointermove=e=>{if(drag)resize(drag.h+drag.y-e.clientY);};
 divider.onlostpointercapture=()=>{if(drag){drag=null;resize(height,true);}};
 divider.onkeydown=e=>{if(['Home','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();resize(e.key==='Home'?204:height+(e.key==='ArrowUp'?16:-16),true);}};
 divider.ondblclick=()=>resize(204,true);
 function slide(e){const rect=ruler.getBoundingClientRect();seek(clamp((e.clientX-rect.left)/rect.width,0,1));}
 ruler.onpointerdown=e=>{if(e.button===0){ruler.setPointerCapture(e.pointerId);slide(e);}};
 ruler.onpointermove=e=>{if(ruler.hasPointerCapture(e.pointerId))slide(e);};
 ruler.onkeydown=e=>{if(!['Home','End','ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();seek(e.key==='Home'?0:e.key==='End'?1:clamp(getPosition()+(e.key==='ArrowLeft'?-.01:.01),0,1));};
 function position(){
  const fraction=getPosition();if(lastPosition===fraction)return;lastPosition=fraction;
  if(opened){rack.style.setProperty('--rack-phase',(fraction*100)+'%');ruler.setAttribute('aria-valuenow',String(Math.round(fraction*previousDuration*100)/100));}
 }
 function paint(){
  frame=0;const state=getState(),duration=state.duration/state.speed;
  if(state!==previousState){
   // Control and point handlers close over this particular project's tracks.
   previousState=state;previousTracks='';editingTimeline=false;lanes.replaceChildren();
  }
  const tracks=Object.entries(state.motions||{}).filter(([,t])=>retain(t)).map(([k,t])=>['motions.'+k,t,state[k]]);
  for(const light of state.lights||[])for(const kind of ['orbit','pulse']){
   const path='lights.'+light.id+'.'+kind;
   if(retain(light[kind]))tracks.push([path,light[kind],light.power]);
  }
  // Fluoddity keys sit beside the simulation they move.
  for(const [k,t] of Object.entries(state.ultra?.motions||{})){
   const path='ultra.motions.'+k;
   if(retain(t))tracks.push([path,t,trackSampler(state,path)?.base]);
  }
  count.textContent=tracks.length===1?'1 traccia':tracks.length+' tracce';
  if(!compact.matches&&timelinePreference===null&&opened!==(tracks.length>0))fold(tracks.length>0,false);
  if(!opened)return;
  const divisions=clamp(Math.round(ruler.offsetWidth/105),3,12);
  if(duration!==previousDuration||divisions!==previousDivisions){
   previousDuration=duration;previousDivisions=divisions;ruler.replaceChildren();ruler.setAttribute('aria-valuemax',String(duration));
   for(let i=0;i<=divisions;i++){const tick=document.createElement('span');tick.textContent=number(duration*i/divisions)+' s';ruler.append(tick);}
  }
  const signature=JSON.stringify([tracks,state.lights.map(l=>l.name),duration,state.motionPeriod,state.keepMotionSpeed,state.perfectLoop,state.duration,state.motion,state.engine,state.petalCollision]);
  if(!editingTimeline&&signature!==previousTracks){
   previousTracks=signature;const position=lanes.scrollTop,fragment=document.createDocumentFragment();
   const active=document.activeElement,activeLane=lanes.contains(active)?active.closest('[data-lane]')?.dataset.lane:null;
   let restoreFocus=null;
   for(const [path,track] of tracks){
    const sampler=trackSampler(state,path);if(!sampler)continue;
    const key=path.split('.').at(-1),lightTrack=path.startsWith('lights.');
    const lightIndex=lightTrack?state.lights.findIndex(l=>l.id===Number(path.split('.')[1])):-1;
    const title=lightIndex<0?(CONTROL_NAMES[key]||sampler.label):lightLabel(state.lights[lightIndex],lightIndex)+' · '+sampler.label;
    const lane=document.createElement('div');lane.dataset.lane=path;lane.className='rack-lane';
    const name=button(title,()=>openTrack(path,title));name.className='rack-name';name.title='Apri automazione · '+title;
    const toggleTrack=button('',()=>{
     remember(undefined,(track.enabled?'Disattiva ':'Attiva ')+title);
     track.enabled=!track.enabled;
     track.inTimeline=true;
     mark();onTrackChange();
    });
    toggleTrack.className='rack-mute';toggleTrack.setAttribute('role','switch');
    toggleTrack.setAttribute('aria-label',title);toggleTrack.setAttribute('aria-checked',String(!!track.enabled));
    toggleTrack.title=(track.enabled?'Disattiva ':'Attiva ')+title;
    const heading=document.createElement('div');heading.className='rack-track-heading';heading.append(toggleTrack,name);
    const erase=()=>{
     const next=(lane.nextElementSibling||lane.previousElementSibling)?.dataset.lane;
     removeTrack(path,title);
     requestAnimationFrame(()=>{const target=next&&lanes.querySelector('[data-lane="'+next+'"] .rack-name');(target||rack.querySelector(opened?'.rack-add':'.rack-toggle')).focus({preventScroll:true});});
    };
    const trackActions=()=>[{label:'Apri automazione',action:()=>openTrack(path,title)},
     {label:track.enabled?'Disattiva traccia':'Attiva traccia',action:()=>toggleTrack.click()},
     {label:'Elimina traccia',separatorBefore:true,action:erase},undoAction()];
    bindDesktopMenu(lane,target=>({anchor:target.closest('button')||name,label:title,items:trackActions()}));
    const strip=timelineGraph(state,path,track,title,sampler,{openTrack,seek,getPosition,remember,mark,setPlaying,trackActions,editing:on=>{editingTimeline=on;if(!on)schedule();}});
    lane.dataset.kind=lightTrack?'light':track.mode||'wave';lane.classList.toggle('rack-muted',!track.enabled);
    const group=editorTab(controlLocation(key)?.group);if(group)lane.dataset.group=group;
    lane.append(heading,strip);fragment.append(lane);
    if(activeLane===path){
     if(active.matches('.rack-mute'))restoreFocus=toggleTrack;
     else if(active.matches('.rack-point'))restoreFocus=[...strip.querySelectorAll('.rack-point')].find(p=>p.dataset.point===active.dataset.point&&p.dataset.repeat===active.dataset.repeat)||name;
     else restoreFocus=name;
    }
   }
   if(!fragment.childNodes.length){const empty=document.createElement('p');empty.className='rack-empty';empty.tabIndex=0;empty.textContent='Nessuna traccia. Scegli un parametro con + Traccia.';fragment.append(empty);}
   lanes.replaceChildren(fragment);lanes.scrollTop=position;restoreFocus?.focus({preventScroll:true});
  }
  lastPosition=null;position();
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(paint);}
 compact.addEventListener('change',()=>{sizes=getSizes();sizePanel();timelinePreference=read(compact.matches?'mobile-timeline':'timeline',null);fold(timelinePreference??false,false);schedule();layoutWindow();});
 resize(height);fold(opened,false);navigation();setPanel(true);sizePanel();
 // On desktop, keep the editor and its event handlers inside the inspector DOM.
 // The popover top layer releases it from scrolling and clipping ancestors.
 let popup=null,collapsed=false,rect=read('animation-rect',null),move=null;
 function layoutWindow(){
  if(!popup?.isConnected)return;
  if(compact.matches){popup.style.removeProperty('--win-x');popup.style.removeProperty('--win-y');return;}
  const s=stage.getBoundingClientRect(),minWidth=Math.min(340,innerWidth-16);
  const minHeight=Math.min(175,innerHeight-16);
  const side=inspector.getBoundingClientRect();
  const attached=!rect&&side.width>=minWidth;
  const dock=popup.querySelector('.desk-dock');
  if(dock){
   dock.setAttribute('aria-pressed',String(attached));
   dock.title=attached?'Stacca la finestra':'Aggancia al pannello';
   dock.setAttribute('aria-label',dock.title);
   dock.textContent=attached?'↗':'⇥';
  }
  popup.classList.toggle('pr-docked',attached);
  const x=clamp(rect?.x??(attached?side.left:s.left+14),8,innerWidth-minWidth-8);
  const y=clamp(rect?.y??(attached?side.top:Math.max(72,s.bottom-120)),8,Math.max(8,innerHeight-(collapsed?50:Math.min(410,innerHeight*.6))));
  const width=clamp(rect?.w||(attached?side.width:Math.min(600,s.width*.87)),minWidth,innerWidth-x-8);
  const height=clamp(rect?.h||(attached?side.height:440),minHeight,innerHeight-y-(attached?0:8));
  popup.style.setProperty('--win-w',width+'px');popup.style.setProperty('--win-x',x+'px');popup.style.setProperty('--win-y',y+'px');
  popup.style.setProperty('--win-h',height+'px');
  range(popup.querySelector('[data-resize-axis=width]'),width,minWidth,innerWidth-x-8);
  range(popup.querySelector('[data-resize-axis=height]'),height,minHeight,innerHeight-y-8);
 }
 function mountEditor(el,request){
  const old=popup;popup=el;if(!old||old.dataset.track!==request.path)collapsed=false;
  el.dataset.track=request.path;el.classList.add('desk-editor');el.setAttribute('role','dialog');
  const bar=el.querySelector('.dialog-head'),title=bar.querySelector('h2');
  const aria='desk-editor-title';title.id=aria;el.setAttribute('aria-labelledby',aria);
  const prefix=document.createElement('small');prefix.textContent='AUTOMAZIONE';title.prepend(prefix);
  const minimize=button('',()=>{collapsed=!collapsed;applyFold();layoutWindow();});minimize.className='desk-fold';bar.querySelector('button').before(minimize);
  const dock=button('',()=>{
   if(el.classList.contains('pr-docked')){
    const w=Math.min(560,innerWidth-24),h=Math.min(520,innerHeight-100);
    rect={x:Math.max(12,(innerWidth-w)*.58),y:Math.max(12,(innerHeight-h)/2),w,h};
   }else{setPanel(true);rect=null;}
   write('animation-rect',rect);layoutWindow();
  });
  dock.className='desk-dock';minimize.before(dock);
  const close=bar.lastElementChild;close.title='Chiudi automazione';
  function applyFold(){el.classList.toggle('desk-minimized',collapsed);minimize.textContent=collapsed?'▢':'−';minimize.setAttribute('aria-expanded',String(!collapsed));minimize.setAttribute('aria-label',collapsed?'Espandi automazione':'Riduci automazione');minimize.title=minimize.getAttribute('aria-label');}
  const windowSize=(label,axis)=>{
   const grip=sizeGrip({label,axis,measure:()=>box(el),apply:next=>{
    const r=el.getBoundingClientRect();
    rect={x:r.x,y:r.y,w:next.width??r.width,h:next.height??r.height};layoutWindow();
   },finish:()=>write('animation-rect',rect),reset:()=>{
    const r=el.getBoundingClientRect();
    rect={x:r.x,y:r.y,w:axis==='height'?r.width:null,h:axis==='width'?r.height:null};
    layoutWindow();write('animation-rect',rect);
   }});
   grip.classList.add('desk-window-grip');el.append(grip);
  };
  windowSize('Larghezza finestra di automazione','width');
  windowSize('Altezza finestra di automazione','height');
  windowSize('Dimensioni finestra di automazione','both');
  bar.onpointerdown=e=>{if(compact.matches||e.button!==0||e.target.closest('button'))return;
   const r=el.getBoundingClientRect();move={x:e.clientX,y:e.clientY,rect:{x:r.x,y:r.y,w:r.width,h:collapsed?(rect?.h||440):r.height}};bar.setPointerCapture(e.pointerId);e.preventDefault();};
  bar.onpointermove=e=>{
   if(!move||!bar.hasPointerCapture(e.pointerId))return;
   const dx=e.clientX-move.x,dy=e.clientY-move.y,r=move.rect;
   const x=clamp(r.x+dx,8,innerWidth-r.w-8),y=clamp(r.y+dy,8,Math.max(8,innerHeight-(collapsed?48:r.h)-8));
   rect={...r,x,y};layoutWindow();
  };
  bar.onlostpointercapture=()=>{if(move){move=null;write('animation-rect',rect);}};
  applyFold();controls.append(el);
  if(el.showPopover){el.setAttribute('popover','manual');el.showPopover();}
  layoutWindow();
  el.onkeydown=e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.stopPropagation();close.click();}};
 }
 const columns=new ResizeObserver(()=>{sizeMonitor();sizeTimelineWidth();layoutWindow();});columns.observe(studio);new ResizeObserver(layoutWindow).observe(inspector);
 window.addEventListener('resize',()=>{resize(height);sizePanel();layoutWindow();});
 return {navigation,schedule,position,mountEditor,openPanel:()=>setPanel(true)};
}
