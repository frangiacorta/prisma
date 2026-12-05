import {bindDesktopMenu} from './desktop-menu.js?v=a8c3f75b2dfe';
import {parameterRow,fieldRaw,syncField} from './parameter-fields.js?v=a8c3f75b2dfe';
import {supportsManualFields as usesParticleSurface} from './living-composition.js?v=a8c3f75b2dfe';
import {MAX_FORCE_PATHS,MAX_PATH_KNOTS,PATH_META,pathValue,newForcePath,samplePath,ellipseKnots} from './particle-paths.js?v=a8c3f75b2dfe';
import {screenToForce,forceToScreen} from './particle-forces.js?v=a8c3f75b2dfe';

// Locate the hit along the very spline used for the rendered overlay. Nearest
// straight knot-to-knot chords can select a different branch on a sharp turn.
function nodeInsertion(path,point,knot){
 const samples=samplePath(path,512);
 if(path.closed)samples.push(samples[0]);
 if(samples.length<2)return null;
 const squared=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
 function nearest(q,start=0,end=samples.length-1){
  let best=start,distance=Infinity;
  for(let i=start;i<=end;i++){
   const d=squared(q,samples[i]);
   if(d<distance){best=i;distance=d;}
  }
  return best;
 }
 const stops=[0],last=samples.length-1,count=path.points.length;
 for(let i=1;i<count;i++){
  const end=last-(count-1-i)-(path.closed?1:0);
  stops.push(!path.closed&&i===count-1?last:nearest(path.points[i],stops[i-1]+1,end));
 }
 if(path.closed)stops.push(last);
 if(knot!==null){
  const segment=Math.min(knot,stops.length-2);
  return {index:segment+1,point:{...samples[Math.round((stops[segment]+stops[segment+1])/2)]}};
 }
 const hit=point?nearest(point):Math.floor(last/2);
 let segment=stops.findIndex((_,i)=>i>0&&hit<=stops[i])-1;
 if(segment<0)segment=stops.length-2;
 return {index:segment+1,point:point||{...samples[hit]}};
}

