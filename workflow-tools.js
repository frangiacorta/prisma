import {trackSeconds} from './animation-clock.js?v=8ebd98b0900c';
import {organizeWorkspace} from './workspace-layout.js?v=8ebd98b0900c';
import {mountPresetLibrary} from './preset-library.js?v=8ebd98b0900c';
import {newCreation,material} from './creative-model.js?v=8ebd98b0900c';
import {addHelp} from './inspector-ui.js?v=8ebd98b0900c';
import {META} from './model.js?v=8ebd98b0900c';
import {EXTRA_BASE,newLight} from './studio-model.js?v=8ebd98b0900c';
import {bindDesktopMenu} from './desktop-menu.js?v=8ebd98b0900c';
import {automationEditor} from './automation-editor.js?v=8ebd98b0900c';
import {isMotionAngle,motionParameterRange} from './motion-keyframes.js?v=8ebd98b0900c';
import {oscillatorView,sequenceLength,sequencePoints,sequenceView,trackSampler} from './modulation-view.js?v=8ebd98b0900c';
import {pathValue} from './panels.js?v=8ebd98b0900c';
import {CONTROL_NAMES,EXPERT_KEYS} from './control-vocabulary.js?v=8ebd98b0900c';
import {animationMarkup,motionGroups,composePanel,WORK_TABS} from './workflow-panels.js?v=8ebd98b0900c';
import {createParameterShelf} from './inspector-shelf.js?v=8ebd98b0900c';
import {installParameterActions} from './inspector-actions.js?v=8ebd98b0900c';
import {mountParameterRoutes,canRouteParameter} from './parameter-route-editor.js?v=8ebd98b0900c';
import {mountImageGraphEditor} from './image-graph-editor.js?v=8ebd98b0900c';
import {mountSpatialSlice} from './spatial-field-panel.js?v=8ebd98b0900c';
const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const put=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
export function mountWorkflowTools(api){
 const {getState,showTab,renderControls,toast,remember,mark,adopt,getSnapshot}=api;
 const root=document.getElementById('controls'),head=document.querySelector('.inspector-head');
 const sectionHome=document.querySelector('.inspector-tools'),sectionButtons=[document.getElementById('sections-open'),document.getElementById('sections-close')];
 const presets=document.getElementById('presets'),presetHome=presets.parentElement;let thumbnailObserver=null;const materialThumbs=new Map();document.body.classList.add('unified-library');
 const shelf=createParameterShelf({root,getState,getTab:api.getTab,showTab,openTrack:(path,label)=>openEditor({path,label}),revealControl,get,put,getRange:api.controlMeta,
  setValue:(key,value)=>{remember(undefined,'Modifica parametro');if(key.includes('.'))api.setNested(key,value);else api.setValue(key,value);renderControls();},
  edit:(change,label)=>{remember(undefined,label);change(getState());api.syncMasterStates();mark();renderControls();}});
 root.addEventListener('prisma-related',event=>shelf.go(event.detail));
 let routeEditor,graphEditor,spatialPlayhead;
 const graphView={open:false,id:'scene',op:'blur',mod:null};
 const parameterActions=installParameterActions({root,getTab:api.getTab,getState,shelf,remember,mark,
  routeAvailable:key=>canRouteParameter(getState(),key),
  connectParameter:key=>{showTab('motion');routeEditor?.compose({source:key});}
 });
 let popup=null,popupRequest=null,popupAdvanced=false,curveEditor=null;
 const savedLevel=get('prisma-control-level','expert');
 let level=['simple','complete','expert'].includes(savedLevel)?savedLevel:'expert',lastAction='Modifica',comparison=null;
 const mode=document.createElement('select');mode.id='control-level';mode.setAttribute('aria-label','Livello dei controlli');mode.innerHTML='<option value="simple">Essenziali</option><option value="complete">Avanzati</option><option value="expert">Esperto</option>';mode.value=level;head.append(mode);mode.onchange=()=>{level=mode.value;put('prisma-control-level',level);renderControls();};
 const status=document.createElement('span');status.id='session-save-status';status.setAttribute('role','status');status.textContent='Sessione locale';document.querySelector('.inspector-footer').replaceChildren(status);
 const button=(id,label,fn)=>{const b=document.createElement('button');b.type='button';b.id=id;b.className='quiet';b.textContent=label;b.onclick=()=>{tools.open=false;return fn();};return b;};
 const tools=document.createElement('details');tools.className='workflow-menu';tools.innerHTML='<summary aria-label="Aiuto e strumenti">?</summary>';const content=document.createElement('div');content.className='workflow-menu-body';tools.append(content);document.querySelector('.header-actions').append(tools);tools.addEventListener('toggle',()=>{if(!tools.open)return;const r=tools.querySelector('summary').getBoundingClientRect(),height=content.getBoundingClientRect().height;content.style.left=Math.max(8,Math.min(innerWidth-236,r.left))+'px';content.style.top=Math.max(8,Math.min(innerHeight-height-8,r.bottom+6))+'px';});document.addEventListener('pointerdown',e=>{if(!tools.contains(e.target))tools.open=false;});window.addEventListener('resize',()=>tools.open=false);
 const dialog=(id,title)=>{const d=document.createElement('dialog');d.id=id;d.className='small-dialog';const h=document.createElement('form');h.method='dialog';h.className='dialog-head';h.innerHTML='<h2>'+title+'</h2><button aria-label="Chiudi">×</button>';d.append(h);const body=document.createElement('div');body.className='dialog-body';d.append(body);document.body.append(d);return {d,body};};
 const log=dialog('history-dialog','Cronologia');
 function showHistory(){log.body.replaceChildren();if(!api.history.length)log.body.textContent='Nessuna modifica da annullare.';for(let i=api.history.length-1;i>=Math.max(0,api.history.length-20);i--){const entry=api.history[i],b=button('',entry.label||'Modifica',()=>{const n=api.history.length-i;for(let j=0;j<n;j++)api.undo();log.d.close();});b.className='outline full';b.title='Torna a prima di questa modifica e annulla le successive';log.body.append(b);}log.d.showModal();}
 content.append(button('history-open','Cronologia',showHistory));
 const compare=dialog('comparison-dialog','Confronto A / B');compare.d.classList.add('comparison-dialog');
 async function compareAB(){if(!comparison){toast('Prima conserva una versione A.');return;}const current=getSnapshot();compare.body.replaceChildren();compare.d.showModal();const views=document.createElement('div');views.className='comparison-views';compare.body.append(views);for(const [label,snapshot] of [['A · conservata',comparison],['B · attuale',current]]){const card=document.createElement('figure');card.innerHTML='<figcaption>'+label+'</figcaption>';views.append(card);const image=document.createElement('img');image.alt=label;card.append(image);try{const url=await api.thumbnail(snapshot.state,snapshot.phase,snapshot.ratio,()=>!compare.d.open,600);if(!compare.d.open)return;if(url)image.src=url;}catch{image.alt='Anteprima non disponibile';}const b=button('',label.startsWith('A')?'Usa A':'Mantieni B',()=>{if(label.startsWith('A')){remember(undefined,'Ripristina versione A');adopt(structuredClone(snapshot.state),snapshot.name,snapshot);}compare.d.close();});card.append(b);}}
 content.append(button('compare-pin','Conserva versione A',()=>{comparison=getSnapshot();put('prisma-comparison-a',comparison);toast('Versione A conservata nel browser');}),button('compare-open','Confronta A / B',compareAB));comparison=get('prisma-comparison-a',null);const compareActions=document.createElement('span');compareActions.className='compare-actions';compareActions.append(document.getElementById('compare-pin'),document.getElementById('compare-open'));document.querySelector('.random-bar').append(compareActions);document.getElementById('compare-pin').textContent='Conserva A';document.getElementById('compare-open').textContent='A / B';
 const keyboard=dialog('shortcut-dialog','Scorciatoie');keyboard.body.innerHTML='<p>Spazio: riproduci / pausa<br>Ctrl o ⌘ Z: annulla<br>Maiusc + Ctrl o ⌘ Z: ripeti<br>R: variazione casuale<br>V: opzioni di variazione<br>F: schermo intero<br>1–8: schede principali<br>?: questo elenco</p>';
 content.append(button('shortcuts-open','Scorciatoie',()=>keyboard.d.showModal()));
 try{localStorage.removeItem('prisma-start-guide-seen');}catch{}
 document.getElementById('reset').textContent='Ricomincia';document.getElementById('random-settings').textContent='Variazione…';
 document.querySelector('#similar-dialog h2')?.replaceChildren(document.createTextNode('Varianti della creazione'));
 document.getElementById('expand-preview').hidden=true;document.getElementById('fullscreen').className='quiet';document.getElementById('fullscreen').textContent='Schermo intero';
 document.querySelector('.canvas-tools .scene-interactions > summary').textContent='Interazione';
 document.addEventListener('keydown',e=>{if(document.body.classList.contains('pg-open'))return;if(e.target.matches('input,select,textarea')||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();if(/^[1-8]$/.test(k)){e.preventDefault();showTab(WORK_TABS[Number(k)-1][0]);}else if(k==='r')document.getElementById('randomize').click();else if(k==='v')document.getElementById('random-settings').click();else if(k==='f')document.getElementById('fullscreen').click();else if(k==='?')keyboard.d.showModal();});
 organizeWorkspace();
 // Keep the editable seed beside the repeat option, including when a compact
 // desktop toolbar hides the Variants menu. The dedicated seed editor has its
 // own temporary placement and rollback in app.js.
 const randomDialog=document.getElementById('random-dialog');
 function placeRandomSeed(){
  if(randomDialog.hasAttribute('data-seed-editor'))return;
  const field=document.getElementById('seed').closest('.seed');
  if(randomDialog.open)document.getElementById('scene-seed-help').before(field);
  else document.getElementById('workspace-variants').append(field);
 }
 randomDialog.addEventListener('toggle',placeRandomSeed);
 const compact=matchMedia('(max-width:700px)'),header=document.querySelector('.header-actions');
 const mobileButtons=['play','undo','redo','wallpaper-guide','performance-open'].map(id=>document.getElementById(id)).filter(Boolean);
 const moodboard=document.querySelector('.moodboard-link');if(moodboard)mobileButtons.push(moodboard);
 const homes=new Map(mobileButtons.map(el=>{const anchor=document.createComment('Toolbar control');el.before(anchor);return [el,anchor];}));
 const moved=document.createElement('div');moved.className='compact-menu-actions';content.prepend(moved);
 const arrange=()=>{tools.open=false;for(const [el,anchor] of homes){if(compact.matches){if(el.id==='play')header.prepend(el);else moved.append(el);}else if(el.id==='wallpaper-guide'&&matchMedia('(min-width:901px)').matches&&document.querySelector('.desk-view-guide'))document.querySelector('.desk-view-guide').append(el);else anchor.after(el);}moved.hidden=!compact.matches;};
 arrange();compact.addEventListener('change',arrange);
 requestAnimationFrame(()=>{const el=document.getElementById('playground-open');if(el){const anchor=document.createComment('Playground');el.before(anchor);homes.set(el,anchor);arrange();}});
 function closeEditor(){popupRequest=null;popupAdvanced=false;curveEditor?.dispose();curveEditor=null;popup?.close?.();popup?.remove();popup=null;}
 function removeTrack(path,label){
  const [scope,id,kind]=path.split('.'),state=getState();
  const light=scope==='lights'&&['orbit','pulse'].includes(kind)?state.lights.find(item=>String(item.id)===id):null;
  // A Fluoddity key (ultra.motions.<control>) is an optional curve: it goes back to nothing.
  const colony=scope==='ultra'&&id==='motions';
  const owner=colony?state.ultra?.motions:scope==='motions'&&!kind?state.motions:light;
  const key=light||colony?kind:id;
  if(!owner||!Object.hasOwn(owner,key))return;
  const initial=light?newLight(light.id)[kind]:colony?{}:EXTRA_BASE.motions[key];
  if(!initial)return;
  remember(undefined,'Elimina traccia · '+label);
  if(popupRequest?.path===path)closeEditor();
  owner[key]={...initial,enabled:false};
  api.syncMasterStates();mark();renderControls();
 }
 bindDesktopMenu(root,target=>{
  const link=target.closest('.animation-link[data-animate-path]');if(!link)return null;
  const path=link.dataset.animatePath,track=pathValue(getState(),path);
  if(!track?.enabled&&!track?.inTimeline&&!track?.points?.length)return null;
  const label=link.dataset.animationLabel||trackSampler(getState(),path)?.label||link.textContent;
  return {anchor:link,label,items:[
   {label:'Apri automazione',action:()=>openEditor({path,label})},
   {label:'Elimina traccia',action:()=>removeTrack(path,label)}
  ]};
 });
 function initializeCurve(track){track.clock='loop';track.mode='points';track.points=[{at:0,offset:0},{at:.5,offset:0}];}
 function activateEditor(path,label){
  const checkbox=popup?.querySelector('[data-path-check$=".enabled"]');
  if(!checkbox||checkbox.checked)return;
  remember(undefined,label);
  const key=path.split('.').at(-1),colony=path.startsWith('ultra.motions.');
  // The first key of a Fluoddity control creates its curve beside the simulation.
  if(colony)(getState().ultra.motions??={})[key]??={};
  const track=pathValue(getState(),path);
  if((colony||motionParameterRange(key,META))&&!(track.points?.length>1)&&track.mode!=='cycle'){
   initializeCurve(track);track.enabled=true;api.syncMasterStates();api.setPlaying(false);mark();renderControls();return;
  }
  checkbox.checked=true;checkbox.dispatchEvent(new Event('change',{bubbles:true}));
 }
 function openEditor(request){
  curveEditor?.dispose();curveEditor=null;
  popup?.remove();popup=null;popupRequest=request;
  const inline=!!request.path;
  const d=document.createElement(inline?'section':'dialog');if(inline)d.classList.add('parameter-animation');d.id='animation-editor';d.classList.add('animation-editor');d.setAttribute('aria-label','Regola il parametro');const header=document.createElement('div');header.className='dialog-head';const title=document.createElement('h2'),close=button('','×',closeEditor);close.setAttribute('aria-label','Chiudi editor');header.append(title,close);const body=document.createElement('div');body.className='dialog-body';d.append(header,body);
  const raw=api.rawPanelMarkup;
  if(request.path){
   // A Fluoddity key has no panel of its own: its editor is the switch and the curve.
   const colony=/^ultra\.motions\.\w+$/.test(request.path),sampler=colony?trackSampler(getState(),request.path):null;
   if(colony)request.base=sampler?.base;
   const source=document.createElement('div');source.innerHTML=colony?(getState().ultra?'<details><label class="check"><input type="checkbox" data-path-check="'+request.path+'.enabled"'+(pathValue(getState(),request.path)?.enabled?' checked':'')+'>Attivo</label></details>':''):animationMarkup(request.path,raw);const track=source.firstElementChild;if(!track){popupRequest=null;if(!colony)toast('Questo movimento è sospeso dai vincoli della forma.');return;}
   title.textContent=CONTROL_NAMES[request.path.split('.')[1]]||request.label||track.querySelector('summary')?.textContent||sampler?.label||'Animazione';
   const key=request.path.split('.').at(-1);
   const range=sampler?.range||motionParameterRange(key,META);
   const pointTrack=pathValue(getState(),request.path);
   const pointsActive=colony?!!sampler:pointTrack?.mode==='points'&&pointTrack.points?.length>1;
   const stepsActive=pointsActive&&!colony&&sequenceLength(pointTrack)&&request.pointView!=='curve';
   const advanced=document.createElement('details');advanced.className='animation-advanced';advanced.innerHTML='<summary>Regola andamento e fase</summary>';advanced.open=popupAdvanced;
   for(const e of [...track.querySelectorAll('input:not(.number),select')]){
    const path=e.dataset.path||e.dataset.pathCheck||e.dataset.pathSelect;if(!path)continue;const row=e.closest('.param,.field,.check');if(!row)continue;
    if(pointsActive&&!/\.(enabled|mode|axis|clock)$/.test(path))continue;
    if(path.endsWith('.curve'))continue;
    const basic=/\.(enabled|mode|axis|clock|amplitude|cycles)$/.test(path);(basic?body:advanced).append(row);
    if(path.endsWith('.clock')){
     e.removeAttribute('data-path-select');
     e.disabled=Boolean(stepsActive);
     const summary=document.createElement('p');summary.className='help clock-summary';summary.setAttribute('aria-live','polite');
     const describe=()=>{
      const s=getState(),seconds=trackSeconds(s,pointTrack),length=s.duration/(s.speed||1),count=length/seconds;
      const fmt=n=>n.toLocaleString('it-IT',{maximumFractionDigits:2});
      const turns=pointTrack.mode==='cycle'&&isMotionAngle(key);
      const n=turns?count*pointTrack.amplitude/360:count;
      summary.textContent=fmt(n)+(turns?(n===1?' giro':' giri'):(n===1?' ciclo':' cicli'))+' in '+fmt(length)+' s'+(turns?' · '+fmt(n*360*pointTrack.direction)+'°':'')+' · '+fmt(seconds)+' s per ciclo';
      for(const option of e.options)option.textContent=option.value==='motion'?'Mantieni la velocità':'Distribuisci sul video';
     };
     row.after(summary);describe();body.addEventListener('input',()=>queueMicrotask(describe));
     e.title=stepsActive?'La sequenza si distribuisce sull’intero loop.':'Sul loop mantiene il numero di ripetizioni. A velocità costante mantiene la durata del movimento.';
     e.onchange=()=>{
      remember(undefined,'Riferimento temporale');
      pointTrack.clock=e.value;
      mark();renderControls();
     };
    }
    if(path.endsWith('.mode')){
     for(const n of row.childNodes)if(n.nodeType===3)n.textContent='Tipo di automazione';
     for(const o of e.options)o.textContent=o.value==='points'?'Curva libera':o.value==='wave'?'Oscillatore LFO':isMotionAngle(key)?'Giro continuo':'Scorrimento continuo';
     if(range){
      e.add(new Option('Sequenza a passi','steps'));if(stepsActive)e.value='steps';
      e.removeAttribute('data-path-select');
      e.setAttribute('aria-label','Tipo di automazione');
      e.onchange=()=>{
       remember(undefined,'Stile del movimento');
       if(e.value==='steps'){
        const n=sequenceLength(pointTrack);
        if(!n){const points=sequencePoints(getState(),request.path,8);pointTrack.points=points;}
        pointTrack.clock='loop';pointTrack.mode='points';request.pointView='steps';
       }else{
        if(e.value==='points'&&!(pointTrack.points?.length>1))initializeCurve(pointTrack);
        pointTrack.mode=e.value;request.pointView='curve';
       }
       mark();renderControls();
      };
     }
    }
   }
   const trackApi={...api,removeTrack:()=>removeTrack(request.path,title.textContent)};
   if(stepsActive)curveEditor=sequenceView(request.path,pointTrack,trackApi);
   else if(pointsActive)curveEditor=automationEditor(key,pointTrack,range,trackApi,trackSampler(getState(),request.path).base,request.pointAt);
   else if(range)curveEditor=oscillatorView(request.path,trackApi);
   if(curveEditor)body.append(curveEditor.box);
   if(request.focusPoint&&curveEditor?.focusValue){delete request.focusPoint;const editor=curveEditor;queueMicrotask(()=>{if(editor.box.isConnected)editor.focusValue();});}
   if(advanced.querySelector('input,select'))body.append(advanced);advanced.addEventListener('toggle',()=>popupAdvanced=advanced.open);
  }else if(request.group!==undefined){const group=motionGroups(raw)[request.group];if(!group)return;title.textContent=group.querySelector('summary').textContent;group.querySelector('summary').remove();body.append(...group.childNodes);for(const details of body.querySelectorAll('details'))details.open=false;
  }else if(request.omitted){title.textContent='Altri parametri modificati';for(const item of root.omittedControls||[])if(item.changed){const b=button('',item.label,()=>openEditor({key:item.key,expert:item.expert,label:item.label,markup:item.html}));b.className='animation-link';body.append(b);}
  }else{title.textContent=request.label||'Parametro';const current=document.createElement('div');current.innerHTML=composePanel(api.getTab(),raw,getState());const value=request.key?current.querySelector('[data-param="'+request.key+'"]'):null;body.innerHTML=value?.closest('.param')?.outerHTML||request.markup||'';const note=document.createElement('p');note.className='help';note.textContent='Questo controllo appartiene ai livelli avanzati. Il valore resta nel preset anche in Essenziali.';body.prepend(note);const higher=button('','Mostra in '+(request.expert?'Esperto':'Avanzati'),()=>{closeEditor();mode.value=request.expert?'expert':'complete';mode.dispatchEvent(new Event('change'));const el=root.querySelector('[data-param="'+request.key+'"]');if(el){let d=el.closest('details');while(d){d.open=true;d=d.parentElement.closest('details');}el.scrollIntoView({block:'center'});}});body.append(higher);}
  if(level!=='expert'&&request.group!==undefined)for(const e of body.querySelectorAll('[data-param]'))if(EXPERT_KEYS.has(e.dataset.param)||/Seed$|Contact|Collision|Octaves/.test(e.dataset.param))e.closest('.param')?.remove();
  addHelp(body);
  popup=d;if(inline){api.mountAutomation(d,request);return;}
  root.append(d);d.addEventListener('cancel',()=>{popupRequest=null;popupAdvanced=false;});d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeEditor();}});d.showModal();
 }
 function revealControl(entry){
  const source=document.createElement('div');source.innerHTML=composePanel(entry.tab,api.rawPanelMarkup,getState());const el=source.querySelector(entry.selector);if(!el)return false;
  const row=el.closest('.param,.field,.check,.color-field')||el;openEditor({key:el.dataset.param,expert:EXPERT_KEYS.has(el.dataset.param),label:entry.label,markup:row.outerHTML});return true;
 }
 root.addEventListener('input',e=>{
  if(e.target.dataset.path||e.target.dataset.numberPath)curveEditor?.refresh?.();
 });
 root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.animatePath){
  if(popupRequest?.path===b.dataset.animatePath){closeEditor();return;}
  const path=b.dataset.animatePath;
  openEditor({path,label:b.dataset.animationLabel});
  activateEditor(path,b.dataset.animationLabel||b.textContent);
 }if(b.dataset.animationGroup!==undefined)openEditor({group:Number(b.dataset.animationGroup)});if(b.dataset.revealOmitted){const item=(root.omittedControls||[]).find(r=>r.key===b.dataset.revealOmitted);if(item)openEditor({key:item.key,expert:item.expert,label:item.label,markup:item.html});}if(b.dataset.openLibrary){closeEditor();showTab('library');root.querySelector(`[data-library-category="${b.dataset.openLibrary}"]`)?.setAttribute('open','');}if(b.id==='library-saved')api.showGallery(true,'saved');});
 // Panels are serialized and rebuilt, so bind only to the live controls.
 root.addEventListener('input',event=>{
  const search=event.target;
  if(!search.matches('.track-filter')||search.oninput)return;
  const add=search.parentElement.querySelector('#add-animation');if(!add)return;
 const options=[...add.options].slice(1),fold=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const pool=[...add.childNodes].map(n=>n.cloneNode(true));
 search.oninput=()=>{
  const query=fold(search.value.trim());
  if(!query){add.replaceChildren(...pool.map(n=>n.cloneNode(true)));return;}
  const rank=o=>fold(o.label)===query?0:fold(o.label).startsWith(query)?1:2;
  const found=options.filter(o=>query.split(/ +/).every(t=>fold(o.label+' '+o.value+' '+(o.parentElement?.label||'')).includes(t))).sort((a,b)=>rank(a)-rank(b)||a.label.length-b.label.length);
  add.replaceChildren(new Option(found.length?found.length+' risultati':'Nessun parametro',''),...found.map(o=>o.cloneNode(true)));

 };
 search.onkeydown=e=>{
  if(e.key==='Enter'||e.key==='ArrowDown'){
   e.preventDefault();e.stopPropagation();
   if(e.key==='Enter'&&search.value.trim()&&add.options.length>1){add.selectedIndex=1;add.dispatchEvent(new Event('change',{bubbles:true}));}
   else add.focus();
  }
 };
  search.oninput();
 });
 root.addEventListener('change',e=>{
  if(e.target.id==='add-animation' &&e.target.value){
   const path=e.target.value;openEditor({path});activateEditor(path,'Nuova animazione');
  }
  if(e.target.dataset.layerToggle){const key={links:'pLinks',trails:'pTrailCount',skin:'pLiving'}[e.target.dataset.layerToggle],s=getState();remember(undefined,'Attiva o disattiva '+e.target.dataset.layerToggle);s.layerMemory??={};if(!e.target.checked){s.layerMemory[key]=s[key];s[key]=0;}else{s[key]=s.layerMemory[key]||{pLinks:.5,pTrailCount:700,pLiving:3}[key];if(key==='pLiving'&&!s.pSkin)s.pSkin=1;}const kind=e.target.dataset.layerToggle,on=e.target.checked;mark();renderControls();const layer=root.querySelector('#layer-'+kind);if(layer)layer.open=on;}
 });
 root.addEventListener('click',e=>{if(e.target.matches('[data-layer-toggle]'))e.stopPropagation();else if(e.target.closest('[data-layer-off=true] > summary'))e.preventDefault();});
 let numericDrag=null;
 root.addEventListener('pointerdown',e=>{const input=e.target;if(e.pointerType==='mouse'&&e.button===0&&input.matches('input.number[data-number]')&&Number.isFinite(input.valueAsNumber))numericDrag={input,id:e.pointerId,x:e.clientX,value:input.valueAsNumber,active:false};});
 root.addEventListener('pointermove',e=>{
  const d=numericDrag;if(!d||e.pointerId!==d.id||!(e.buttons&1))return;
  const distance=e.clientX-d.x;if(!d.active&&Math.abs(distance)<6)return;
  if(!d.active){d.active=true;d.input.setPointerCapture(e.pointerId);d.input.classList.add('number-dragging');}
  const step=Number(d.input.step),increment=Math.trunc(distance/(e.altKey?16:4))*(e.shiftKey?10:1);
  const value=Math.min(+d.input.max,Math.max(+d.input.min,+((d.value+step*increment).toFixed(7))));
  if(d.input.valueAsNumber!==value){d.input.value=value;d.input.dispatchEvent(new Event('input',{bubbles:true}));}
  e.preventDefault();
 });
 const endNumberDrag=e=>{const d=numericDrag;if(!d||e.pointerId!==d.id)return;numericDrag=null;if(d.active){d.input.classList.remove('number-dragging');if(d.input.valueAsNumber!==d.value)d.input.dispatchEvent(new Event('change',{bubbles:true}));}};
 document.addEventListener('pointerup',endNumberDrag);
 document.addEventListener('pointercancel',endNumberDrag);
 document.getElementById('random-settings').addEventListener('click',()=>{const box=document.getElementById('parameter-locks')||document.createElement('details');box.id='parameter-locks';box.innerHTML='<summary>Valori da conservare</summary>';const seen=new Set();for(const [tab] of WORK_TABS.filter(([t])=>t!=='library')){const d=document.createElement('div');d.innerHTML=composePanel(tab,api.rawPanelMarkup,getState());for(const input of d.querySelectorAll('[data-param]')){const key=input.dataset.param;if(seen.has(key))continue;seen.add(key);const label=document.createElement('label');label.className='check';const check=document.createElement('input');check.type='checkbox';check.checked=(getState().controlLocks||[]).includes(key);label.append(check,input.closest('.param').querySelector('label').textContent);check.onchange=()=>{remember(undefined,'Blocco parametro');const keys=new Set(getState().controlLocks||[]);check.checked?keys.add(key):keys.delete(key);getState().controlLocks=[...keys];mark(false);};box.append(label);}}document.querySelector('#random-dialog .dialog-body').append(box);});
 document.addEventListener('pointerdown',e=>{const target=e.target.closest('.param,.check,.field,button');if(target)lastAction=(target.querySelector('label')?.textContent||target.getAttribute('aria-label')||target.textContent||'Modifica').replace(/\s+/g,' ').trim().slice(0,90);},true);
 function decorate(panel){
  spatialPlayhead=api.getTab()==='shape'?mountSpatialSlice(panel,api):null;
  routeEditor=mountParameterRoutes(panel.querySelector('#parameter-routes'),api);
  if(api.getTab()==='photo')graphEditor=mountImageGraphEditor(panel,api,graphView);
  placeRandomSeed();
  const actions=panel.querySelector('.section-visibility');if(actions)actions.append(...sectionButtons);
  const overview=panel.querySelector('.inspector-overview');
  if(overview){shelf.attach(overview);panel.refreshParameterShelf=shelf.refresh;}
  parameterActions.decorate();
  if(api.getTab()==='library'&&!panel.classList.contains('has-selection')){
   panel.querySelector('#complete-presets-slot')?.append(presets);
   thumbnailObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;const card=entry.target;thumbnailObserver?.unobserve(card);const id=card.dataset.material;const img=document.createElement('img');img.className='library-thumb';img.alt='';card.prepend(img);if(materialThumbs.has(id)){img.src=materialThumbs.get(id);continue;}const state=newCreation();material(state,Number(id));api.thumbnail(state,0,1,()=>!card.isConnected).then(url=>{if(url&&card.isConnected){materialThumbs.set(id,url);img.src=url;}else img.remove();}).catch(()=>img.remove());}},{root:panel});for(const card of panel.querySelectorAll('button[data-material]'))thumbnailObserver.observe(card);
   mountPresetLibrary(panel,WORK_TABS);
  }

  if(api.getTab()==='background'){
   const target=panel.querySelector('[data-color=background]');if(target){const pipette=button('background-eyedropper','Preleva colore dallo schermo',async()=>{if(!window.EyeDropper){toast('La pipetta non è disponibile in questo browser. Usa il selettore colore.');return;}try{const result=await new EyeDropper().open();remember(undefined,'Colore prelevato');getState().background=result.sRGBHex;mark();renderControls();}catch{}});target.closest('.color-field').after(pipette);}
  }
 }
 function beforeRender(){graphEditor?.dispose();graphEditor=null;root.refreshParameterShelf=null;sectionHome.append(...sectionButtons);if(popup){curveEditor?.dispose();curveEditor=null;if(popup.tagName==='DIALOG'&&!popup.open)popupRequest=null;popup.remove();popup=null;}thumbnailObserver?.disconnect();thumbnailObserver=null;if(presets.isConnected)presetHome.append(presets);}
 function afterRender(){if(popupRequest)openEditor(popupRequest);}
 // The Fluoddity panel and its quick sliders do not rebuild the inspector. When
 // one of them moves the value under an open key editor, redraw it on the new base.
 function followBase(){if(popup&&popupRequest?.base!==undefined&&trackSampler(getState(),popupRequest.path)?.base!==popupRequest.base)openEditor(popupRequest);}
 return {beforeRender,afterRender,removeTrack,createTrack:(path,label)=>{openEditor({path,label});activateEditor(path,label);},get editingTrack(){return popupRequest?.path;},openTrack:(path,label,pointAt)=>openEditor({path,label,...(Number.isFinite(pointAt)?{pointAt,pointView:'curve',focusPoint:true}:{})}),syncPlayhead:()=>{curveEditor?.playhead();graphEditor?.playhead();spatialPlayhead?.();},revealControl,closeEditor,get level(){return level;},get lastAction(){return lastAction;},get lockedKeys(){return getState().controlLocks||[];},decorate,dirty:()=>{status.textContent='Salvataggio…';followBase();},saved:()=>{status.textContent='Sessione salvata in questo browser';},saveFailed:()=>{status.textContent='Salvataggio locale non riuscito · esporta un preset';},refreshStatus:()=>{status.textContent='Sessione locale · preset salvati in I miei preset';}};
}
