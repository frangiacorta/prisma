import {MAX_FINISH_REGIONS,MAX_BRUSH_POINTS,MAX_BRUSH_STROKES} from './finishing.js?v=33f427fd8a71';
import {bindDesktopMenu} from './desktop-menu.js?v=33f427fd8a71';

// Editor handles are DOM-only; exported pixels contain the effect, never its handles.
export function mountFinishingAreas({board,getState,getTab,remember,mark,renderControls,toast}){
 let editing=false,drawing=false,selected=null,drag=null,painting=false,stroke=null;
 const overlay=document.createElement('div');overlay.id='finish-areas';overlay.hidden=true;overlay.setAttribute('aria-label','Riquadri dei filtri');board.append(overlay);
 const brush=document.createElement('div');brush.id='finish-brush-board';brush.hidden=true;
 brush.innerHTML='<span class="finish-brush-cursor" aria-hidden="true" hidden></span><button type="button" class="finish-area-done">Fine pennello</button>';
 board.append(brush);
 const cursor=brush.firstElementChild;
 const controls=document.querySelector('#controls');
 const regions=()=>getState().finishRegions||[];
 const current=()=>regions().find(r=>r.id===selected);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const nextId=()=>Math.max(0,...regions().map(r=>r.id))+1;
 const fields={x:'Sinistra',y:'Alto',w:'Larghezza',h:'Altezza'};
 const sizing={x:'w',y:'h',w:'x',h:'y'};
 const minimum=key=>key==='w'||key==='h'?1:0;
 // Region coordinates are percentages of the frame. An edge follows its
 // opposite side, so resizing at 75% cannot grow past the last 25% of it.
 const maximum=(r,key)=>Math.max(minimum(key),Math.round((100-r[sizing[key]])*1e8)/1e8);
 function regionFields(r){
  return Object.entries(fields).map(([key,label])=>{
   const value=Number(r[key].toFixed(1)),min=minimum(key),max=maximum(r,key),bounds=`min="${min}" max="${max}" step=".1" value="${value}"`;
   return `<div><label for="region-number-${key}">${label} (%)</label><input id="region-number-${key}" type="number" data-region-key="${key}" ${bounds}><input type="range" aria-label="Riquadro · ${label} (%)" data-region-range="${key}" ${bounds} aria-valuetext="${value}%"></div>`;
  }).join('');
 }
 const strokes=()=>getState().finishBrushStrokes||[];
 function brushPanel(){
  return `<div class="finish-area-actions"><button type="button" id="finish-brush-edit" class="outline" aria-pressed="${painting}" ${strokes().length>=MAX_BRUSH_STROKES?'disabled':''}>${painting?'Chiudi pennello':'Dipingi sulla scena'}</button><button type="button" id="finish-brush-clear" class="quiet" ${strokes().length?'':'disabled'}>Cancella tratti</button></div><p class="help">Trascina per spostare l’immagine localmente. Raggio e forza valgono per il prossimo tratto. Con una penna, la pressione cambia raggio e forza. I tratti seguono l’inquadratura e si salvano con i filtri. Usa Annulla per rimuovere l’ultimo tratto.</p>`;
 }
 function panel(){
  if(!current())selected=regions()[0]?.id??null;
  const r=current();
  return `<p class="help">Disegna fino a ${MAX_FINISH_REGIONS} riquadri. Restano fermi nell’immagine durante il movimento della scena e si salvano nel preset.</p><div class="finish-area-actions"><button id="finish-area-add" class="outline" ${regions().length>=MAX_FINISH_REGIONS?'disabled':''}>+ Riquadro</button><button id="finish-area-draw" class="outline" ${regions().length>=MAX_FINISH_REGIONS?'disabled':''}>${drawing?'Annulla disegno':'Disegna sulla scena'}</button><button id="finish-area-edit" class="quiet" aria-pressed="${editing}">${editing?'Nascondi riquadri':'Modifica sulla scena'}</button></div><p class="help">${drawing?'Trascina su una zona libera della scena per disegnare.':'Trascina il riquadro per spostarlo, l’angolo per cambiarne la dimensione.'}</p><div class="finish-area-list">${regions().map((a,i)=>`<button data-region-select="${a.id}" class="${selected===a.id?'selected':''}" aria-pressed="${selected===a.id}">Riquadro ${i+1}</button>`).join('')}</div>${r?`<div class="finish-area-numbers">${regionFields(r)}</div><button id="finish-area-remove" class="quiet danger">Rimuovi riquadro selezionato</button>`:'<p class="help">Nessun riquadro: gli effetti limitati alle aree rimangono nascosti.</p>'}`;
 }
 function sync(){
  if(!current())selected=regions()[0]?.id??null;
  if(getTab()!=='photo')painting=false;
  brush.hidden=!painting;
  overlay.hidden=!(editing&&getTab()==='photo'&&getState().finishRegionsEnabled);
  overlay.classList.toggle('drawing',drawing);
  const focused=document.activeElement?.dataset?.region;
  overlay.innerHTML=regions().map((r,i)=>`<button type="button" class="finish-area-box ${r.id===selected?'selected':''}" data-region="${r.id}" aria-label="Sposta riquadro ${i+1}" style="left:${r.x}%;top:${r.y}%;width:${r.w}%;height:${r.h}%"><span class="finish-area-label">${i+1}</span><span class="finish-area-resize" data-resize="true" aria-hidden="true"></span></button>`).join('')+'<button type="button" class="finish-area-done" data-finish-done>Fine riquadri</button>';
  if(focused&&!drag)overlay.querySelector(`[data-region="${Number(focused)}"]`)?.focus({preventScroll:true});
  const r=current();
  if(r)for(const input of controls.querySelectorAll('[data-region-key],[data-region-range]')){
   const key=input.dataset.regionKey||input.dataset.regionRange,value=Number(r[key].toFixed(1));
   input.max=maximum(r,key);
   if(input.type==='range'||input!==document.activeElement)input.value=value;
   if(input.type==='range')input.setAttribute('aria-valuetext',value.toLocaleString('it-IT')+'%');
  }
 }
 function activate(){const s=getState();s.finishRegionsEnabled=true;s.finishEnabled=true;editing=true;}
 function focusRegion(fromBoard){
  const box=fromBoard&&!overlay.hidden?overlay.querySelector(`[data-region="${selected}"]`):null;
  (box||controls.querySelector(`[data-region-select="${selected}"]`)||controls.querySelector('#finish-area-add'))?.focus({preventScroll:true});
 }
 function changeRegion(r,label,change,fromBoard){
  remember(getState(),label);
  selected=r.id;drawing=false;
  change();
  mark();
  renderControls();
  focusRegion(fromBoard);
 }
 function removeRegion(r,fromBoard){
  const index=regions().indexOf(r);
  changeRegion(r,'Rimuovi riquadro',()=>{
   getState().finishRegions=regions().filter(item=>item!==r);
   selected=regions()[Math.min(index,regions().length-1)]?.id??null;
  },fromBoard);
 }
 function regionMenu(node){
  const anchor=node.closest('[data-region],[data-region-select]');
  const r=anchor&&regions().find(item=>item.id===Number(anchor.dataset.region??anchor.dataset.regionSelect));
  if(!r||drag||stroke)return;
  const fromBoard=overlay.contains(anchor);
  const update=(label,action)=>()=>changeRegion(r,label,action,fromBoard);
  const center=()=>({x:(100-r.w)/2,y:(100-r.h)/2});
  const offset=(v,limit)=>clamp(v+4<=limit?v+4:v-4,0,limit);
  return {anchor,label:'Riquadro '+(regions().indexOf(r)+1),items:[
   {label:'Modifica coordinate',action:()=>{
    selected=r.id;drawing=false;renderControls();
    const number=controls.querySelector('[data-region-key="x"]');
    for(let d=number?.closest('details');d;d=d.parentElement.closest('details'))d.open=true;
    number?.focus();number?.select();
   }},
   {label:'Centra nell’immagine',disabled:r.x===center().x&&r.y===center().y,action:update('Centra riquadro',()=>Object.assign(r,center()))},
   {label:'Estendi a tutta l’immagine',disabled:r.w===100&&r.h===100,action:update('Estendi riquadro',()=>Object.assign(r,{x:0,y:0,w:100,h:100}))},
   {label:'Duplica riquadro',disabled:regions().length>=MAX_FINISH_REGIONS,action:update('Duplica riquadro',()=>{
    selected=nextId();
    getState().finishRegions=[...regions(),{...r,id:selected,x:offset(r.x,100-r.w),y:offset(r.y,100-r.h)}];
   })},
   {label:'Rimuovi riquadro',action:()=>removeRegion(r,fromBoard)}
  ]};
 }
 bindDesktopMenu(overlay,regionMenu);
 bindDesktopMenu(controls,regionMenu);
 controls.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='finish-brush-edit'){
   painting=!painting;editing=drawing=false;renderControls();
   if(painting){board.scrollIntoView({block:'center',behavior:'smooth'});brush.querySelector('button').focus({preventScroll:true});}
   return;
  }
  if(b.id==='finish-brush-clear'){remember(getState(),'Cancella tratti');getState().finishBrushStrokes=[];mark();renderControls();return;}
  if(b.dataset.regionSelect||b.id.startsWith('finish-area-'))painting=false;
  if(b.dataset.regionSelect){selected=+b.dataset.regionSelect;editing=true;drawing=false;renderControls();return;}
  if(b.id==='finish-area-add'){
   if(regions().length>=MAX_FINISH_REGIONS)return;remember();activate();const s=getState();selected=nextId();s.finishRegions=[...regions(),{id:selected,x:25,y:25,w:40,h:40}];if(s.finishRegionMosaic&&!s.finishGlyph&&!s.finishEdge&&!s.finishGlitch&&!s.finishRgb)s.finishMosaic=true;drawing=false;mark();renderControls();
  }
  if(b.id==='finish-area-draw'){if(!drawing&&regions().length>=MAX_FINISH_REGIONS)return;remember();activate();drawing=!drawing;mark();renderControls();if(drawing)toast('Trascina sulla scena per disegnare il riquadro');}
  if(b.id==='finish-area-edit'){if(!editing&&!getState().finishRegionsEnabled){remember();getState().finishRegionsEnabled=true;mark();}editing=!editing;drawing=false;renderControls();}
  if(b.id==='finish-area-remove'&&current())removeRegion(current(),false);
 });
 let activeField=null;
 controls.addEventListener('input',e=>{
  const input=e.target,key=input.dataset.regionKey||input.dataset.regionRange,r=current();
  if(!key||!r||!Number.isFinite(input.valueAsNumber))return;
  const next=clamp(Math.round(input.valueAsNumber*10)/10,minimum(key),maximum(r,key));
  if(next===r[key])return;
  if(activeField!==input){remember(getState(),'Riquadro · '+fields[key]);activeField=input;}
  r[key]=next;mark();
 });
 function commitField(e){
  const input=e.target,key=input.dataset.regionKey||input.dataset.regionRange,r=current();
  if(!key||!r)return;
  input.value=Number(r[key].toFixed(1));activeField=null;sync();
 }
 controls.addEventListener('change',commitField);
 controls.addEventListener('focusout',commitField);
 const point=e=>{const b=overlay.getBoundingClientRect();return {x:clamp((e.clientX-b.left)/b.width*100,0,100),y:clamp((e.clientY-b.top)/b.height*100,0,100)};};
 overlay.addEventListener('click',e=>{if(e.target.closest('[data-finish-done]')){editing=false;drawing=false;renderControls();}});
 overlay.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag||e.target.closest('[data-finish-done]'))return;const box=e.target.closest('[data-region]');if(!drawing&&!box)return;
  e.preventDefault();e.stopPropagation();const before=structuredClone(getState()),p=point(e);overlay.setPointerCapture(e.pointerId);
  if(drawing){if(regions().length>=MAX_FINISH_REGIONS)return;selected=nextId();getState().finishRegions=[...regions(),{id:selected,x:Math.min(99,p.x),y:Math.min(99,p.y),w:1,h:1}];if(getState().finishRegionMosaic&&!getState().finishGlyph&&!getState().finishEdge&&!getState().finishGlitch&&!getState().finishRgb)getState().finishMosaic=true;}
  else selected=+box.dataset.region;
  drag={pointer:e.pointerId,p,origin:{...current()},before,kind:drawing?'draw':e.target.closest('[data-resize]')?'resize':'move'};mark();
 });
 overlay.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;e.preventDefault();const p=point(e),r=current(),o=drag.origin;if(!r)return;
  if(drag.kind==='draw'){r.x=Math.min(99,Math.min(drag.p.x,p.x));r.y=Math.min(99,Math.min(drag.p.y,p.y));r.w=clamp(Math.abs(p.x-drag.p.x),1,100-r.x);r.h=clamp(Math.abs(p.y-drag.p.y),1,100-r.y);}
  if(drag.kind==='move'){r.x=clamp(o.x+p.x-drag.p.x,0,100-r.w);r.y=clamp(o.y+p.y-drag.p.y,0,100-r.h);}
  if(drag.kind==='resize'){r.w=clamp(o.w+p.x-drag.p.x,1,100-r.x);r.h=clamp(o.h+p.y-drag.p.y,1,100-r.y);}mark();
 });
 function end(e,cancel=false){if(!drag||drag.pointer!==e.pointerId)return;if(cancel){getState().finishRegions=drag.before.finishRegions;getState().finishMosaic=drag.before.finishMosaic;}else remember(drag.before);drag=null;drawing=false;if(overlay.hasPointerCapture(e.pointerId))overlay.releasePointerCapture(e.pointerId);mark();renderControls();}
 overlay.addEventListener('pointerup',e=>end(e));overlay.addEventListener('pointercancel',e=>end(e,true));
 overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){if(drag)end({pointerId:drag.pointer},true);editing=false;drawing=false;renderControls();}if(e.target.dataset.region)selected=+e.target.dataset.region;const r=current();if(!r||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();remember();const step=e.shiftKey?5:1;r.x=clamp(r.x+(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0),0,100-r.w);r.y=clamp(r.y+(e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0),0,100-r.h);mark();});
 function brushPoint(event){
  const rect=brush.getBoundingClientRect(),x=clamp((event.clientX-rect.left)/rect.width,0,1),y=clamp((event.clientY-rect.top)/rect.height,0,1);
  const pressure=event.pointerType==='pen'?event.pressure:1;
  const diameter=2*Math.min(rect.width,rect.height)*getState().finishBrushRadius*(.45+.55*pressure);
  Object.assign(cursor.style,{width:`${diameter}px`,height:`${diameter}px`,left:`${100*x}%`,top:`${100*y}%`});
  cursor.hidden=false;return [x,y,pressure];
 }
 brush.addEventListener('pointerdown',event=>{
  if(event.button!==0||event.target.closest('button')||stroke||strokes().length>=MAX_BRUSH_STROKES)return;
  event.preventDefault();const state=getState();brush.setPointerCapture(event.pointerId);
  stroke={pointer:event.pointerId,state,before:structuredClone(state),id:strokes().length,points:[brushPoint(event)]};
 });
 brush.addEventListener('pointermove',event=>{
  if(event.target.closest('button')){cursor.hidden=true;return;}
  const next=brushPoint(event);
  if(event.pointerId!==stroke?.pointer||stroke.state!==getState())return;
  const last=stroke.points.at(-1);
  if(Math.hypot(next[0]-last[0],next[1]-last[1])<.0025)return;
  if(stroke.points.length>=MAX_BRUSH_POINTS){
   const first=stroke.points[0];stroke.points=[first,...stroke.points.filter((_,i)=>i%2===1)];
  }
  stroke.points.push(next);
  const s=stroke.state;
  s.finishFeedback=true;s.finishEnabled=true;s.finishCompare=false;
  s.finishBrushStrokes=[...strokes().slice(0,stroke.id),{radius:s.finishBrushRadius,strength:s.finishBrushStrength,points:stroke.points.slice()}];
  mark(false);
 });
 function endStroke(pointer,cancel=false){
  if(stroke?.pointer!==pointer)return;
  const finished=stroke;stroke=null;cursor.hidden=true;
  if(brush.hasPointerCapture(pointer))brush.releasePointerCapture(pointer);
  if(finished.state!==getState()||strokes().length===finished.id)return;
  if(cancel){const {finishFeedback,finishEnabled,finishCompare,finishBrushStrokes}=finished.before;Object.assign(finished.state,{finishFeedback,finishEnabled,finishCompare,finishBrushStrokes});}
  else remember(finished.before,'Pennello liquido');
  if(strokes().length>=MAX_BRUSH_STROKES)painting=false;
  mark(!cancel);renderControls();
 }
 brush.addEventListener('pointerup',event=>endStroke(event.pointerId));
 brush.addEventListener('pointercancel',event=>endStroke(event.pointerId,true));
 brush.addEventListener('lostpointercapture',event=>endStroke(event.pointerId,true));
 brush.addEventListener('pointerleave',()=>{cursor.hidden=true;});
 function closeBrush(){if(stroke)endStroke(stroke.pointer,true);painting=false;cursor.hidden=true;renderControls();controls.querySelector('#finish-brush-edit')?.focus({preventScroll:true});}
 brush.querySelector('button').addEventListener('click',closeBrush);
 document.addEventListener('keydown',event=>{if(painting&&event.key==='Escape')closeBrush();});
 return {panel,brushPanel,sync};
}