export function mountParticlePaths({canvas,board,getState,getMode,setMode,remember,mark,renderControls,showTab,toast,undo,canUndo}){
 const overlay=document.querySelector('#guide-handles'),controls=document.querySelector('#controls');
 let selected=null,kind='free',drag=null,redraw=false,before=null,recorded=false,paintKey='';
 const active=()=>usesParticleSurface(getState())&&['guide','avoid'].includes(getMode());
 const paths=()=>getState().forcePaths||[];
 const current=()=>paths().find(p=>p.id===selected);
 const pointer=(e,z=0)=>{const r=canvas.getBoundingClientRect();return screenToForce((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,r.width/r.height,z,getState());};
 function draftPoints(){if(!drag?.drawing)return [];const a=drag.points[0],b=drag.points.at(-1);return kind==='ellipse'?ellipseKnots(a,b):kind==='line'?[a,b]:drag.points;}
 function sync(){
  for(const k of ['guide','avoid'])document.querySelector('#'+k+'-tool').hidden=!usesParticleSurface(getState());
  overlay.toggleAttribute('hidden',!active());canvas.classList.toggle('drawing-guide',active());
  if(!paths().some(p=>p.id===selected))selected=paths()[0]?.id??null;
  if(!active())return;
  const w=board.clientWidth,h=board.clientHeight,state=getState(),key=JSON.stringify([paths(),selected,w,h,state.engine,state.grainSource,state.pLiving,state.lensDistortion,drag?.drawing?draftPoints():null]);if(paintKey===key)return;paintKey=key;
  overlay.setAttribute('viewBox',`0 0 ${w} ${h}`);
  const screen=(q,z)=>{const p=forceToScreen({...q,z},w/h,getState());return {x:p.x*w,y:p.y*h};};
  const svgLine=(ps,z,closed)=>ps.map((q,i)=>{const p=screen(q,z);return `${i?'L':'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`;}).join(' ')+(closed?' Z':'');
  overlay.innerHTML=paths().map(p=>{
   const d=svgLine(samplePath(p),p.z,p.closed),sel=p.id===selected;
   return `<g class="guide-shape ${p.mode==='avoid'?'avoid':''} ${sel?'selected':''} ${p.enabled?'':'disabled'}"><path class="guide-hit" data-guide-id="${p.id}" d="${d}" tabindex="0" role="button" aria-label="Trascina percorso ${p.id}"/><path class="guide-line" d="${d}"/>${sel?p.points.map((q,i)=>{const a=screen(q,p.z);return `<circle class="guide-knot" data-guide-id="${p.id}" data-guide-knot="${i}" cx="${a.x}" cy="${a.y}" r="5" tabindex="0" role="button" aria-label="Nodo ${i+1} del percorso ${p.id}"/>`;}).join(''):''}</g>`;
  }).join('')+(drag?.drawing?`<path class="guide-draft ${getMode()==='avoid'?'avoid':''}" d="${svgLine(draftPoints(),drag.z,kind==='ellipse')}"/>`:'');
 }
 function syncInputs(){const p=current();if(!p)return;for(const key of Object.keys(PATH_META))for(const el of controls.querySelectorAll(`[data-guide-param="${key}"],[data-guide-number="${key}"]`)){syncField(el,p[key]);}}
 const cancel=()=>{drag=null;paintKey='';sync();};
 canvas.addEventListener('pointerdown',e=>{
  if(!active()||e.button!==0||drag)return;e.preventDefault();e.stopImmediatePropagation();
  if(paths().length>=MAX_FORCE_PATHS&&!redraw){toast('Fino a 4 percorsi: ridisegna o rimuovi quello selezionato.');return;}
  const z=redraw&&current()?current().z:0;drag={drawing:true,id:e.pointerId,z,points:[pointer(e,z)],startX:e.clientX,startY:e.clientY};canvas.setPointerCapture(e.pointerId);sync();
 },true);
 overlay.addEventListener('pointerdown',e=>{
  const el=e.target.closest('[data-guide-id]');if(!el||drag||e.button>0)return;e.preventDefault();e.stopPropagation();
  selected=+el.dataset.guideId;const p=current();remember();drag={drawing:false,id:e.pointerId,start:pointer(e,p.z),points:structuredClone(p.points),knot:el.hasAttribute('data-guide-knot')?+el.dataset.guideKnot:null};
  overlay.setPointerCapture(e.pointerId);renderControls();sync();
 });
 function openCurve(p){
  p.closed=false;
  if(p.mode==='contain')p.mode='avoid';
 }
 function removeKnot(p,knot){
  if(p.points.length<=2)return false;
  p.points.splice(knot,1);
  if(p.closed&&p.points.length<3)openCurve(p);
  return true;
 }
 function guideMenu(target,event){
  const anchor=target.closest('[data-guide-id],[data-guide-pick]');
  if(!anchor||drag)return;
  const p=paths().find(q=>q.id===Number(anchor.dataset.guideId||anchor.dataset.guidePick));
  if(!p)return;
  const knot=anchor.hasAttribute('data-guide-knot')?Number(anchor.dataset.guideKnot):null;
  const mouse=overlay.contains(anchor)&&event.type==='contextmenu'&&(event.clientX!==0||event.clientY!==0);
  const location=mouse?pointer(event,p.z):null;
  if(location){location.x=Math.max(-12,Math.min(12,location.x));location.y=Math.max(-12,Math.min(12,location.y));}
  const canInsert=p.points.length<MAX_PATH_KNOTS,insert=canInsert?nodeInsertion(p,location,knot):null;
  const change=(label,action,disabled=false)=>({
   label,disabled,action:()=>{
    if(!paths().includes(p))return;
    remember(getState(),label);selected=p.id;action();
    mark();renderControls();sync();
   }
  });
  const body=[
   change(knot===null?(mouse?'Inserisci nodo qui':'Inserisci nodo a metà curva'):(knot===p.points.length-1&&!p.closed?'Inserisci nodo prima':'Inserisci nodo dopo'),()=>{
    p.points.splice(insert.index,0,insert.point);
   },!insert)
  ];
  if(knot!==null)body.push(change(p.closed&&p.points.length===3?'Rimuovi nodo e apri il percorso':'Rimuovi nodo',()=>removeKnot(p,knot),p.points.length<=2));
  body.push({...change(p.closed?'Apri percorso':'Chiudi percorso',()=>{if(p.closed)openCurve(p);else p.closed=true;},!p.closed&&p.points.length<3),separatorBefore:true,icon:'guide'});
  if(p.mode==='follow')body.push(change('Inverti verso di percorrenza',()=>{p.direction=p.direction===-1?1:-1;}));
  body.push(change(p.mode==='avoid'?'Attira lungo il percorso':'Respingi dal percorso',()=>{p.mode=p.mode==='avoid'?'follow':'avoid';setMode(p.mode==='avoid'?'avoid':'guide');}),
   change(p.enabled?'Disattiva percorso':'Attiva percorso',()=>{p.enabled=!p.enabled;}),
   {...change('Elimina percorso',()=>{getState().forcePaths=paths().filter(q=>q!==p);redraw=false;}),separatorBefore:true});
  if(undo)body.push({label:'Annulla',icon:'undo',shortcut:'Ctrl+Z',disabled:canUndo?!canUndo():false,action:undo});
  return {anchor,items:body,label:knot===null?'Percorso '+p.id:'Nodo '+(knot+1)+' del percorso '+p.id};
 }
 const unbindOverlay=bindDesktopMenu(overlay,guideMenu),unbindList=bindDesktopMenu(controls,guideMenu);
 function move(e){
  if(!drag||drag.id!==e.pointerId)return;e.preventDefault();e.stopImmediatePropagation();
  if(drag.drawing){const q=pointer(e,drag.z),last=drag.points.at(-1),r=canvas.getBoundingClientRect(),threshold=3/r.height*(7.5-drag.z)/1.3;
   if(Math.hypot(q.x-last.x,q.y-last.y)>=threshold&&drag.points.length<4096)drag.points.push(q);sync();return;
  }
  const p=current();if(!p)return;const q=pointer(e,p.z),dx=q.x-drag.start.x,dy=q.y-drag.start.y;
  p.points=drag.points.map((point,i)=>drag.knot===null||i===drag.knot?{x:Math.max(-12,Math.min(12,point.x+dx)),y:Math.max(-12,Math.min(12,point.y+dy))}:{...point});mark();
 }
 function end(e){
  if(!drag||drag.id!==e.pointerId)return;e.stopImmediatePropagation();
  if(!drag.drawing){drag=null;return;}
  const span=Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY);
  if(span<8&&kind!=='free'||drag.points.length<2){cancel();toast('Trascina sulla scena per disegnare un percorso.');return;}
  let points=draftPoints(),closed=kind==='ellipse';
  if(kind==='free'&&points.length>4){const r=canvas.getBoundingClientRect(),limit=16/r.height*(7.5-drag.z)/1.3;closed=Math.hypot(points[0].x-points.at(-1).x,points[0].y-points.at(-1).y)<limit;if(closed)points.pop();}
  const p=newForcePath(getState(),points,getMode()==='avoid'?'avoid':'follow',closed);
  if(p){remember();if(getState().engine!=='particles')getState().renderVersion=2;if(redraw&&current())Object.assign(current(),{points:p.points,closed:p.closed});else{p.z=drag.z;getState().forcePaths=[...paths(),p];selected=p.id;}redraw=false;drag=null;mark();renderControls();toast('Percorso salvato · regola forza, raggio e profondità.');}else cancel();
 }
 for(const el of [canvas,overlay]){el.addEventListener('pointermove',move,true);el.addEventListener('pointerup',end,true);for(const type of ['pointercancel','lostpointercapture'])el.addEventListener(type,e=>{if(drag?.id===e.pointerId)cancel();},true);}
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drag?.drawing){e.preventDefault();cancel();}});
 overlay.addEventListener('keydown',e=>{
  const el=e.target.closest('[data-guide-id]');if(!el)return;selected=+el.dataset.guideId;const p=current();
  if(['Delete','Backspace'].includes(e.key)){
   e.preventDefault();e.stopPropagation();
   const knot=el.hasAttribute('data-guide-knot')?Number(el.dataset.guideKnot):null;
   if(knot!==null&&p.points.length<=2)return;
   remember(getState(),knot!==null?'Rimuovi nodo':'Elimina percorso');
   if(knot!==null)removeKnot(p,knot);else getState().forcePaths=paths().filter(q=>q.id!==selected);
   mark();renderControls();sync();overlay.querySelector('[data-guide-id="'+selected+'"]')?.focus({preventScroll:true});
  }
  else if(e.key.startsWith('Arrow')){e.preventDefault();e.stopPropagation();remember();const k=['ArrowLeft','ArrowRight'].includes(e.key)?'x':'y',v=['ArrowRight','ArrowUp'].includes(e.key)?.06:-.06,index=el.hasAttribute('data-guide-knot')?+el.dataset.guideKnot:null;
   p.points.forEach((q,i)=>{if(index===null||index===i)q[k]=Math.max(-12,Math.min(12,q[k]+v));});mark();overlay.querySelector(`[data-guide-id="${p.id}"]${index===null?'.guide-hit':`[data-guide-knot="${index}"]`}`)?.focus();
  }
 });
 const isInput=el=>el.matches('[data-guide-param],[data-guide-number],[data-guide-flag],[data-guide-select]');
 for(const type of ['pointerdown','focusin'])controls.addEventListener(type,e=>{if(isInput(e.target)&&!before){before=structuredClone(getState());recorded=false;}});
 controls.addEventListener('focusout',e=>{if(isInput(e.target)){before=null;recorded=false;}});
 controls.addEventListener('input',e=>{const el=e.target,key=el.dataset.guideParam||el.dataset.guideNumber;if(!PATH_META[key]||!current()||el.value===''||!Number.isFinite(+el.value))return;if(!recorded){remember(before||getState());recorded=true;}current()[key]=pathValue(key,fieldRaw(el));mark();syncInputs();});
 controls.addEventListener('change',e=>{
  const el=e.target;if(el.id==='guide-kind'){kind=el.value;redraw=false;return;}if(!isInput(el)||!current())return;
  if(el.dataset.guideFlag||el.dataset.guideSelect){remember(before||getState());if(el.dataset.guideFlag)current()[el.dataset.guideFlag]=el.checked;else current()[el.dataset.guideSelect]=el.dataset.guideSelect==='direction'?Number(el.value):el.value;if(current().mode==='contain'&&!current().closed)current().mode='avoid';mark();renderControls();}
  const numericKey=el.dataset.guideParam||el.dataset.guideNumber;if(numericKey)syncField(el,current()[numericKey],true);before=null;recorded=false;syncInputs();
 });
 controls.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;before=null;recorded=false;
  if(b.dataset.guideTool){activate(b.dataset.guideTool);return;}
  if(b.dataset.guidePower&&current()){remember();Object.assign(current(),{mode:b.dataset.guidePower,strength:3,release:0});if(current().mode==='follow')current().adherence=1;if(current().mode==='contain')Object.assign(current(),{closed:true,coverage:100});setMode(current().mode==='avoid'?'avoid':'guide');mark();renderControls();sync();return;}
  if(b.dataset.guidePick){selected=+b.dataset.guidePick;setMode(current().mode==='avoid'?'avoid':'guide');renderControls();sync();return;}
  if(b.hasAttribute('data-guide-redraw')){redraw=true;setMode(current().mode==='avoid'?'avoid':'guide');toast('Disegna sulla scena per sostituire il percorso selezionato.');return;}
  if(b.hasAttribute('data-guide-remove')||b.hasAttribute('data-guide-clear')){remember();getState().forcePaths=b.hasAttribute('data-guide-clear')?[]:paths().filter(p=>p.id!==selected);redraw=false;mark();renderControls();}
 });
 function activate(mode){redraw=false;setMode(mode);showTab('fields');const group=document.getElementById('guide-controls');if(group){group.open=true;group.scrollIntoView({block:'nearest'});}}
 function guideSlider(path,key){return parameterRow({key:'path.'+key,meta:PATH_META[key],value:path[key],id:'guide-'+key,rangeAttr:'data-guide-param="'+key+'"',numberAttr:'data-guide-number="'+key+'"'});}
 function panel(){
  if(getState().engine!=='particles'&&!(getState().pLiving>0))return solidPanel();
  const p=current()||paths()[0];
  const slider=key=>guideSlider(p,key);
  return `<section class="control-section" id="guide-controls"><h2 class="section-title">TRACCIATI 3D · ${paths().length}/${MAX_FORCE_PATHS}</h2><div class="force-actions"><button class="outline ${getMode()==='guide'?'selected':''}" data-guide-tool="guide">∿+ Segui</button><button class="outline ${getMode()==='avoid'?'selected':''}" data-guide-tool="avoid">∿− Evita</button></div><label class="field">Disegna<select id="guide-kind">${[['free','Mano libera'],['ellipse','Cerchio / ellisse'],['line','Linea']].map(([v,n])=>`<option value="${v}" ${kind===v?'selected':''}>${n}</option>`).join('')}</select></label><p class="help">Trascina sulla scena per disegnare. Trascina la curva per spostarla o i nodi per piegarla. Orbita usa il rettangolo del tuo gesto.</p><div class="force-list">${paths().map(q=>`<button class="force-chip ${q===p?'selected':''}" data-guide-pick="${q.id}" aria-label="Seleziona percorso ${q.id}">${q.mode==='contain'?'□':q.mode==='avoid'?'∿−':'∿+'} ${q.id}${q.enabled?'':' · spento'}</button>`).join('')}</div>${p?`<label class="check"><input type="checkbox" data-guide-flag="enabled" ${p.enabled?'checked':''}>Percorso ${p.id} attivo</label><label class="field">Comportamento<select data-guide-select="mode"><option value="follow" ${p.mode==='follow'?'selected':''}>Segui · attira e accompagna</option><option value="avoid" ${p.mode==='avoid'?'selected':''}>Evita · respinge dalla linea</option>${p.closed?`<option value="contain" ${p.mode==='contain'?'selected':''}>Contieni nel perimetro</option>`:''}</select></label><div class="force-actions"><button class="outline" data-guide-power="follow">∿++ Aggancio forte</button><button class="outline" data-guide-power="avoid">∿−− Barriera</button>${p.closed?'<button class="outline" data-guide-power="contain">Contieni tutte</button>':''}</div>${['coverage','strength',...(p.mode==='contain'?[]:['radius'])].map(slider).join('')}<p class="help" role="status">${p.coverage<100?`${100-p.coverage}% delle particelle resta libero, anche a forza massima.`:'Tutte le particelle coinvolte.'}${p.mode==='contain'?' Contieni limita il perimetro visto sulla scena a tutte le profondità. Forza 3 e Tempo libero 0 chiudono il bordo, anche per granelli grandi e fili.':''}</p><p class="help">La percentuale seleziona un gruppo stabile: usa 100% per tutte le particelle. Segui a forza 3 aggancia il gruppo anche fuori dal raggio; Aderenza 1 elimina il moto libero e Distanza di satellite regola lo scostamento. Evita a forza 3 vieta il tubo lungo la curva: il raggio ne è lo spessore. Aggancio forte e Barriera azzerano Tempo libero e conservano la percentuale. Contieni tutte imposta anche la partecipazione al 100%.</p>${p.mode==='follow'?slider('adherence')+`<details class="control-details"><summary>Satelliti e movimento lungo la curva</summary>${['orbitRadius','orbitTurns','cycles','phase'].map(slider).join('')}<label class="field">Verso<select data-guide-select="direction"><option value="1" ${p.direction===1?'selected':''}>Avanti</option><option value="-1" ${p.direction===-1?'selected':''}>Indietro</option></select></label><p class="help">Distanza 0 segue il centro; aumentala per avvolgere il percorso in 3D. Le linee aperte hanno un ritorno morbido.</p></details>`:''}<details class="control-details"><summary>Uscita, rientro e profondità</summary>${['release','softness',...(p.mode!=='follow'?['cycles','phase']:[]),'z'].map(slider).join('')}<p class="help">Tempo libero 0 = influenza continua; 100 = sempre libera. I rientri sono sfalsati e morbidi. Profondità sposta il piano della curva nella scena.</p></details><label class="check"><input type="checkbox" data-guide-flag="closed" ${p.closed?'checked':''} ${p.points.length<3?'disabled':''}>Chiudi il percorso</label><div class="force-actions"><button class="quiet" data-guide-redraw>Ridisegna</button><button class="quiet danger" data-guide-remove>Rimuovi</button></div><button class="quiet full" data-guide-clear>Rimuovi tutti i percorsi</button>`:''}<p class="help">Le barriere hanno precedenza sugli agganci. Fra più agganci massimi vale il primo percorso del gruppo selezionato. Orbite e linee sono campi 3D, regolabili in profondità. Percorsi, punti, fibre e colori si salvano nello stesso preset. Le guide restano fuori dai video esportati.</p></section>`;
 }
 function solidPanel(){
  const p=current()||paths()[0];
  const control=key=>guideSlider(p,key);
  return `<section class="control-section" id="guide-controls"><h2 class="section-title">TRACCIATI 3D · ${paths().length}/${MAX_FORCE_PATHS}</h2><div class="force-actions"><button class="outline" data-guide-tool="guide">Attira sulla curva</button><button class="outline" data-guide-tool="avoid">Respingi dalla curva</button></div><label class="field">Disegna<select id="guide-kind">${[['free','Mano libera'],['ellipse','Cerchio / ellisse'],['line','Linea']].map(([v,n])=>`<option value="${v}" ${kind===v?'selected':''}>${n}</option>`).join('')}</select></label><p class="help">Trascina sulla forma per disegnare. Sposta la curva o i suoi nodi per modificare la deformazione.</p><div class="force-list">${paths().map(q=>`<button class="force-chip ${q===p?'selected':''}" data-guide-pick="${q.id}">${q.mode==='avoid'?'−':'+'} ${q.id}</button>`).join('')}</div>${p?`<label class="check"><input type="checkbox" data-guide-flag="enabled" ${p.enabled?'checked':''}>Percorso attivo</label><label class="field">Effetto sulla forma<select data-guide-select="mode"><option value="follow" ${p.mode==='follow'?'selected':''}>Attrazione</option><option value="avoid" ${p.mode==='avoid'?'selected':''}>Repulsione</option></select></label>${['strength','radius','z'].map(control).join('')}<div class="force-actions"><button class="outline" data-guide-power="follow">Attrazione massima</button><button class="outline" data-guide-power="avoid">Barriera completa</button></div><label class="check"><input type="checkbox" data-guide-flag="closed" ${p.closed?'checked':''} ${p.points.length<3?'disabled':''}>Chiudi la curva</label><div class="force-actions"><button class="quiet" data-guide-redraw>Ridisegna</button><button class="quiet" data-guide-remove>Rimuovi</button><button class="quiet" data-guide-clear>Rimuovi tutti</button></div>`:''}<p class="help">Il raggio definisce un tubo 3D lungo la curva. Attrazione tira la superficie verso la curva; repulsione la allontana. A forza 3 la barriera svuota tutto il tubo. Regola Profondità per raggiungere la superficie visibile. I campi rimangono fermi nella scena mentre la forma si muove; si salvano nel preset e agiscono anche nell’export. I segni delle guide non vengono esportati.</p></section>`;
 }
 return {sync,panel,activate,get dragging(){return !!drag;},dispose(){unbindOverlay();unbindList();}};
}
