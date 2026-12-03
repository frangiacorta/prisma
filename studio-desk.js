import {trackSampler,tracePath} from './modulation-view.js?v=3e3ea735a644';
import {GROUPS} from './model.js?v=3e3ea735a644';

const svgNS='http://www.w3.org/2000/svg';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('prisma-desk-'+key))??fallback;}catch{return fallback;}};
const write=(key,value)=>{try{localStorage.setItem('prisma-desk-'+key,JSON.stringify(value));}catch{}};
const number=value=>value.toLocaleString('it-IT',{maximumFractionDigits:2});
function button(name,action){
 const el=document.createElement('button');el.type='button';el.textContent=name;el.onclick=action;return el;
}
const icons={shape:'shape',material:'material',color:'palette',light:'sun',background:'background',photo:'sliders',motion:'motion',fields:'move',library:'frame'};

export function mountDesk({getState,showTab,openTrack,seek,getPosition,icon}){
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
 panelClose.title='Chiudi pannello';panelClose.setAttribute('aria-label',panelClose.title);head.append(panelClose);
 const monitorLink=button('Anteprima',()=>window.scrollTo({top:0,behavior:'instant'}));monitorLink.className='desk-monitor-link';panelClose.before(monitorLink);
 const reopen=button('Pannelli',()=>setPanel(true));reopen.id='desk-reopen';toolbar.append(reopen);
 const subslot=document.createElement('div');subslot.className='desk-subtabs';head.after(subslot);
 subslot.onclick=e=>{const el=e.target.closest('[data-tab]');if(el)showTab(el.dataset.tab);};
 function setPanel(on){
  workspace.classList.toggle('desk-panel-closed',!on);reopen.hidden=on;
  if(!on)reopen.focus({preventScroll:true});
 }
 function navigation(){
  const active=tabs.querySelector('[aria-pressed=true]');
  navLabel.textContent=tabs.querySelector('.nav-subtabs [aria-pressed=true]')?.textContent||active?.textContent||'Parametri';
  for(const el of tabs.querySelectorAll('.nav-group,.library-entry')){
   const label=el.dataset.tab==='library'?'Libreria':el.textContent;
   el.innerHTML=icon(icons[el.dataset.tab]);el.append(document.createTextNode(label));
  }
  const subs=tabs.querySelector('.nav-subtabs');subslot.replaceChildren(...(subs?[subs]:[]));
 }
 tabs.addEventListener('click',()=>setPanel(true),true);
 tabs.addEventListener('click',e=>{if(compact.matches&&e.target.closest('[data-tab]'))requestAnimationFrame(()=>{
  const top=window.scrollY+inspector.getBoundingClientRect().top-tabs.getBoundingClientRect().height;
  window.scrollTo({top,behavior:'instant'});
 });},true);
 const monitorGrip=document.createElement('div');
 monitorGrip.className='monitor-grip';monitorGrip.tabIndex=0;
 monitorGrip.setAttribute('role','separator');monitorGrip.setAttribute('aria-orientation','horizontal');
 monitorGrip.setAttribute('aria-label','Altezza anteprima');monitorGrip.title='Trascina per ridimensionare l’anteprima. Doppio tocco per adattarla.';
 let monitorHeight=read('monitor-height',0),startHeight=null;
 function sizeMonitor(wanted,save){
  monitorHeight=wanted?clamp(Math.round(wanted),95,Math.max(95,innerHeight*.65)):0;
  if(monitorHeight)stage.style.setProperty('--desk-mobile-preview',monitorHeight+'px');else stage.style.removeProperty('--desk-mobile-preview');
  monitorGrip.setAttribute('aria-valuemin','95');monitorGrip.setAttribute('aria-valuemax',String(Math.round(innerHeight*.65)));
  monitorGrip.setAttribute('aria-valuenow',String(Math.round(monitorHeight||stage.clientHeight)));if(save)write('monitor-height',monitorHeight);
 }
 monitorGrip.onpointerdown=e=>{if(e.button!==0)return;startHeight={y:e.clientY,h:stage.clientHeight};monitorGrip.setPointerCapture(e.pointerId);};
 monitorGrip.onpointermove=e=>{if(startHeight)sizeMonitor(startHeight.h+e.clientY-startHeight.y,false);};
 monitorGrip.onlostpointercapture=()=>{if(startHeight){startHeight=null;sizeMonitor(monitorHeight,true);}};
 monitorGrip.onkeydown=e=>{if(['ArrowUp','ArrowDown','Home'].includes(e.key)){e.preventDefault();sizeMonitor(e.key==='Home'?0:stage.clientHeight+(e.key==='ArrowUp'?-16:16),true);}};
 monitorGrip.ondblclick=()=>sizeMonitor(0,true);
 const rack=document.createElement('section');rack.id='desk-timeline';rack.setAttribute('aria-label','Timeline delle animazioni');
 rack.innerHTML='<div class="desk-divider" tabindex="0" role="separator" aria-label="Altezza della timeline" aria-orientation="horizontal"></div><header class="rack-head"><button type="button" class="rack-toggle" aria-controls="rack-body"></button><span class="rack-count"></span><button type="button" class="rack-add">+ Traccia</button></header><div id="rack-body"><div class="rack-ruler"><span>Parametro</span><div class="rack-time" role="slider" tabindex="0" aria-label="Posizione sulla timeline" aria-valuemin="0"></div></div><div class="rack-lanes"></div></div>';
 const assistant=studio.querySelector('.description-bar');
 // Scene tools above the image, transport and automation below it.
 toolbar.after(actions.querySelector('.random-bar'));stage.after(monitorGrip,foot,actions,rack,assistant);sizeMonitor(monitorHeight,false);
 const toggle=rack.querySelector('.rack-toggle'),count=rack.querySelector('.rack-count'),content=rack.querySelector('#rack-body');
 const ruler=rack.querySelector('.rack-time'),lanes=rack.querySelector('.rack-lanes'),divider=rack.querySelector('.desk-divider');
 const mobileDefault=compact.matches;
 let opened=read(mobileDefault?'mobile-timeline':'timeline',!mobileDefault),height=read('timeline-height',204);
 let previousTracks='',previousDuration=0,frame=0,lastPosition=null;
 function resize(h,save=false){
  height=clamp(Math.round(h),100,Math.max(100,Math.min(510,innerHeight*.56)));
  rack.style.setProperty('--rack-height',height+'px');
  divider.setAttribute('aria-valuemin','100');divider.setAttribute('aria-valuemax',String(Math.round(Math.min(510,innerHeight*.56))));divider.setAttribute('aria-valuenow',String(height));if(save)write('timeline-height',height);
 }
 function fold(on,save=true){
  opened=on;content.hidden=!on;toggle.setAttribute('aria-expanded',String(on));divider.hidden=!on;
  toggle.innerHTML=icon('motion')+'Timeline <span aria-hidden="true">'+(on?'⌄':'›')+'</span>';
  if(save)write(compact.matches?'mobile-timeline':'timeline',on);
  if(on){previousTracks='';schedule();}
 }
 toggle.onclick=()=>fold(!opened);
 rack.querySelector('.rack-add').onclick=()=>{
  setPanel(true);showTab('motion');const add=controls.querySelector('#add-animation');if(!add)return;
  for(let p=add.closest('details');p;p=p.parentElement.closest('details'))p.open=true;
  add.scrollIntoView({block:'nearest'});add.focus({preventScroll:true});
  try{add.showPicker?.();}catch{}
 };
 let drag=null;
 divider.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();drag={y:e.clientY,h:height};divider.setPointerCapture(e.pointerId);};
 divider.onpointermove=e=>{if(drag)resize(drag.h+drag.y-e.clientY);};
 divider.onlostpointercapture=()=>{if(drag){drag=null;resize(height,true);}};
 divider.onkeydown=e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();resize(height+(e.key==='ArrowUp'?16:-16),true);}};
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
  const tracks=Object.entries(state.motions||{}).filter(([,t])=>t.enabled).map(([k,t])=>['motions.'+k,t,state[k]]);
  for(const light of state.lights||[])for(const kind of ['orbit','pulse'])if(light[kind]?.enabled)tracks.push(['lights.'+light.id+'.'+kind,light[kind],light.power]);
  count.textContent=tracks.length===1?'1 traccia':tracks.length+' tracce';
  if(!opened)return;
  if(duration!==previousDuration){
   previousDuration=duration;ruler.replaceChildren();ruler.setAttribute('aria-valuemax',String(duration));
   for(let i=0;i<5;i++){const tick=document.createElement('span');tick.textContent=number(duration*i/4)+' s';ruler.append(tick);}
  }
  const signature=JSON.stringify([tracks,duration,state.motionPeriod,state.keepMotionSpeed,state.perfectLoop,state.duration,state.motion,state.engine,state.petalCollision]);
  if(signature!==previousTracks){
   previousTracks=signature;const position=lanes.scrollTop,fragment=document.createDocumentFragment();
   for(const [path,track] of tracks){
    const sampler=trackSampler(state,path);if(!sampler)continue;
    const key=path.split('.').at(-1),lightTrack=path.startsWith('lights.');
    const title=lightTrack?'Luce '+path.split('.')[1]+' · '+sampler.label:sampler.label;
    const b=button('',()=>openTrack(path,title));b.dataset.lane=path;b.className='rack-lane';b.title='Modifica '+title;
    const label=document.createElement('span');label.className='rack-name';label.textContent=title;
    const strip=document.createElement('span');strip.className='rack-strip';
    const graph=document.createElementNS(svgNS,'svg');graph.setAttribute('viewBox','0 0 640 25');graph.setAttribute('preserveAspectRatio','none');graph.setAttribute('aria-hidden','true');
    const wave=document.createElementNS(svgNS,'path');
    wave.setAttribute('d',tracePath(sampler,{width:640,height:22,samples:120}).d);graph.append(wave);strip.append(graph);
    b.dataset.kind=lightTrack?'light':track.mode||'wave';
    const group=Object.keys(GROUPS).find(name=>GROUPS[name].includes(key));if(group)b.dataset.group=group;
    b.append(label,strip);fragment.append(b);
   }
   if(!fragment.childNodes.length){const empty=document.createElement('p');empty.className='rack-empty';empty.textContent='Nessuna traccia. Scegli un parametro con + Traccia.';fragment.append(empty);}
   lanes.replaceChildren(fragment);lanes.scrollTop=position;
  }
  lastPosition=null;position();
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(paint);}
 compact.addEventListener('change',()=>{fold(read(compact.matches?'mobile-timeline':'timeline',!compact.matches),false);layoutWindow();});
 resize(height);fold(opened,false);navigation();setPanel(true);
 // On desktop, keep the editor and its event handlers inside the inspector DOM.
 // The popover top layer releases it from scrolling and clipping ancestors.
 let popup=null,collapsed=false,rect=read('animation-rect',null),move=null;
 function layoutWindow(){
  if(!popup?.isConnected)return;
  if(compact.matches){popup.style.removeProperty('--win-x');popup.style.removeProperty('--win-y');return;}
  const s=stage.getBoundingClientRect(),width=clamp(rect?.w||Math.min(600,s.width*.87),Math.min(340,innerWidth-16),innerWidth-16);
  const x=clamp(rect?.x??s.left+14,8,innerWidth-width-8),y=clamp(rect?.y??Math.max(72,s.bottom-120),8,Math.max(8,innerHeight-(collapsed?50:Math.min(410,innerHeight*.6))));
  popup.style.setProperty('--win-w',width+'px');popup.style.setProperty('--win-x',x+'px');popup.style.setProperty('--win-y',y+'px');
  popup.style.setProperty('--win-h',clamp(rect?.h||440,175,innerHeight-y-8)+'px');
 }
 function mountEditor(el,request){
  const old=popup;popup=el;if(!old||old.dataset.track!==request.path)collapsed=false;
  el.dataset.track=request.path;el.classList.add('desk-editor');el.setAttribute('role','dialog');
  const bar=el.querySelector('.dialog-head'),title=bar.querySelector('h2');
  const aria='desk-editor-title';title.id=aria;el.setAttribute('aria-labelledby',aria);
  const prefix=document.createElement('small');prefix.textContent='AUTOMAZIONE';title.prepend(prefix);
  const minimize=button('',()=>{collapsed=!collapsed;applyFold();layoutWindow();});minimize.className='desk-fold';bar.querySelector('button').before(minimize);
  const close=bar.lastElementChild;close.title='Chiudi automazione';
  function applyFold(){el.classList.toggle('desk-minimized',collapsed);minimize.textContent=collapsed?'▢':'−';minimize.setAttribute('aria-expanded',String(!collapsed));minimize.setAttribute('aria-label',collapsed?'Espandi automazione':'Riduci automazione');minimize.title=minimize.getAttribute('aria-label');}
  const grip=document.createElement('div');grip.className='desk-window-grip';grip.title='Ridimensiona finestra';el.append(grip);
  function handle(target,resizeWindow){
   target.onpointerdown=e=>{if(compact.matches||e.button!==0||e.target.closest('button'))return;
    const r=el.getBoundingClientRect();move={x:e.clientX,y:e.clientY,rect:{x:r.x,y:r.y,w:r.width,h:collapsed?(rect?.h||440):r.height}};target.setPointerCapture(e.pointerId);e.preventDefault();};
   target.onpointermove=e=>{if(!move||!target.hasPointerCapture(e.pointerId))return;const dx=e.clientX-move.x,dy=e.clientY-move.y,r=move.rect;
    rect=resizeWindow?{...r,w:r.w+dx,h:r.h+dy}:{...r,x:r.x+dx,y:r.y+dy};layoutWindow();};
   target.onlostpointercapture=()=>{if(move){move=null;write('animation-rect',rect);}};
  }
  handle(bar,false);handle(grip,true);applyFold();controls.append(el);
  if(el.showPopover){el.setAttribute('popover','manual');el.showPopover();}
  layoutWindow();
  el.onkeydown=e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.stopPropagation();close.click();}};
 }
 window.addEventListener('resize',()=>{resize(height);sizeMonitor(monitorHeight,false);layoutWindow();});
 return {navigation,schedule,position,mountEditor,openPanel:()=>setPanel(true)};
}
