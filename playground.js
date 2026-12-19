import {manualFlowScene} from './playground-flow.js?v=8ebd98b0900c';
import {setFlowMood,flowMood,randomFlowSettings} from './flow-model.js?v=8ebd98b0900c';
import {moodSurface,adjustBackdrop} from './flow-stage.js?v=8ebd98b0900c';
import {simulationPanel,simulationMatches,pickRule} from './ultra-panel.js?v=8ebd98b0900c';
import {SIM_SECTIONS} from './ultra.js?v=8ebd98b0900c';
import {reviewPerformance} from './performance-review.js?v=8ebd98b0900c';
import {SessionRecorder,openSession} from './performance-session.js?v=8ebd98b0900c';
import {saveTake} from './performance-take.js?v=8ebd98b0900c';
import {makeFlowRecorder} from './flow-record.js?v=8ebd98b0900c';
import {MUSIC_MODES,autoStyle} from './music-style.js?v=8ebd98b0900c';
import {prepareMixer} from './playground-mixer.js?v=8ebd98b0900c';
import {stopMusic,startMusic,musicStatus,musicSettings} from './pc-music.js?v=8ebd98b0900c';
import {musicRowLabel} from './flow-music.js?v=8ebd98b0900c';
import {mountMusic} from './music-panel.js?v=8ebd98b0900c';
import {readPerformance,recallMemory} from './performance-state.js?v=8ebd98b0900c';
import {CONTROL_NAMES} from './control-vocabulary.js?v=8ebd98b0900c';
import {CATEGORIES} from './parameter-directory.js?v=8ebd98b0900c';
import {indexParameter,orderedControls,pageStarts,optionLabel,macroPicker,wallKeys,attachReadout,refreshReadouts} from './parameter-browser.js?v=8ebd98b0900c';
import {configured,linked,CLOUD_PAGE} from './private-cloud.js?v=8ebd98b0900c';
import {onlineDirector,DIRECTOR_ONLINE_URL} from './director-connection.js?v=8ebd98b0900c';
import {openPCHandoff} from './assistant-handoff.js?v=8ebd98b0900c';
import {PlaygroundDirector} from './playground-director.js?v=8ebd98b0900c';
import {BIO_META,FLOW_GROWTH,growthTarget} from './growth-model.js?v=8ebd98b0900c';
import {FLOW_DEPTHS,FLOW_MOODS,FLOW_COLORS,FLOW_PALETTES,FLOW_CAMERA_MODES,flowPalette} from './flow-model.js?v=8ebd98b0900c';
import {familyName,presetFamily} from './preset-families.js?v=8ebd98b0900c';
import {CREATION_GROUPS} from './reference-presets.js?v=8ebd98b0900c';
import {bindDesktopMenu} from './desktop-menu.js?v=8ebd98b0900c';
import {parameterEditor} from './playground-values.js?v=8ebd98b0900c';
import {closeLivingSkin} from './living-panel.js?v=8ebd98b0900c';
import {PlaygroundEngine} from './playground-engine.js?v=8ebd98b0900c';
import {bindStillButton} from './still-preview.js?v=8ebd98b0900c';
import {mountPerformanceDesk,createMixScore,updateKeycaps} from './playground-desk.js?v=8ebd98b0900c';
import {PlaygroundInputs} from './playground-inputs.js?v=8ebd98b0900c';
import {installRhythmShortcuts,recordMappingEdit} from './playground-mapping.js?v=8ebd98b0900c';
import {drawMappingDialog} from './playground-mapping-view.js?v=8ebd98b0900c';
import {newCreation,normalizeCreation,motionPreset} from './creative-model.js?v=8ebd98b0900c';
import {particleCreation} from './particle-model.js?v=8ebd98b0900c';
import {readPreset} from './preset-files.js?v=8ebd98b0900c';
import {controlHelp,conditionPlan,conditionChangeTitle,applyConditionPatch} from './control-help.js?v=8ebd98b0900c';
import {MUTATIONS} from './playground-performance.js?v=8ebd98b0900c';
import {LIVE_LFOS,LFO_RATE,RHYTHM_NAME,SEQ_DIVISIONS,mappedSequenceControl,seedLivePatches,sequenceControl,sequenceTracks,sequenceUnit,setSequenceUnit,setLfoControl,lfoWave,flowControlAllowed,flowSoloUnavailable,directorOverlayControl,flowModulationAllowed} from './playground-signals.js?v=8ebd98b0900c';
import {FINISH_ORDER} from './finishing.js?v=8ebd98b0900c';
import {mixPads} from './mix-pads.js?v=8ebd98b0900c';
import {numericTarget,LIVE_FILTERS,LIVE_BUSES,MOD_SOURCES,TRANSITIONS,MIX_CHOICES,normalizePlayground,defaultPlayground,sceneOnly,bindingName,readParameter,parameterFromUnit,parameterCatalog,clamp} from './playground-model.js?v=8ebd98b0900c';

const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const button=(text,fn,cls='outline')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b;};
const options=(select,list,value)=>{select.replaceChildren(...list.map(([v,name])=>{const o=el('option','',name);o.value=v;return o;}));select.value=String(value);return select;};
const field=(name,node)=>{const l=el('label','pg-field');node.setAttribute('aria-label',name);l.append(el('span','',name),node);return l;};
const numeric=(value,min,max,step,fn)=>{const n=el('input');n.type='number';n.min=min;n.max=max;n.step=step;n.value=value;n.onchange=()=>{const v=n.valueAsNumber;if(Number.isFinite(v)){n.value=clamp(v,min,max);fn(+n.value);}};return n;};
const select=(list,value,fn)=>{const s=options(el('select'),list,value);s.onchange=()=>fn(s.value);return s;};
const TRANSITION_DIRECTIONS={
 wipe:[[0,'Da sinistra'],[1,'Dal basso'],[2,'Da destra'],[3,'Dall’alto']],
 iris:[[0,'Dal centro'],[2,'Dal bordo']],
 swirl:[[0,'A oraria · B antioraria'],[2,'A antioraria · B oraria']]
};
function syncDirection(select,type,direction){
 const choices=TRANSITION_DIRECTIONS[type],row=select.closest('.pg-choice');
 row.hidden=!choices;if(!choices)return;
 if(select.dataset.directionType!==type){options(select,choices,direction);select.dataset.directionType=type;}
 select.value=String(type==='wipe'?direction:direction<2?0:2);
}

export function mountPlayground(api){
 let fxBus='output',modView='lfo',renderedModConfig,modFlowView,outputWindow=null,directorView=false,flowReadout,flowPause;
 let tdInput='td1',showTransitionSettings=false,showCueSettings=false,expandCue=false,cueNodes,selectModView;
 let bColorReadout,flowMusicReadout;
 const audioHost=el('div','pg-audio-player');
 let active=false,opening=false,config,engine,inputs,director,saveTimer,syncTimer,entry,activeMacro=0,targetKey='mix',focusedDeck='A';
 const controlNodes=new Map(),deckNodes={},sceneRequests={A:0,B:0};
 const shell=el('section','pg-shell');shell.id='playground';shell.hidden=true;shell.setAttribute('aria-label','Flow · regia live');
 const header=el('header','pg-header'),title=el('strong','','Flow'),status=el('p','pg-status',''),stage=el('div','pg-stage');let canvas=el('canvas');canvas.id='playground-output';canvas.setAttribute('aria-label','Mix delle scene A e B');
 const consolePanel=el('div','pg-console'),top=el('div','pg-decks'),mixPanel=el('section','pg-mix'),macrosPanel=el('section','pg-macros'),details=el('div','pg-details');
 const effectsPanel=el('details','pg-effects'),modulationPanel=el('details','pg-modulators');
 const flowPanel=el('section','pg-flow-panel');consolePanel.prepend(flowPanel);
 const mapDialog=el('dialog','pg-dialog'),macroDialog=el('dialog','pg-dialog'),parameterDialog=el('dialog','pg-dialog');
 for(const dialog of [mapDialog,macroDialog,parameterDialog]){
  dialog.addEventListener('keydown',event=>{
   if(event.key!=='Escape'||event.defaultPrevented||event.target.closest('[role=menu]'))return;
   event.stopPropagation();event.preventDefault();dialog.close();
  });
  let pressedOutside=false;
  const outside=event=>{
   if(event.target!==dialog)return false;
   const r=dialog.getBoundingClientRect();
   return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;
  };
  dialog.addEventListener('pointerdown',event=>{pressedOutside=event.button===0&&outside(event);});
  dialog.addEventListener('pointerup',event=>{if(pressedOutside&&outside(event))dialog.close();pressedOutside=false;});
 }
 const fullscreen=async()=>{try{if(document.fullscreenElement===shell)await document.exitFullscreen();else await shell.requestFullscreen();}catch{message(document.fullscreenEnabled?'Schermo intero non attivato. Se hai appena premuto Esc, attendi un istante e riprova.':'Schermo intero non disponibile in questa finestra.');}};
 function selectMode(flow){
  directorView=false;
  if(director?.running)director.stop();
  if(config.flow.enabled!==flow){
   if(flow)engine.flow.start();
   else{capture.stop();engine.flow.stop();}
   render();changed();
  }else sync();
  desk.choose(flow?'flow':'mix');
 }
 const flowMode=button('Direzione',()=>selectMode(true)),manualMode=button('Banchi A/B',()=>{selectMode(true);desk.choose('scenes');});flowMode.dataset.pgMode='flow';manualMode.dataset.pgMode='manual';
 const directorButton=button('Regia AI',()=>{if(director?.running){directorView=false;director.stop();return;}directorView=!directorView;sync();if(directorView){desk.choose('director');brief.focus();}});directorButton.id='director-toggle';
 function projectOutput(){
  if(outputWindow&&!outputWindow.closed){outputWindow.focus();return;}
  const url=new URL(location.href);url.search='?playground=1&uscita=1';url.hash='';
  const win=window.open(url.href,'prisma-output','popup,width=960,height=540');
  if(!win){message('Consenti la finestra di uscita in questo browser.');return;}
  const playingEngine=engine;outputWindow=win;
  playingEngine.useOutputWindow(win);
 }
 const more=el('details','pg-menu'),morePanel=el('div','pg-menu-items');more.append(el('summary','','Progetto'),morePanel);
 const screenMenu=el('details','pg-screen-menu'),screenPanel=el('div','pg-menu-items');screenMenu.append(el('summary','','Visualizza'),screenPanel);
 const librarySave=button('Salva nella libreria',async()=>{
  if(librarySave.disabled||!engine)return;librarySave.disabled=true;
  try{persist();const name=await api.savePerformance(performanceSnapshot(),canvas);if(name){message('Salvato nella libreria · '+name);api.toast('Salvato nella libreria · '+name);}}
  catch(error){message(error.message||'Salvataggio non riuscito.');}
  finally{librarySave.disabled=false;}
 });
 const updateLive=button('Aggiorna progetto',async()=>{
  if(updateLive.disabled||!engine||!api.liveProject?.())return;
  updateLive.disabled=librarySave.disabled=true;
  try{
   persist();const name=await api.savePerformance(performanceSnapshot(),canvas,true);
   message('Salvato · '+name);api.toast('Salvato · '+name);
  }catch(error){message(error.message||'Aggiornamento non riuscito.');}
  finally{updateLive.disabled=librarySave.disabled=false;}
 });
 more.addEventListener('toggle',()=>{
  if(!more.open)return;
  const title=api.liveProject?.();updateLive.hidden=!title;
  updateLive.title=title||'';librarySave.textContent=title?'Salva una copia':'Salva nella libreria';
 });
 const mappingButton=button('Mappature',()=>openMapping(config.flow.enabled?'flow.speed':'mix'),'pg-header-mapping');
 const studioButton=button('Studio',()=>close(),'pg-studio-return');
 morePanel.append(button('TouchDesigner',()=>api.openTouchDesigner?.()));
 studioButton.setAttribute('aria-label','Torna allo Studio');
 morePanel.append(updateLive,librarySave,button('Esporta progetto JSON',()=>{persist();api.exportProject();}),button('Torna all’editor',()=>close(),'pg-return-menu'));
 function monitorButton(){
  const b=button('Monitor B',()=>touch('preview.B',config.previewB?0:1));b.dataset.bMonitor='';
  b.title='Affianca il banco B al programma in uscita';return b;
 }
 screenPanel.append(monitorButton(),button('Schermo intero',fullscreen),button('Seconda finestra',projectOutput),button('Solo scena',()=>{shell.classList.add('pg-clean');stage.querySelector('.pg-reveal').focus();}));
 for(const [menu,items] of [[more,morePanel],[screenMenu,screenPanel]]){
  menu.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){e.stopPropagation();menu.open=false;menu.querySelector('summary').focus();}});
  items.addEventListener('click',()=>{menu.open=false;});
  shell.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
 }
 const modeSwitch=el('div','pg-mode-switch');modeSwitch.setAttribute('role','group');modeSwitch.setAttribute('aria-label','Modalità performance');modeSwitch.append(flowMode,manualMode,directorButton);
 const guideButton=button('Guida',()=>window.dispatchEvent(new CustomEvent('prisma-guide-open',{detail:{mode:config.flow.enabled&&!['scenes','mix'].includes(desk.view())?'flow':'playground'}})));
 guideButton.dataset.pgGuide='';guideButton.title='Guida pratica alla scena';
 morePanel.prepend(mappingButton,guideButton);
 // Preserve disclosure state when Flow rebuilds controls for another bank.
 // Keep transition pads at hand where there is room for the curve and controls.
 const openedGroups=new Set(matchMedia('(min-width:1050px) and (min-height:940px)').matches?['Tipo di transizione']:[]);
 function fold(title,...items){
  const box=el('details','pr-fold'),heading=el('summary','',title);
  box.append(heading,...items);box.open=openedGroups.has(title);
  box.ontoggle=()=>{if(box.isConnected)box.open?openedGroups.add(title):openedGroups.delete(title);};
  return box;
 }
 header.append(studioButton,title,modeSwitch,mountMusic(false,()=>[engine?.decks.A?.state,engine?.decks.B?.state],undefined,()=>engine?.flow.autoMusic),more);
 window.addEventListener('prisma-music-start',()=>engine?.stopAudio());
 window.addEventListener('prisma-ultra-frame',e=>{
  if(active&&engine)for(const d of Object.values(engine.decks))if(d?.renderer?.ultra===e.detail.pass){
   d.dirty=true;
   if(e.detail.msg&&parameterDialog.open&&engine.decks[focusedDeck]===d)parameterDialog.querySelectorAll('.simulation-section[open]').forEach(s=>s.notify?.(e.detail.msg));
  }
 });
 stage.append(canvas,button('Controlli',()=>{shell.classList.remove('pg-clean');screenMenu.querySelector('summary').focus();},'pg-reveal'));shell.append(header,stage,status,consolePanel,mapDialog,macroDialog,parameterDialog);consolePanel.append(mixPanel,macrosPanel,top,effectsPanel,modulationPanel,details);document.body.append(shell);
 const directorPanel=el('section','pg-director-panel');directorPanel.hidden=true;consolePanel.prepend(directorPanel);
 const black=button('Nero',()=>touch('blackout',config.blackout?0:1),'pg-monitor-blackout');black.dataset.blackout='';black.title='Oscura l’uscita video';
 const desk=mountPerformanceDesk({shell,onFlowChannel:id=>{fxBus=id;renderEffects();desk.choose('fx');sync();},header,stage,status,consolePanel,blackout:black,screenMenu,panels:{mix:mixPanel,scenes:top,macros:macrosPanel,fx:effectsPanel,mod:modulationPanel,out:details,flow:flowPanel,director:directorPanel}});
 const stillButton=el('button');bindStillButton(stillButton);screenPanel.prepend(stillButton);stillButton.textContent='Rifinisci a scena ferma';
 const contexts=new WeakMap();
 let copiedSteps=null;
 function context(node,label,items){
  node.dataset.pgContext='';
  contexts.set(node,{label,items});
 }
 function assignItem(key){return {label:'Assegna un comando…',action:()=>openMapping(key)};}
 bindDesktopMenu(shell,node=>{
  if(!active||node.closest('input[type=text],input[type=search],textarea,[contenteditable=true],[role=menu]'))return;
  const row=node.closest('[data-pg-context],.pg-control,.pg-choice,.pg-action,.pg-param,.pg-channel,.pg-deck,.pg-effect');
  if(!row)return;
  const custom=contexts.get(row);
  const id=row.dataset.channel||row.dataset.pgDeck;
  const key=row.matches('.pg-deck,.pg-channel')?null:row.querySelector('[data-map]')?.dataset.map;
  const items=custom?custom.items():[];
  if(!custom&&id&&engine?.readyForMix(id)&&!activeInFlow()){
   items.push({label:engine.decks[id].playing?'Metti in pausa':'Riproduci',icon:engine.decks[id].playing?'pause':'play',action:()=>touch('play:'+id,+!engine.decks[id].playing)},
    {label:'Transizione verso '+id,action:()=>touch('take.'+id,1)},
    {label:'Parametri della scena '+id,separatorBefore:true,icon:'sliders',action:()=>openParameters(id)},
    {label:'Modifica nello Studio',action:()=>editDeck(id)});
  }
  if(!custom&&key?.startsWith('macro:'))items.push({label:'Configura macro…',action:()=>openMacro(+key.slice(6))});
  if(!custom&&key==='flow.speed')items.push({label:'Velocità normale (1×)',action:()=>touch(key,(1-.25)/2.75)});
  if(!custom&&key?.startsWith('fx.'))items.push({label:'Azzera effetto',disabled:!target(key)?.get(),action:()=>touch(key,0)});
  if(!custom&&key==='flow.grainMix')items.push({label:'Distribuzione automatica',disabled:config.flow.grainMix==null,action:()=>{config.flow.grainMix=null;changed();}});
  if(!custom&&key)items.push(assignItem(key));
  if(!items.length)return;
  return {anchor:node.closest('button,input,select,[tabindex]')||row,items,label:custom?.label||(id?'Scena '+id:'Controllo live')};
 });
 context(stage,'Uscita video',()=>[
  {label:stillButton.getAttribute('aria-pressed')==='true'?'Disattiva rifinitura a scena ferma':'Attiva rifinitura a scena ferma',action:()=>stillButton.click()},
  {label:'Schermo intero',action:fullscreen},
  {label:'Apri seconda finestra',action:projectOutput}
 ]);
 let syncMixPads;
 const flowScore=createMixScore(false,time=>{
  if(!active||!engine||engine.review)return;
  const buffer=engine.performanceTake;
  if(time===null||buffer.duration<.35){message('Attendi i primi fotogrammi di Flow.');return;}
  try{reviewPerformance(engine,buffer.document(engine.ratio),null,{liveIndex:buffer.nearest(time)});}
  catch(e){message(e.message);}
 }),mixerScore=createMixScore(true);
 const directorText=el('p','pg-help','Descrivi la scena e avvia la regia. Passa a Manuale per riprendere i comandi.'),brief=el('textarea'),directorLog=el('details');directorText.setAttribute('role','status');brief.rows=3;brief.maxLength=4000;brief.placeholder='Lascia vuoto per improvvisare o scrivi una direzione, ad esempio “Conserva i colori e sciogli la forma”.';brief.setAttribute('aria-label','Direzione della regia AI');brief.oninput=()=>{if(config){config.director.brief=brief.value;changed();}};
 const steer=button('Avvia regia',()=>director?.start());steer.classList.add('pr-director-go');
 const cloud=button('Apri questa sessione online',()=>{const snapshot=api.getSnapshot();snapshot.state={...snapshot.state,playground:performanceSnapshot()};const data=JSON.stringify(snapshot);if(data.length>350000)return message('Salva il progetto e importalo nella Regia online: la sessione è troppo grande per il trasferimento diretto.');window.open(DIRECTOR_ONLINE_URL+'studio/index.html?playground=1#prisma-assistant='+encodeURIComponent(data),'_blank','noopener');});cloud.hidden=onlineDirector();
 if(configured()&&!linked()){
   cloud.textContent='Collega Regia AI';cloud.hidden=true;
   const connect=button('Collega Regia AI',()=>window.open(CLOUD_PAGE,'_blank','noopener'));
   directorPanel.append(connect);
 }
 const consumption=el('p','pg-help');consumption.setAttribute('role','status');
 const pc=button('Apri questa sessione sul PC',()=>{const snapshot=api.getSnapshot();openPCHandoff({...snapshot,state:{...snapshot.state,playground:performanceSnapshot()}},{playground:true});});pc.hidden=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 const privacy=el('p','pg-help','Usa il tuo accesso Codex e i relativi limiti. Invia soltanto immagini della scena e parametri, senza webcam o audio. Le decisioni richiedono alcuni secondi; il movimento continua durante l’attesa. Sul PC avvia PRISMA-CREATIVO.cmd.');
 if(onlineDirector())privacy.textContent='Regia online personale: massimo 12 tentativi per avvio e 60 al giorno. L’uso API consuma credito. Invia solo immagini della scena e parametri, senza webcam o audio. Il movimento continua durante l’attesa. I token mostrati possono essere parziali dopo un’interruzione.';
 function growthTools(ids){
  const tools=el('div','pg-single-source');
  for(const id of ids){
   const b=button(ids.length===1?'Crescita e simulazioni':'Crescita · '+id,()=>{if(engine.decks[id])openParameters(id,'growth')});
   b.dataset.growthDeck=id;tools.append(b);
  }
  return tools;
 }
 directorPanel.append(el('h2','','Regia AI'),directorText,brief,steer,growthTools(['A','B']),cloud,pc,privacy,consumption,directorLog);
 const takeover=button('Riprendi il controllo',()=>{directorView=false;director?.stop();},'pg-director-takeover');takeover.hidden=true;stage.append(takeover);
 function directorUI(){if(!director)return;
  steer.disabled=director.running;
  steer.textContent=director.running?(['arming','connecting'].includes(director.phase)?'Avvio…':'Regia attiva'):director.phase==='error'?'Riprova':'Avvia regia';
  brief.title=director.running?'Le modifiche valgono dal prossimo intervento.':'';
  if(!!engine.directed!==director.running){
   engine.directed=director.running;if(director.running)engine.suspendCue();renderEffects();
  }
  directorText.textContent=director.text||'Regia pronta';const u=director.usage;consumption.textContent=u?`${u.attempts}/${u.limit} tentativi · ${u.dayUsed}/${u.dayLimit} oggi · ${(u.inputTokens||0)+(u.outputTokens||0)} token`:'';directorButton.textContent=director.running?'Riprendi il controllo':'Regia AI';directorButton.setAttribute('aria-pressed',String(director.running));takeover.hidden=!director.running;shell.classList.toggle('pg-directed',director.running);directorLog.replaceChildren(el('summary','','Scelte della sessione'));for(const h of config?.director.history||[])directorLog.append(el('p','pg-help',h.intent));sync();}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&director?.running)director.stop('Regia sospesa: la scheda non è visibile. Premi Regia AI per riprendere.');});
 document.addEventListener('keydown',e=>{if(active&&e.key==='Escape'&&shell.classList.contains('pg-clean')&&!shell.querySelector('dialog[open]')){shell.classList.remove('pg-clean');e.preventDefault();}});
 const opener=document.getElementById('single-flow-open');
 // Keep the editor’s single-flight handler on re-entry.
 const capture=makeFlowRecorder(()=>canvas,text=>{if(active)message(text);else api.toast(text);});
 let messageAt=0;function message(text){messageAt=performance.now();status.textContent=text;}
 function performanceSnapshot(){const snapshot=engine?.snapshot();return snapshot?(inputs?.snapshot(snapshot)||snapshot):null;}
 function persist(){if(!active||!engine)return;clearTimeout(saveTimer);api.save(performanceSnapshot());}
 // Direct manipulation updates its own readout immediately. Leave the other
 // racks to the regular UI tick instead of redrawing the desk per pointer event.
 let adjusting=false;
 function changed(){clearTimeout(saveTimer);saveTimer=setTimeout(persist,350);if(!adjusting)sync();}
 function adjustOnly(apply){
  const outer=adjusting;
  adjusting=true;
  try{apply();}finally{adjusting=outer;}
 }
 function adjust(key,value){
  adjustOnly(()=>touch(key,value));
  const n=controlNodes.get(key),t=target(key);
  if(n?.range&&t)syncRange(key,n,t);
  for(const fold of shell.querySelectorAll('.pg-live-take[open]'))fold.locate?.();
 }
 function touch(key,value){inputs?.manual(key);target(key)?.set(value);}
 function parameterTarget(key){
  const [,id,path]=/^param:([AB]):(.+)$/.exec(key)||[];
  if(!id||!engine?.readyForMix(id))return null;
  const d=engine.decks[id],state=d.state,p=d.catalog.find(x=>x.path===path);
  if(!p||p.kind==='color')return null;
  const range=config.bindings[key]?.range,entry=range&&p.kind==='number'?{...p,min:range[0],max:range[1]}:p;
  return {kind:'value',get:()=>{
   const v=readParameter(state,path);
   if(p.choices)return Math.max(0,p.choices.findIndex(x=>x.value===v))/Math.max(1,p.choices.length-1);
   return p.kind==='boolean'?Number(v):p.kind==='enum'?p.values.indexOf(v)/(p.values.length-1):clamp((v-entry.min)/(entry.max-entry.min));
  },set:v=>{
   // A held key can be released after a take or after leaving Flow. Never
   // restore the previous scene's value onto its replacement.
   if(engine?.decks[id]!==d||d.state!==state)return;
   if(engine.setParameter(id,path,parameterFromUnit(entry,v)))changed();
  }};
 }
 function soloDeck(){return engine.flow.single?config.flow.singleDeck:null;}
 function availableControl(key){
  if(config.flow.enabled&&!directorView&&!director?.running)return !key.startsWith('cue.')||key==='cue.generate'||key==='cue.load';
  return !config.flow.enabled||flowControlAllowed(key,soloDeck());
 }
 function target(key){const t=rawTarget(key);if(!t)return t;return {...t,set:v=>{if(director?.running&&!directorOverlayControl(key))director.stop();t.set(v);}};}
 function mappedInputTarget(key){
  // Ignore hardware shortcuts for hidden or loading controls before they can take over Regia.
  if(key.startsWith('flow.')&&key!=='flow.enabled'&&(!config.flow.enabled||directorView||director?.running))return null;
  if(config.flow.enabled&&!directorView&&!director?.running){
   // Older profiles mapped F to a mode switch. Its live meaning is
   // automatic takes on/off. A hardware key must never leave the show.
   if(key==='flow.enabled')return target('flow.mode');
   if(key==='cue.generate'||key==='cue.load'){
    const id=(engine.outputMix??config.mix)<.5?'B':'A';
    return target((key==='cue.generate'?'draw.':'take.')+id);
   }
  }
  if(unavailableInSolo(key))return null;
  const deck=/^(?:play:|mutate\.|variant\.|close\.)([AB])(?:\.|$)/.exec(key)?.[1];
  if(deck&&!engine.readyForMix(deck))return null;
  return target(key);
 }
 function rawTarget(key){
  if(!engine)return null;
  if(key==='flow.enabled')return {kind:'value',get:()=>+config.flow.enabled,set:v=>selectMode(v>=.5)};
  if(key.startsWith('flow.')){const k=key.slice(5),f=config.flow;
   if((!f.enabled||directorView||director?.running)&&['steer','next','paused'].includes(k))return null;
   if(k==='mode')return {kind:'value',steps:2,get:()=>+(f.mode==='single'),set:v=>{
    engine.flow.setSceneHold(v>=.5);render();changed();
   }};
   if(k==='holdEvolution')return {kind:'value',steps:2,get:()=>+f.holdEvolution,set:v=>{engine.flow.setEvolutionHold(v>=.5);changed();}};
   if(k==='backgroundLock')return {kind:'value',steps:2,get:()=>+f.backgroundLock,set:v=>{adjustBackdrop(engine,v>=.5);changed();}};
   if(k==='shuffleBackground')return {kind:'action',get:()=>0,set:v=>{if(v>.5)adjustBackdrop(engine,'shuffle');changed();}};
   if(k==='moodX'||k==='moodY')return {kind:'value',get:()=>flowMood(f)[k==='moodX'?'x':'y'],set:v=>{const {x,y}=flowMood(f);setFlowMood(f,k==='moodX'?v:x,k==='moodY'?v:y);changed();}};
   if(k==='steer')return {kind:'action',get:()=>0,set:v=>{if(v>.5)engine.flow.steer();changed();}};
   if(k==='next')return {kind:'action',get:()=>0,set:v=>{if(v>.5)engine.flow.next();changed();}};
   if(k==='paused')return {kind:'value',get:()=>+f.paused,set:v=>{f.paused=v>=.5;if(!f.paused&&engine.flow.phase==='error')engine.flow.next();changed();}};
   if(k==='vision'||k==='fxEnabled')return {kind:'value',steps:2,get:()=>+f[k],set:v=>{f[k]=v>=.5;changed();}};
   if(k==='musicAuto')return {kind:'value',get:()=>+f.musicAuto,set:v=>{f.musicAuto=v>=.5;changed();}};
   // Earlier controller profiles mapped three engine choices. Preserve their
   // endpoint gestures as a representation preference on the shared scene.
   if(k==='engines')return {kind:'value',steps:3,get:()=>f.grainMix==null?0:f.grainMix<.5?.5:1,set:v=>{f.grainMix=v<.25?null:v<.75?0:1;changed();}};
   if(k==='grainMix')return {kind:'value',get:()=>f.grainMix??.5,set:v=>{f.grainMix=clamp(v);changed();}};
   const choices={growth:FLOW_GROWTH.map(x=>x[0]),style:MUSIC_MODES.map(x=>x[0]),cameraMode:FLOW_CAMERA_MODES.map(x=>x[0]),mood:FLOW_MOODS.map(x=>x[0]),colors:FLOW_COLORS.map(x=>x[0])};
   if(choices[k]){const list=choices[k];return {kind:'value',steps:list.length,get:()=>list.indexOf(f[k])/(list.length-1),set:v=>{const pick=list[Math.round(clamp(v)*(list.length-1))];if(k==='mood')setFlowMood(f,pick);else f[k]=pick;changed();}};}
   if(k==='matrix'||k==='fxAmount'||FLOW_DEPTHS.some(([id])=>id===k))return {kind:'value',get:()=>f[k],set:v=>{f[k]=clamp(v);changed();}};
   if(['speed','intensity','variety','mixLength','mixForce'].includes(k)){const min=k==='speed'||k==='mixLength'?.25:0,max=k==='speed'?3:k==='mixLength'?2:1;return {kind:'value',get:()=>(f[k]-min)/(max-min),set:v=>{f[k]=min+clamp(v)*(max-min);changed();}};}
  }
  if(!availableControl(key))return null;
  if(key.startsWith('param:'))return parameterTarget(key);
  const value=(get,set,steps)=>({kind:'value',steps,get,set:v=>{set(clamp(v));changed();}}),action=fn=>({kind:'action',get:()=>0,set:v=>{if(v>.5)fn();changed();}});
  if(key==='preview.B')return value(()=>Number(config.previewB),v=>{config.previewB=v>=.5;},2);
  if(key==='bDesaturation')return value(()=>config.bDesaturation,v=>{config.bDesaturation=v;});
  if(key==='bSignal')return value(()=>(config.bSignal+1)/2,v=>{config.bSignal=2*v-1;});
  if(key.startsWith('cue.')){
   if(directorView||director?.running)return null;
   const field=key.slice(4),settings=config.cue.settings;
   if(field==='generate')return action(()=>void engine.generateCue());
   if(field==='load')return action(()=>loadCue(engine.cueDeck()));
   const list=field==='mood'?FLOW_MOODS:field==='colors'?FLOW_COLORS:null;
   if(list)return value(()=>list.findIndex(([id])=>id===settings[field])/(list.length-1),
    x=>{const selected=list[Math.round(x*(list.length-1))][0];
     if(field==='colors'&&selected==='custom'&&!settings.palette.length)settings.palette=[...visibleFlowPalette(true)];
     settings[field]=selected;},list.length);
   if(field==='intensity'||field==='variety')return value(()=>settings[field],x=>settings[field]=x);
  }
  const lfo=/^lfo\.([12])\.(enabled|rate|depth)$/.exec(key);
  if(lfo){
   const spec=LIVE_LFOS[+lfo[1]-1], field=lfo[2], settings=config.lfos[spec.source];
   return value(()=>field==='rate'?(settings.rate-LFO_RATE[0])/(LFO_RATE[1]-LFO_RATE[0]):+settings[field],v=>setLfoControl(config,spec,field,v));
  }
   if(['freeze','invert','strobe'].includes(key))return value(()=>+!!config[key],v=>config[key]=v>=.5);
  if(key==='flash')return action(()=>engine.flashUntil=engine.clock+.32);
  if(key==='impact')return action(()=>engine.impactUntil=engine.clock+.34);
  if(key==='random')return action(()=>engine.mutate(config.mix<.5?'A':'B','all'));
  if(key.startsWith('sequence')||key.startsWith('step:')){
   const control=mappedSequenceControl(config.sequence,key);
   if(control){const {track,field}=control;
    return value(()=>sequenceUnit(track,field),v=>setSequenceUnit(track,field,v),field==='division'?SEQ_DIVISIONS.length:undefined);
   }
  }
  if(key==='rewind')return action(()=>{for(const id of ['A','B'])if(engine.decks[id]){engine.decks[id].phase=0;engine.refresh(id);}});
  if(key.startsWith('fx.')){const [,bus,filter]=key.split('.');if(config.liveFx[bus]&&Object.hasOwn(config.liveFx[bus],filter))return value(()=>config.liveFx[bus][filter],v=>{config.liveFx[bus][filter]=v;if(bus!=='output')engine.refresh(bus);});}
  if(key.startsWith('mutate.')){const [,id,kind]=key.split('.');return action(()=>engine.mutate(id,kind));}
  if(key.startsWith('variant.')){const id=key.at(-1);return value(()=>engine.decks[id]?.mutation?.position||0,v=>engine.mutationPosition(id,v));}
  if(key==='mix')return value(()=>config.mix,v=>config.flow.enabled?engine.flow.manualMix(v):engine.mix(v));
  if(key==='draw.A'||key==='draw.B')return action(()=>drawScene(key.at(-1)));
  if(key==='blackout')return value(()=>+config.blackout,v=>config.blackout=v>=.5);
  if(key==='master')return value(()=>config.master,v=>config.master=v);
  if(key==='duration')return value(()=>(config.duration-.05)/63.95,v=>config.duration=.05+v*63.95);
  if(key==='bpm')return value(()=>(config.bpm-30)/270,v=>config.bpm=30+v*270);
  for(const [k,list]of [['transition',TRANSITIONS],['curve',['linear','smooth','in','out']],['direction',[0,1,2,3]],['unit',['seconds','beats']]])if(key===k)return value(()=>list.indexOf(config[k])/(list.length-1),v=>config[k]=list[Math.round(v*(list.length-1))],list.length);
  if(key==='quantize')return value(()=>+config.quantize,v=>config.quantize=v>=.5);
  if(key==='take.A'||key==='take.B')return action(()=>config.flow.enabled?engine.flow.manualTake(key.at(-1)):engine.take(key.endsWith('A')?0:1));
  if(key==='close.A'||key==='close.B')return action(()=>{const id=key.at(-1),d=engine.decks[id];if(d){closeLivingSkin(d.state);d.catalog=parameterCatalog(d.state);engine.refresh(id);}});
  if(key==='cut.A'||key==='cut.B')return action(()=>config.flow.enabled?engine.flow.manualTake(key.at(-1),true):engine.mix(key==='cut.A'?0:1));
  if(/^macro:[0-7]$/.test(key)){const i=+key.slice(6);return value(()=>config.macros[i].value,v=>engine.macro(i,v));}
  if(/^play:[AB]$/.test(key)){const id=key.at(-1);return value(()=>+!!engine.decks[id]?.playing,v=>{const d=engine.decks[id];if(d&&d.playing!==(v>=.5))engine.toggle(id);});}
  return null;
 }
 function learnButton(key){const b=button('Assegna',()=>openMapping(key),'pg-map');b.dataset.map=key;b.setAttribute('aria-label','Assegna '+key);return b;}
 let savingSet=false;
 function warnSet(e){e.preventDefault();e.returnValue=true;}
 async function finishSet(){
  const capture=engine?.performanceTake,record=capture?.session;
  if(!record)return;
  capture.session=null;savingSet=true;
  try{
   saveTake(await record.finish(),'Prisma set AB');
   api.toast('Set A/B pronto per il download.');
  }catch(e){api.toast(e.message);}
  finally{savingSet=false;window.removeEventListener('beforeunload',warnSet);}
 }
 function syncSet(){
  const record=engine?.performanceTake.session;
  for(const b of shell.querySelectorAll('[data-record-set]')){
   b.disabled=savingSet;
   b.setAttribute('aria-pressed',String(!!record));
   const elapsed=Math.max(0,Math.floor(record?.start==null?0:engine.clock+(engine.recordOffset||0)-record.start));
   const label=savingSet?'Salvo…':record?'Ferma e salva · '+Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0'):'Registra set A/B';
   if(b.textContent!==label)b.textContent=label;
  }
 }
 function performancePad(flow){
  const fold=el('details','pg-live-take'),bar=el('summary','','Gesti live'),info=el('span');info.dataset.takeStatus='';bar.append(info);
  const opts=flow?[['flow.intensity','Intensità'],['flow.speed','Velocità'],['flow.matrix','Materia 3D'],['flow.fxAmount','Effetti'],['flow.variety','Varietà'],
   ...FLOW_DEPTHS.map(([k,label])=>['flow.'+k,label]),...(engine.flow.single?[]:[['flow.mixForce','Deformazione'],['flow.mixLength','Durata mix']])]:
   [['mix','Mix A/B'],...config.macros.map((m,i)=>['macro:'+i,m.name]),['bSignal','Segnale B'],['master','Uscita']];
  const pad=el('div','pg-pad-xy'),dot=el('i'),axes=el('div','pg-axes');
  const keys=flow?'flowPad':'livePad';
  const picks=(config.flow[keys]||[]).filter(k=>opts.some(o=>o[0]===k));
  const ax=select(opts,picks[0]||opts[0][0],()=>assign(ax,ay)),ay=select(opts,picks[1]||opts.find(o=>o[0]!==ax.value)[0],()=>assign(ay,ax));
  function assign(a,b){
   if(a.value===b.value)b.value=opts.find(o=>o[0]!==a.value)[0];
   config.flow[keys]=[ax.value,ay.value];changed();locate();
  }
  axes.append(field('X',ax),field('Y',ay));
  function locate(){
   const x=target(ax.value)?.get()||0,y=target(ay.value)?.get()||0;
   dot.style.left=100*x+'%';dot.style.top=100*(1-y)+'%';
   pad.title='X '+Math.round(x*100)+'%  ·  Y '+Math.round(y*100)+'%';
  }
  function apply(e){
   const rect=pad.getBoundingClientRect();
   adjust(ax.value,clamp((e.clientX-rect.left)/rect.width));
   adjust(ay.value,clamp(1-(e.clientY-rect.top)/rect.height));locate();
  }
  pad.append(dot);pad.onpointerdown=e=>{if(e.button===0){pad.setPointerCapture(e.pointerId);apply(e);}};
  pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))apply(e);};
  pad.tabIndex=0;pad.setAttribute('aria-label','Pad XY · usa le frecce');
  pad.onkeydown=e=>{
   if(!e.key.startsWith('Arrow'))return;e.preventDefault();e.stopPropagation();
   const k=(/Left|Right/.test(e.key)?ax:ay).value;
   adjust(k,clamp(target(k).get()+(/Left|Down/.test(e.key)?-.01:.01)));locate();
  };
  fold.locate=locate;fold.ontoggle=()=>{if(fold.open)locate();};
  const save=history=>{try{message(engine.liveTake.save(engine.decks[(engine.outputMix??config.mix)<.5?'A':'B'],engine.ratio,history));}catch(e){message(e.message);}};
  const buttons=el('div','pg-row');
  buttons.append(button('Salva scena',()=>save(false)),button('Salva curve',()=>save(true)));
  const tape=el('div','pg-row'),open=el('input');open.type='file';open.accept='.json,.prisma';open.hidden=true;
  const current=()=>engine.performanceTake.document(engine.ratio);
  open.onchange=async()=>{
   try{
    const file=open.files[0];if(!file)return;
    if(file.name.toLowerCase().endsWith('.prisma')){
     const source=engine,set=await openSession(file);
     if(active&&engine===source)reviewPerformance(source,file,set);
     return;
    }
    if(file.size>48000000)throw Error('La ripresa supera 48 MB.');
    reviewPerformance(engine,JSON.parse(await file.text()));
   }catch(e){message(e.message);}finally{open.value='';}
  };
  tape.append(button('Rivedi A/B',()=>{try{reviewPerformance(engine,current());}catch(e){message(e.message);}}),
   button('Salva A/B',()=>{try{saveTake(current(),'Prisma AB');}catch(e){message(e.message);}}),
   button('Apri A/B',()=>open.click()),open);
  if(typeof CompressionStream!=='undefined'&&typeof DecompressionStream!=='undefined'){
   const rec=button('Registra set A/B',async()=>{
    if(savingSet)return;
    if(engine.performanceTake.session)await finishSet();
    else{
     engine.performanceTake.session=new SessionRecorder(engine.ratio);
     window.addEventListener('beforeunload',warnSet);
     message('Registro ogni fotogramma del mixer. Ferma e salva prima di chiudere la pagina.');
    }
    syncSet();
   });
   rec.dataset.recordSet='';
   rec.title='Conserva i due banchi, il mix e le scie già visibili in un file .prisma. Per rivederlo usa Apri A/B.';
   tape.append(rec);
  }
  fold.append(bar,axes,pad,buttons,el('p','pg-help','Scena e curve salvano il banco in primo piano.'),tape,
   el('p','pg-help','Salva A/B conserva gli ultimi 30 s. Registra set conserva entrambi i banchi dalla partenza allo stop, senza audio. Per i pixel originali usa Registra video.'));
  return fold;
 }
 function slider(name,key,min=0,max=100,step=.1,read=v=>v*100,write=v=>v/100){
  const row=el('div','pg-control'),label=el('label'),range=el('input');
  const percent=min===0&&max===100;
  const unit=percent?'%':key.endsWith('speed')||key==='flow.mixLength'?'×':key.endsWith('.rate')?'Hz':key==='bpm'?'BPM':'';
  const caption=el('span','',name.replace(/\s*(?:\((?:%|Hz)\)|·\s*(?:%|BPM))$/,''));
  const measure=el('small','pg-unit',unit);
  const num=numeric(read(target(key)?.get()||0),min,max,step,v=>{
   range.value=v;num.value=range.value;touch(key,write(range.valueAsNumber));
  });
  num.onkeydown=e=>{
   if(e.key==='Escape'||e.key==='Enter'){
    e.stopPropagation();e.preventDefault();
    if(e.key==='Escape')num.value=range.value;
    num.blur();
   }
  };
  num.onblur=()=>{num.value=range.value;};
  range.type='range';range.min=min;range.max=max;range.step=step;range.setAttribute('aria-label',name);
  range.dataset.control=key;num.setAttribute('aria-label',caption.textContent+(unit?' ('+unit+')':'')+' · valore');
  range.oninput=()=>adjust(key,write(+range.value));
  label.append(caption,range);const valueBox=el('span','pg-live-value');valueBox.append(num,measure);
  row.append(label,valueBox,learnButton(key));controlNodes.set(key,{range,num,read,measure});return row;
 }
 function choice(name,key,list){const row=el('div','pg-choice'),s=select(list,config[key],v=>touch(key,list.findIndex(x=>String(x[0])===v)/(list.length-1)));s.dataset.control=key;row.append(field(name,s),learnButton(key));controlNodes.set(key,{select:s});return row;}
 function actionButton(name,key){const row=el('span','pg-action'),b=button(name,()=>touch(key,1));b.dataset.action=key;row.append(b,learnButton(key));return row;}
 function visibleFlowPalette(manual=false){
  const f=manual?config.cue.settings:config.flow,deck=engine.decks[config.mix<.5?'A':'B'],current=(engine.flow.single?deck?.lastScene:deck?.state)?.palette;
  if(manual&&f.colors==='current')return current||[];
  return (!manual&&f.colors==='auto'?current:null)||flowPalette(f);
 }
 function syncFlowSwatches(host,manual=false){
  if(!host)return;
  const settings=manual?config.cue.settings:config.flow;
  const palette=visibleFlowPalette(manual),count=Math.max(3,palette.length);
  while(host.children.length>count)host.lastElementChild.remove();
  for(let i=0;i<count;i++){
   let c=host.children[i];
   if(!c){
    c=el('input');c.type='color';c.dataset.flowColor=String(i);c.setAttribute('aria-label',(manual?'Colore prossima scena ':'Colore Flow ')+(i+1));host.append(c);
    c.oninput=()=>{
     const source=visibleFlowPalette(manual);
     const edited=Array.from({length:Math.max(source.length,i+1)},(_,j)=>source[j%source.length]||'#ffffff');
     edited[i]=c.value;settings.palette=edited;settings.colors='custom';changed();
    };
   }
   const hex=palette[i%palette.length]||'#ffffff';
   if(document.activeElement!==c&&c.value!==hex)c.value=hex;
  }
 }
 let musicDetailsOpen=false;
 function flowMusicControl(){
  const box=el('section','pg-flow-music'),line=el('div','pg-flow-audio-line');
  const auto=el('input');auto.type='checkbox';auto.dataset.flowMusic='';
  auto.onchange=()=>touch('flow.musicAuto',+auto.checked);
  const pick=el('input');pick.type='file';pick.accept='audio/*';pick.hidden=true;
  const localFile=button('File audio',()=>pick.click());
  pick.onchange=async()=>{
   const file=pick.files?.[0];pick.value='';if(!file)return;
   try{await engine?.startAudio(file,audioHost);sync();}catch{message('Non riesco ad aprire il brano. Prova un altro file audio.');}
  };
  const connect=button('Collega audio PC',()=>{if(engine.localPulse){engine.stopAudio();sync();return;}const s=musicStatus();if(s.active||s.pending)stopMusic();else void startMusic();});
  const meter=el('span','pg-flow-tempo'),levels=el('div','vj-levels');
  const spectrum=[['low','Bassi'],['mid','Medi'],['high','Alti'],['kick','Cassa'],['onset','Attacchi'],['accent','Accenti']].map(([key,title])=>{
   const strip=el('div'),led=el('i');
   strip.append(el('span','',title),led);levels.append(strip);
   return {led,key};
  });
  const morph=button('Evoluzione forma',()=>{
   if(!header.querySelector('.pc-music-panel:popover-open'))header.querySelector('.pc-options').click();
   header.querySelector('[data-pc=evolution]').focus();
  },'pg-flow-evolution');
  morph.title='Regola le trasformazioni della forma in Audio PC';
  line.append(field('Audio automatico',auto),learnButton('flow.musicAuto'),connect,localFile,pick,meter,morph);
  const details=el('details'),summary=el('summary'),list=el('div','pg-flow-routes');
  details.append(summary,list);details.open=musicDetailsOpen;
  details.ontoggle=()=>{if(details.isConnected)musicDetailsOpen=details.open;};
  const selector=select(MUSIC_MODES,config.flow.style,v=>touch('flow.style',MUSIC_MODES.findIndex(([id])=>id===v)/(MUSIC_MODES.length-1)));
  const groups=[
   ['Techno',['techno','minimal','acid','melodic','hardtechno']],
   ['Tekno e hardcore',['hardtek','hardcore']],
   ['House',['house','deep','techhouse']],
   ['Trance',['trance','psytrance']],
   ['Break e bass',['breakbeat','jungle','dubstep']],
   ['Altri stili',['ambient','classical','orchestral','metal','metalcore','rap','trap','samba','baile','bossa']]
  ];
  const byStyle=new Map(Array.from(selector.options,o=>[o.value,o]));
  for(const [label,keys] of groups){
   const group=el('optgroup');group.label=label;
   for(const key of keys)group.append(byStyle.get(key));
   selector.insertBefore(group,byStyle.get('off'));
  }
  for(const key of ['autoTechno','autoFast'])selector.insertBefore(byStyle.get(key),selector.querySelector('optgroup'));
  selector.title='BPM alti cerca hard techno, hardtek, hardcore, trance, psytrance e drum & bass. Automatico usa il ritmo e il timbro. Se il file indica un genere, Flow lo usa come punto di partenza. Scegli uno stile per mantenerlo.';
  selector.append(byStyle.get('off'));
  selector.value=config.flow.style;
  selector.dataset.control='flow.style';controlNodes.set('flow.style',{select:selector});
  const styleBox=el('div','pg-music-style'),styleStatus=el('output');
  styleStatus.dataset.styleReport='';styleBox.append(field('Stile musicale',selector),learnButton('flow.style'),styleStatus);
  const hint=el('p','pg-help','Flow sceglie le assegnazioni di ogni scena e sincronizza i cambi con la musica.');
  box.append(line,styleBox,levels,hint,details);
  let score;
  flowMusicReadout=()=>{
   const input=engine.localPulse&&engine.audio;
   const status=input?{active:true,pending:false,signal:!!engine.audioLevels?.signal,
    state:'local',label:input.player?(input.player.paused?'In pausa':'File audio'):'Microfono'}:musicStatus();
   const {pending,active}=status,enabled=engine.flow.autoMusic;
   const sounding=active&&status.signal!==false;
   for(const {led,key} of spectrum){
    const value=sounding?Math.min(1,Math.max(0,engine.audioLevels?.[key]||0)):0;
    const mark=Math.round(value*100)+'%';
    if(led.style.getPropertyValue('--input')!==mark)led.style.setProperty('--input',mark);
   }
   levels.hidden=!active;
   auto.checked=enabled;
   styleBox.hidden=!enabled;
   const estimate=engine.flow.style.result,style=config.flow.style;
   const report=style==='off'?'Solo risposta ai segnali':!autoStyle(style)?'Stile fisso · '+(MUSIC_MODES.find(([id])=>id===style)?.[1]||''):
    !active?'Riconoscimento locale · collega l’audio o scegli un file':!sounding?'In attesa di suono':
    estimate?.source==='file'?'Genere nel file · '+estimate.label:
    estimate?.source==='timbre'?(estimate.features?.tag?'File e timbro · ':estimate.confidence<.67?'Stima incerta · ':'Timbro e ritmo · ')+estimate.label:
    estimate?.profile?'Stima ritmica · '+estimate.label:'Analizzo ritmo e timbro…';
   if(styleStatus.textContent!==report)styleStatus.textContent=report;
   morph.hidden=!enabled;
   const amount='Evoluzione forma · '+Math.round(musicSettings.evolution)+'%';
   if(morph.textContent!==amount)morph.textContent=amount;
   connect.disabled=false;
   const caption=status.state==='test'?'Ferma prova':pending?'Annulla':active?'Scollega':'Collega audio PC';
   if(connect.textContent!==caption)connect.textContent=caption;
   const tempo=sounding&&engine.musicBpm?Math.round(engine.musicBpm)+' BPM':status.state==='idle'?'Scollegato':status.label||(active?'In ascolto':'Scollegato');
   meter.title=status.label||tempo;meter.dataset.signal=String(sounding);
   if(meter.textContent!==tempo)meter.textContent=tempo;
   const id=config.mix<.5?'A':'B';
   const selected=active&&enabled?engine.flow.audioAssignments(engine.decks[id],id):null;
   details.hidden=!selected;
   hint.hidden=!!selected;
   const text=enabled&&engine.flow.single?'La musica guida la trasformazione. Anche in silenzio puoi premere Evolvi per cambiare direzione senza ripartire.':enabled?'Flow sceglie le assegnazioni di ogni scena e sincronizza i cambi con la musica.':'Regola la risposta e le assegnazioni dal menu Audio PC.';
   if(!hint.hidden&&hint.textContent!==text)hint.textContent=text;
   if(!selected)return;
   if(score!==selected){
    score=selected;list.replaceChildren();
    summary.textContent='Scena '+id+' · '+score.rows.length+' assegnazioni automatiche';
    for(const row of score.rows){
     const item=el('div','pg-flow-route',musicRowLabel(row));
     item.title=row.reversible?'Si muove nei due sensi seguendo la frase musicale':row.amount<0?'Il valore diminuisce':'Il valore aumenta';
     const bar=el('span');bar.setAttribute('aria-hidden','true');item.append(bar);
     list.append(item);
    }
   }
   if(!details.open)return;
   for(let i=0;i<score.rows.length;i++){
    const v=score.values[i],signed=v?.depth||0,amount=Math.abs(score.rows[i].amount)||1;
    const bar=list.children[i].lastChild.style;
    const reach=Math.min(100,Math.round(10000*Math.abs(signed)/amount));
    bar.setProperty('--bar',signed<0?'#ff8b67':'#6bdbce');
    bar.setProperty('--left',signed<0?(100-reach)+'%':'0%');
    bar.setProperty('--level',reach+'%');
   }
  };
  return box;
 }
 const tallFlow=matchMedia('(min-width:1050px) and (min-height:821px)');
 let positionLook;
 tallFlow.addEventListener('change',()=>positionLook?.());
 // Built once: renderFlow() rebuilds its panel, and a preparation in progress keeps its button.
 function warmButton(){
  if(warmButton.node)return warmButton.node;
  const warm=warmButton.node=button('Prepara le scene',async()=>{
   const bank=engine.decks[engine.config.flow.singleDeck];
   if(bank?.warming){bank.cancelWarm=true;warm.textContent='Interrompo…';return;}
   if(warm.disabled)return;let n=0;warm.textContent='Interrompi';
   try{n=await engine.warmJourney(undefined,undefined,(i,total)=>{warm.textContent=total?'Interrompi · '+i+' / '+total:'Interrompi';});}
   finally{warm.disabled=true;warm.textContent=n<0?'Preparazione interrotta':n?'Varianti pronte · '+n:'Attendi la scena';setTimeout(()=>{warm.textContent='Prepara le scene';warm.disabled=false;},2600);}
  });
  warm.dataset.flowPrepare='';
  warm.title='Prima del live, prepara i materiali e gli effetti previsti nei prossimi venti minuti. La scena resta ferma. Musica ed Evolvi possono introdurre altre varianti.';
  return warm;
 }
 function renderFlow(){
  let lookSource;
  const heading=el('div','vj-flow-head'),title=el('h2','','Flow'),cues=el('span','vj-sequence-id');
  heading.append(title,cues);flowPanel.replaceChildren(heading);const f=config.flow;
  const single=engine.flow.single;
  flowPanel.dataset.directorState=single?f.singleDeck:engine.flow.manualBlending?'blend':'auto';
  const surface=moodSurface(()=>flowMood(f),(x,y)=>adjustOnly(()=>{setFlowMood(f,x,y);changed();}));
  context(surface,'Direzione',()=>[assignItem('flow.moodX'),assignItem('flow.moodY')]);
  const locks=el('div','pr-holds');
  for(const [key,name,hint] of [
   ['mode','Scena','Mantieni il banco in onda. Disattiva per lasciare a Flow i cambi di scena.'],
   ['holdEvolution','Evoluzione','Ferma le trasformazioni automatiche. Animazioni e risposta musicale restano vive.'],
   ['backgroundLock','Sfondo','Mantieni lo stesso fondale su entrambi i banchi, anche al cambio di scena.']]){
   const b=button(name,()=>touch('flow.'+key,+!target('flow.'+key).get()));
   b.dataset.hold=key;b.setAttribute('aria-label','Blocca '+name.toLowerCase());b.title=hint;
   context(b,name,()=>[assignItem('flow.'+key)]); locks.append(b);
  }
  const lockLine=el('div','pr-lock-line');lockLine.append(el('span','','Blocca'),locks);
  const controlState=el('div','pr-status');
  const resume=button('Riprendi auto',()=>{
   for(const key of ['flow.paused','flow.holdEvolution','flow.mode'])inputs?.manual(key);
   if(engine.flow.resumeAuto()){render();changed();}
  });
  resume.dataset.resumeAuto='';resume.title='Lascia a Flow sia i cambi di scena che le trasformazioni. Il blocco dello sfondo rimane invariato.';
  controlState.append(el('strong','',''),resume);
  const bg=el('div','pr-backdrop'),swatch=el('input');swatch.type='color';swatch.setAttribute('aria-label','Colore dello sfondo');
  swatch.oninput=()=>{adjustBackdrop(engine,swatch.value);changed();};
  const shuffle=button('Varia sfondo',()=>touch('flow.shuffleBackground',1));
  shuffle.dataset.bgShuffle='';shuffle.title='Scegli un nuovo gradiente. Tutte le impostazioni del soggetto restano invariate.';
  const release=button('Automatico',()=>touch('flow.backgroundLock',0));
  release.dataset.bgReset='';release.title='Riprendi lo sfondo della scena e le sue variazioni automatiche';
  bg.append(swatch,shuffle,release);context(shuffle,'Varia sfondo',()=>[assignItem('flow.shuffleBackground')]);
  flowPanel.classList.toggle('is-solo',single);
  flowPanel.append(controlState,lockLine,surface,bg);
  if(single){
   const tools=el('div','pg-single-source'),id=f.singleDeck;
   const edit=button('Parametri',()=>openParameters(f.singleDeck));
   edit.disabled=!engine.decks[id];edit.dataset.soloEdit='';
   const fromEditor=button('Dall’editor',async()=>{
    const id=f.singleDeck;
    if(!engine.flow.single||engine.pending[id])return;
    if(await loadScene(id,{...entry,playing:true})){f.originPhase=entry.phase||0;engine.flow.next();changed();}
   });
   fromEditor.title='Riparti dalla creazione aperta nell’editor';
   const current=el('strong','',engine.decks[id]?.name||'Preparo la scena…');
   tools.append(current,edit,warmButton());lookSource=fromEditor;
   flowPanel.append(tools);
  }
  const choices=el('div','pg-grid');
  for(const [key,name,list]of [['cameraMode','Camera',FLOW_CAMERA_MODES],['growth',single?'Crescita':'Crescita nelle nuove scene',FLOW_GROWTH],['colors','Palette',FLOW_COLORS]]){
   const control='flow.'+key;
   const s=select(list,f[key],value=>touch(control,list.findIndex(([id])=>id===value)/(list.length-1)));
   s.dataset.control=control;controlNodes.set(control,{select:s});
   const box=el('div','pg-choice');box.append(field(name,s),learnButton(control));choices.append(box);
  }
  const preflight=button('Prepara live',()=>{engine.flow.prepareLive();sync();});
  preflight.dataset.flowPreflight='';
  const prepLine=el('div','pg-preflight'),prepText=el('span');prepText.setAttribute('role','status');
  prepLine.append(preflight,prepText);

  if(single)choices.firstElementChild.remove();
  choices.classList.add('flow-options');
  const growth=growthTools(single?[f.singleDeck]:['A','B']);
  if(single){
   // Put the parameter shortcut beside the automatic growth rule.
   const rule=choices.querySelector('[data-control="flow.growth"]').closest('.pg-choice');
   const jump=growth.firstElementChild;
   jump.textContent='Regola';jump.title='Regola i parametri della crescita';jump.setAttribute('aria-label',jump.title);
   rule.append(jump);
  }
  const look=fold('Palette, crescita e varianti',choices);flowPanel.append(look);
  if(!single)flowPanel.append(growth);
  const variants=el('details','pg-variants'),seed=numeric(f.seed,0,4294967295,1,value=>{f.seed=value;f.step=0;changed();});variants.append(el('summary','','Varianti della sequenza'),field('Seme',seed),button('Nuova sequenza',()=>{f.seed=crypto.getRandomValues(new Uint32Array(1))[0];f.step=0;seed.value=f.seed;engine.flow.next();changed();}));
  const palette=choices.lastElementChild,colors=el('div','pg-flow-colors');palette.append(colors);syncFlowSwatches(colors);
  // Keep the original controls, colour pickers and MIDI targets when the
  // window crosses the desktop breakpoint, including during a performance.
  positionLook=()=>{};
  const motion=el('section','vj-controls'),morph=el('section','vj-controls');
  motion.append(el('h3','',single?'Evoluzione':'Sequenza'),slider('Velocità','flow.speed',.25,3,.05,v=>.25+v*2.75,v=>(v-.25)/2.75),slider('Intensità','flow.intensity'),slider('Varietà','flow.variety'));
  morph.append(el('h3','','Transizioni'),slider('Durata del mix','flow.mixLength',.25,2,.05,v=>.25+v*1.75,v=>(v-.25)/1.75),slider('Deformazione','flow.mixForce'));
  morph.querySelector('input').title='Regola anche la transizione in corso senza spostare il mix. Il tempo della scena resta invariato.';
  flowPanel.append(motion);
  if(!single)flowPanel.append(morph);
  {
   const ranges=el('details','pg-evolution-depths');
   ranges.append(el('summary','','Intensità per categoria'),el('p','pg-help',single?'A zero Flow lascia invariato il gruppo, anche con la musica. Le tue automazioni e assegnazioni manuali restano attive.':'A zero le variazioni di Flow si fermano per il gruppo. Ogni nuova scena conserva i propri valori e le sue automazioni.'));
   for(const [key,name] of FLOW_DEPTHS)ranges.append(slider(name,'flow.'+key));
   motion.append(ranges);
  }
  const eye=el('input');eye.type='checkbox';eye.checked=f.vision;eye.dataset.vision='';eye.onchange=()=>touch('flow.vision',+eye.checked);
  const vision=el('label','pg-vision'),status=el('span');status.dataset.visionStatus='';
  vision.title='Confronta le sagome anche se cambiano colore. Varia la forma e privilegia scene diverse da quelle recenti. Regola luce e ritmo.';
  vision.append(eye,el('b','','Analisi visiva'),status);
  const matrix=slider('Volume e fumo','flow.matrix');
  matrix.title=single?'Varietà lascia emergere granelli, fumo, fibre e crescite. Alza Volume e fumo per guidare il volume. Azzera entrambe per mantenere le famiglie iniziali.':'Passa fra superficie, membrana, reticolo, granuli e fumo. A zero conserva la materia del progetto.';
  motion.querySelector('details').append(matrix);
  const fx=slider('Intensità effetti','flow.fxAmount',0,100,1);
  fx.classList.add('pg-flow-fx');
  fx.title='Regola glitch, mosaico, ASCII e gli altri filtri delle scene e dell’uscita, anche con audio automatico. Al 100% ogni filtro mantiene il proprio livello.';
  const group=el('div','pg-fx-strip'),toggle=button('Effetti',()=>touch('flow.fxEnabled',+!f.fxEnabled),'pg-fx-toggle');
  toggle.dataset.control='flow.fxEnabled';
  toggle.setAttribute('role','switch');
  toggle.setAttribute('aria-checked',String(f.fxEnabled));
  toggle.title='Attiva o escludi i filtri. Quando li riattivi ritrovi la stessa intensità.';
  group.append(toggle,fx.querySelector('input[type=range]'));
  fx.firstElementChild.replaceWith(group);
  motion.insertBefore(fx,motion.querySelector('details'));
  const votes=el('div','pg-votes');
  votes.setAttribute('role','group');votes.setAttribute('aria-label','Preferenze visive del progetto');
  for(const [sign,name,title] of [[1,'Più così','Privilegia questa combinazione di forma, materia, luce e movimento'],[-1,'Meno così','Riduci la frequenza di combinazioni simili'],[0,'Annulla','Rimuovi l’ultima preferenza dal progetto']]){
   const b=button(name,()=>{engine.flow.vote(sign);changed();});
   b.title=title;b.dataset.flowVote=sign;votes.append(b);
  }
  const tally=el('output');tally.title='Ultime 16 preferenze salvate nel progetto';votes.append(tally);
  look.append(vision,votes);
  const recording=el('div','pg-flow-record');
  const rec=button('Registra video',()=>{capture.toggle();capture.update(rec);});
  rec.dataset.flowRecord='';rec.disabled=!engine.decks[config.mix<.5?'A':'B'];
  recording.append(rec,el('span','','Uscita live · senza audio'));
  const audio=flowMusicControl();
  {
   // Show the source, automatic response and transport within the first screen.
   const sources=audio.querySelector('.pg-flow-audio-line');
   if(sources){
    const body=el('details','flow-listening');
    body.append(el('summary','','Stile e risposta musicale'));
    for(const node of [...audio.children])if(node!==sources)body.append(node);
    audio.replaceChildren(sources,body);
   }
   // Audio controls remain grouped below.
  }
  const music=fold('Musica',audio);
  if(lookSource)variants.append(lookSource);
  const signal=el('output');
  music.firstChild.append(signal);
  const autoAudio=audio.querySelector('input[type=checkbox]');
  const reflectAudio=()=>{signal.textContent=f.musicAuto?'Automatica':'Manuale';};
  reflectAudio();autoAudio?.addEventListener('change',()=>{signal.textContent=autoAudio.checked?'Automatica':'Manuale';});
  motion.after(music);
  flowPanel.append(fold('Registrazione e gesti',recording,performancePad(true)));
  if(!single)flowPanel.append(prepLine);
  const live=el('div','pg-flow-transport'),actions=el('div','pg-row'),pause=button('',()=>touch('flow.paused',+!f.paused));
  pause.dataset.flowPause='';flowPause=pause;pause.append(el('span','pg-flow-pause-label','Mantieni scena'));
  const pauseGroup=el('span','pg-action');pauseGroup.append(pause,learnButton('flow.paused'));const steer=actionButton('Evolvi','flow.steer');
  steer.querySelector('button').title='Cambia direzione a partire dai valori attuali, senza riavviare o cambiare scena';
  const advance=actionButton(single?'Riparti':engine.flow.manualBlending?'Completa mix':'Prossima scena','flow.next');
  actions.append(pauseGroup);
  if(single)variants.append(advance);else actions.append(advance);
  actions.append(steer);
  flowReadout=el('p','pg-flow-status');flowReadout.setAttribute('role','status');live.append(flowReadout,actions);flowPanel.append(live);look.append(variants);desk.dock('flow',live);desk.mountScore(flowScore.node);
  if(single)return;
  const auto=el('input');auto.type='checkbox';auto.checked=f.grainMix==null;auto.onchange=()=>{f.grainMix=auto.checked?null:.5;changed();};
  variants.append(field('Distribuzione automatica',auto),slider('Granelli nella prossima scena (%)','flow.grainMix',0,100,1,v=>100*v,v=>v/100));
  controlNodes.get('flow.grainMix').auto=auto;
 }
 function renderCue(){
  const panel=el('section','pg-cue'),head=el('div','pg-cue-head'),preview=button('',()=>{expandCue=!expandCue;setExpanded();},'pg-cue-preview');
  const empty=el('span','','Anteprima'),readout=el('p','pg-help'),caption=el('strong','','Prossima scena');
  function setExpanded(){
   panel.classList.toggle('pg-cue-expanded',expandCue);preview.setAttribute('aria-expanded',String(expandCue));
   preview.title=expandCue?'Riduci anteprima fuori onda':'Ingrandisci anteprima fuori onda';
   preview.setAttribute('aria-label',preview.title);
  }
  preview.append(empty);setExpanded();
  const actions=el('div','pg-row'),generate=actionButton('Genera scena','cue.generate'),load=actionButton('Carica nel banco libero','cue.load');
  readout.setAttribute('role','status');actions.append(generate,load);
  head.append(caption,readout,actions);panel.append(preview,head);
  const settings=el('details','pg-cue-settings'),grid=el('div','pg-grid'),f=config.cue.settings;
  settings.append(el('summary','','Impostazioni di generazione'),grid);
  grid.append(choice('Mood','cue.mood',FLOW_MOODS),choice('Palette','cue.colors',FLOW_COLORS));
  const colors=el('div','pg-flow-colors');grid.lastElementChild.append(colors);
  const seed=numeric(f.seed,0,4294967295,1,value=>{f.seed=Math.floor(value);f.step=0;changed();});
  settings.append(slider('Intensità','cue.intensity'),slider('Varietà','cue.variety'),field('Seme',seed));
  settings.open=showCueSettings;settings.ontoggle=()=>{if(settings.isConnected)showCueSettings=settings.open;};
  panel.append(settings);top.append(panel);
  cueNodes={panel,preview,empty,caption,readout,settings,seed,colors,load:load.querySelector('button')};
 }
 function syncCue(){
  if(!cueNodes||desk.view()!=='scenes')return;
  const {preview,empty,caption,readout,settings,seed,colors,load}=cueNodes;
  const c=engine.cueStatus(),d=engine.cueDeckScene;
  preview.disabled=!d;
  if(document.activeElement!==seed&&seed.valueAsNumber!==config.cue.settings.seed)seed.value=config.cue.settings.seed;
  if(d&&d.canvas.parentNode!==preview){d.canvas.setAttribute('aria-label','Anteprima '+d.name);preview.replaceChildren(d.canvas);}
  if(!d&&empty.parentNode!==preview)preview.replaceChildren(empty);
  const name=c.name||'Prossima scena';
  if(caption.textContent!==name)caption.textContent=name;
  const label=c.availableDeck?'Carica in '+c.availableDeck:'Carica nel banco libero';
  if(load.firstChild.textContent!==label)load.firstChild.textContent=label;
  load.disabled=!d||!c.availableDeck||c.status==='loading';
  const note=c.status==='loading'?'Preparo l’anteprima…':c.error?c.error:
   d?(c.availableDeck?'Pronta fuori onda.':'Porta il mix su A o B per liberare un banco.'):
   'Genera una scena, poi scegli quando portarla nel mix.';
  if(readout.textContent!==note)readout.textContent=note;
  if(settings.open)syncFlowSwatches(colors,true);
  if(c.status==='saved'&&engine.decks.A&&engine.decks.B&&!engine.pending.A&&!engine.pending.B&&!engine.restoring)void engine.generateCue(true);
 }
 function loadCue(id){
  if(!engine?.loadCue(id))return false;
  sceneRequests[id]++;message('Scena pronta in '+id+'. Usa il fader o una transizione per metterla in onda.');return true;
 }
 function renderBank(id,d){
  const panel=el('details','pg-bank'),summary=el('summary','','Banco scene '+id),grid=el('div','pg-bank-grid');
  panel.append(summary,grid);
  for(let i=0;i<8;i++){
   const item=config.banks[id][i],cell=el('div','pg-slot'),load=button(item?item.name:String(i+1),()=>{if(item)loadScene(id,item);});
   load.disabled=!item;load.setAttribute('aria-label',item?'Carica '+item.name+' in '+id:'Posizione '+(i+1)+' vuota');
   if(item?.thumbnail){const img=el('img');img.src=item.thumbnail;img.alt='';load.prepend(img);}
   const store=button('+',()=>{
    if(!engine.decks[id])return;
    const value=engine.deckSnapshot(id),small=el('canvas');small.width=144;small.height=81;
    small.getContext('2d').drawImage(engine.decks[id].canvas,0,0,144,81);
    config.banks[id][i]={...value,thumbnail:small.toDataURL('image/webp',.76)};
    changed();const updated=renderBank(id,engine.decks[id]);panel.replaceWith(updated);updated.open=true;
   });
   store.setAttribute('aria-label','Conserva scena '+id+' nella posizione '+(i+1));cell.append(load,store);grid.append(cell);
  }
  return panel;
 }
 function renderEffects(){
  for(const key of controlNodes.keys())if(key.startsWith('fx.'))controlNodes.delete(key);
  effectsPanel.replaceChildren(el('summary','','Effetti e tasti'));
  const transport=el('div','pg-row');
  for(const [id,name] of [['blackout','Nero'],['strobe','Strobo'],['freeze','Fermo'],['invert','Inverti'],['impact','Colpo'],['flash','Lampo'],['rewind','Riavvolgi'],['random','Casuale']]){
   if((config.flow.enabled||director?.running)&&!directorOverlayControl(id))continue;
   const b=button(name,()=>{const t=target(id);if(t)t.set(t.kind==='action'?1:1-t.get());});b.dataset.performance=id;
   const row=el('span','pg-action');row.append(b,learnButton(id));transport.append(row);
  }
  const buses=LIVE_BUSES;
  if(!buses.some(([id])=>id===fxBus))fxBus='output';
  const bus=select(buses,fxBus,value=>{fxBus=value;renderEffects();sync();});effectsPanel.append(transport,field('Applica a',bus));
  if(config.flow.enabled){
   const restore=button('Riattiva effetti',()=>{config.flow.fxEnabled=true;if(!config.flow.fxAmount)config.flow.fxAmount=1;changed();});
   restore.dataset.restoreFx='';restore.hidden=true;
   effectsPanel.append(restore);
  }
  bColorReadout=null;controlNodes.delete('bDesaturation');controlNodes.delete('bSignal');
  if(fxBus==='B'){
   const section=el('section','pg-b-color'),head=el('div','pg-row');
   head.append(el('h3','','Colore del banco B'),monitorButton(),learnButton('preview.B'));
   bColorReadout=el('output');bColorReadout.setAttribute('aria-label','Desaturazione applicata a B');
   const signal=slider('Segnale di modulazione','bSignal',-1,1,.01,v=>2*v-1,v=>(v+1)/2);
   const scale=el('small','pg-signal-scale','−1 colore originale · 0 metà dose · +1 dose massima');
   signal.querySelector('input[type=range]').setAttribute('aria-description',scale.textContent);
   section.append(head,slider('Desaturazione massima','bDesaturation'),signal,scale,bColorReadout);
   effectsPanel.append(section);
  }
  const grid=el('div','pg-effects-grid');
  for(const [key,label] of LIVE_FILTERS){
   const busId=fxBus,path='fx.'+busId+'.'+key,level=config.liveFx[busId][key],cell=el('div','pg-effect'),press=button(label,()=>touch(path,level>0?0:.7));
   press.dataset.effect=path;press.setAttribute('aria-pressed',String(level>0));
   const swatch=el('span','pg-live-fx-swatch');
   swatch.setAttribute('aria-hidden','true');swatch.style.setProperty('--swatch-y',(100*FINISH_ORDER.indexOf(key)/(FINISH_ORDER.length-1))+'%');
   press.prepend(swatch);
   press.onclick=()=>{const t=target(path);if(t)touch(path,t.get()>0?0:.7);};
   const amount=numeric(level*100,0,100,1,value=>touch(path,value/100));amount.setAttribute('aria-label',label+' · quantità (%)');
   const valueBox=el('span','pg-live-value');valueBox.append(amount,el('small','pg-unit','%'));
   controlNodes.set(path,{num:amount,read:v=>Math.round(v*100)});
   const hit=button('Tieni',()=>{});hit.setAttribute('aria-label','Tieni '+label);
   const down=()=>engine?.setHeldFx(busId,key,Math.max(.5,target(path)?.get()||0)),up=()=>engine?.setHeldFx(busId,key,0);
   hit.onpointerdown=e=>{if(e.button!==0)return;hit.setPointerCapture(e.pointerId);down();};
   hit.onpointerup=hit.onpointercancel=hit.onlostpointercapture=up;
   hit.onkeydown=e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();down();}};
   hit.onkeyup=e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();up();}};hit.onblur=up;
   cell.append(press,valueBox,hit,learnButton(path));grid.append(cell);
  }
  effectsPanel.append(grid);
 }
 function patchDestinationGroups(){
  return [
   ['Mix e uscita',[['mix','Mix A/B'],['master','Livello uscita'],['variant.A','Variante A'],['variant.B','Variante B']]],
   ['Colore del banco B',[['bDesaturation','Desaturazione massima di B'],['bSignal','Segnale di modulazione di B']]],
   ['Macro',config.macros.map((macro,i)=>['macro:'+i,macro.name])],
   ...['A','B'].map(id=>['Crescita e simulazioni · '+id,Object.entries(BIO_META).map(([k,[label]])=>['param:'+id+':'+k,label+' · '+id])]),
   ...[...LIVE_BUSES].sort(([a],[b])=>a==='output'?-1:b==='output'?1:0)
    .map(([bus,name])=>[bus==='output'?'Effetti sull’uscita':'Effetti · '+name,LIVE_FILTERS.map(([id,label])=>['fx.'+bus+'.'+id,label])])
  ];
 }
 function patchDestinationName(key){
  if(numericTarget(key)){
   const id=key[6],name=engine?.decks[id]?.catalog.find(p=>p.path===key.slice(8))?.name;
   return (name||CONTROL_NAMES[key.slice(8)]||key.slice(8))+' · '+id;
  }
  const [,bus,effect]=key.split('.');
  if(effect){
   const filter=LIVE_FILTERS.find(([id])=>id===effect)?.[1];
   const location=LIVE_BUSES.find(([id])=>id===bus)?.[1];
   if(filter&&location)return filter+' · '+location;
  }
  for(const [,entries] of patchDestinationGroups()){
   const entry=entries.find(([id])=>id===key);
   if(entry)return key.startsWith('macro:')?'Macro · '+entry[1]:entry[1];
  }
  return 'Destinazione';
 }
 function destinationSelect(current,fn,exclude=new Set()){
  const picker=el('select');
  const reserve=el('option','','Scegli un controllo…');reserve.value='';reserve.disabled=true;picker.append(reserve);
  for(const id of ['A','B']){
   if(unavailableInSolo('param:'+id+':volume'))continue;
   picker.add(new Option('Cerca nei parametri della scena '+id+'…','browse:'+id));
  }
  for(const [name,entries] of patchDestinationGroups()){
   const group=el('optgroup');group.label=name;
   for(const [key,text] of entries){
    if(exclude.has(key)||(routePaused(key)&&key!==current))continue;
    const label=current&&!growthTarget(key)?patchDestinationName(key):text;
    const option=el('option','',label+(routePaused(key)?' · in pausa':''));option.value=key;option.disabled=!!routePaused(key);
    group.append(option);
   }
   if(group.children.length)picker.append(group);
  }
  function choose(key){
   if(key&&numericTarget(key)&&![...picker.options].some(o=>o.value===key)){
    const option=new Option(patchDestinationName(key),key);
    option.disabled=!!routePaused(key);picker.add(option,1);
   }
   picker.value=key;
  }
  let previous=current;choose(current);
  picker.onchange=()=>{
   if(!picker.value.startsWith('browse:')){previous=picker.value;fn(picker.value);return;}
   const id=picker.value.at(-1);picker.value=previous;
   if(!engine.decks[id])return message('Attendi che la scena '+id+' sia pronta.');
   openParameters(id,'shape',{exclude,apply:key=>{
    if(!picker.isConnected||routePaused(key))return;
    choose(key);previous=key;fn(key);picker.focus();
   }});
  };
  return picker;
 }
 function activeInFlow(){return config.flow.enabled||director?.running;}
 function modulationView(){return engine.flow.single?config.flow.singleDeck:activeInFlow()?'flow':'manual';}
 function unavailableInSolo(key){return flowSoloUnavailable(key,engine.decks.A&&engine.decks.B?null:soloDeck());}
 function routePaused(key){return unavailableInSolo(key)||activeInFlow()&&!flowModulationAllowed(key);}
 function renderRoutes(source,name){
  const panel=el('div','pg-links');
  const renderLinks=()=>{
   panel.replaceChildren();
   const routes=config.modulations.filter(route=>route.source===source);
   if(!routes.length)panel.append(el('p','pg-help','Nessun collegamento per '+name+'.'));
   for(const route of routes){
    const row=el('div','pg-link-line'),label=patchDestinationName(route.target);
    const destination=el('div','pg-link-name');destination.append(el('strong','',label));
    const paused=el('small','','In pausa in questa modalità');
    paused.dataset.routePaused=route.target;paused.hidden=!routePaused(route.target);destination.append(paused);
    const amount=numeric(Math.round(route.depth*100),-100,100,1,value=>{bar.value=value;amount.value=bar.value;route.depth=Number(bar.value)/100;showDepth();changed();});
    const bar=el('input');bar.type='range';bar.min=-100;bar.max=100;bar.value=amount.value;bar.setAttribute('aria-label',name+' → '+label);
    const showDepth=()=>{
     bar.style.setProperty('--pos',(Number(bar.value)+100)/2+'%');
     bar.setAttribute('aria-valuetext',bar.value+'%');
    };
    showDepth();
    bar.oninput=()=>adjustOnly(()=>{amount.value=bar.value;amount.onchange();});
    bar.disabled=amount.disabled=!!routePaused(route.target);
    destination.append(bar);
    if(source.startsWith('td')){
     const check=(key,title)=>{const box=el('input');box.type='checkbox';box.checked=!!route[key];box.onchange=()=>{route[key]=box.checked;changed();};return field(title,box);};
     destination.append(field('Da',numeric(route.low??0,0,1,.01,v=>{route.low=v;changed();})),field('A',numeric(route.high??1,0,1,.01,v=>{route.high=v;changed();})),check('smooth','Curva morbida'),check('hold','Mantieni se manca il segnale'));
    }
    const remove=button('×',()=>{
     config.modulations=config.modulations.filter(item=>item!==route);
     renderLinks();panel.querySelector('select').focus();changed();
    },'pg-link-remove');
    remove.setAttribute('aria-label','Scollega '+name+' da '+label);
    row.tabIndex=0;
    row.setAttribute('aria-label',name+' → '+label);
    context(row,name+' → '+label,()=>[
     {label:'Modifica intensità',action:()=>{amount.focus();amount.select();}},
     {label:route.depth?'Azzera intensità':'Intensità al 100%',action:()=>{amount.value=route.depth?0:100;amount.onchange();}},
     {label:'Scollega destinazione',action:()=>remove.click()}
    ]);
    row.append(destination,field('Intensità (%)',amount),remove);panel.append(row);
   }
   const add=el('div','pg-choice');
   const connect=button('Collega',()=>{
    if(!picker.value||config.modulations.length>=252)return;
    const oscillator=config.lfos[source];
    config.modulations.push({source,target:picker.value,depth:.35,rate:oscillator?.rate??.25});
    if(oscillator)oscillator.enabled=true;
    renderLinks();panel.querySelector('select').focus();changed();
   });
   const picker=destinationSelect('',()=>connect.disabled=!picker.value||config.modulations.length>=252,new Set(routes.map(route=>route.target)));
   connect.disabled=true;
   add.append(field('Collega '+name+' a…',picker),connect);panel.append(add);
  };
  renderLinks();
  return panel;
 }
 function renderModulations(){
  renderedModConfig=config;modFlowView=modulationView();
  const previousAudio=modulationPanel.querySelector('.pg-other-sources')?.open;
  const previousSettings=[...modulationPanel.querySelectorAll('.pg-track-options')].map(node=>node.open);
  modulationPanel.replaceChildren(el('summary','','LFO e sequencer'));
  const toolbar=el('div','pg-mod-toolbar'),switcher=el('div','pg-mod-switch');
  switcher.setAttribute('role','group');switcher.setAttribute('aria-label','Controlli di modulazione');
  const oscillatorView=el('div','pg-oscillator-view'),sequenceView=el('div','pg-sequencer-view');
  const show=view=>{
   if(modView==='matrix'&&view!=='matrix'){modView=view;renderModulations();return;}
   modView=view;matrix.hidden=view!=='matrix';matrixTab.setAttribute('aria-pressed',String(!matrix.hidden));if(!matrix.hidden)paintMatrix();
   oscillatorView.hidden=view!=='lfo';sequenceView.hidden=view!=='seq';
   oscillatorTab.setAttribute('aria-pressed',String(view==='lfo'));sequenceTab.setAttribute('aria-pressed',String(view==='seq'));
   sync();
  };
  selectModView=show;
  const oscillatorTab=button('LFO',()=>show('lfo')),sequenceTab=button('Sequencer',()=>show('seq'));
  const matrixTab=button('Matrice',()=>show('matrix')),matrix=el('div','pg-route-matrix');
  const paintMatrix=()=>{
   matrix.replaceChildren();
   const linked=[...new Set(config.modulations.map(r=>r.target).filter(numericTarget))];
   const destinations=[...linked.map(k=>[k,patchDestinationName(k)]),...config.macros.map((m,i)=>['macro:'+i,m.name]),['mix','Mix'],['master','Uscita'],['variant.A','Var. A'],['variant.B','Var. B'],...LIVE_FILTERS.map(([id,n])=>['fx.output.'+id,n])].filter(([key])=>!routePaused(key));
   const table=el('table'),head=el('tr');head.append(el('th','','Sorgente'));
   for(const [,name] of destinations)head.append(el('th','',name));
   table.append(head);
   const routes=new Map(config.modulations.map(r=>[r.source+'|'+r.target,r]));
   for(const [source,name] of MOD_SOURCES){
    const tr=el('tr');tr.append(el('th','',name));
    for(const [target,label] of destinations){
     const key=source+'|'+target,td=el('td');
     let route=routes.get(key);
     const set=v=>{
      if(!route){
       if(config.modulations.length>=252)return;
       const osc=config.lfos[source];if(osc)osc.enabled=true;
       route={source,target,rate:osc?.rate??.25};config.modulations.push(route);
      }
      route.depth=v/100;changed();
     };
     const title=name+' → '+label;
     const fill=()=>{
      if(!route){
       const add=button('+',()=>{set(35);fill();td.firstChild.focus();});add.setAttribute('aria-label','Collega '+title);
       td.replaceChildren(add);return;
      }
      const amount=numeric(Math.round(route.depth*100),-100,100,1,set);
      amount.setAttribute('aria-label',title+' (%)');amount.title=title+' · Canc o tasto destro per scollegare';
      const clear=e=>{e.preventDefault();e.stopPropagation();config.modulations=config.modulations.filter(r=>r!==route);route=null;fill();changed();};
      amount.oncontextmenu=clear;amount.onkeydown=e=>{if(e.key==='Delete')clear(e);};
      td.replaceChildren(amount);
     };fill();tr.append(td);
    }
    table.append(tr);
   }
   matrix.append(el('p','pg-help','Collega con + e scrivi la quantità da −100 a +100%. Canc o clic destro scollega. Il sequencer ha destinazioni proprie per ciascuna traccia.'),table);
  };
  switcher.append(oscillatorTab,sequenceTab,matrixTab);
  const preset=button('Carica '+RHYTHM_NAME,()=>{
   inputs?.release();
   seedLivePatches(config,true);
   const added=installRhythmShortcuts(config);
   if(added)recordMappingEdit(config);
   renderModulations();
   modulationPanel.querySelector('.pg-rhythm-preset').focus();
   changed();message('Ritmo base caricato · LFO e sequencer in riproduzione');
  },'pg-rhythm-preset');
  preset.title='Ricarica i collegamenti LFO e i 16 passi del Ritmo base. Conserva le assegnazioni personalizzate.';
  toolbar.append(switcher,preset);
  modulationPanel.append(toolbar,oscillatorView,sequenceView,matrix);
  const oscillators=el('div','pg-lfos');
  for(const [index,spec] of LIVE_LFOS.entries()){
   const prefix='lfo.'+(index+1),card=el('section','pg-lfo-strip'),head=el('div','pg-lfo-head');
   const key=prefix+'.enabled',on=button(spec.name,()=>touch(key,+!config.lfos[spec.source].enabled),'pg-lfo-toggle');
   on.dataset.performance=key;on.title='Attiva o disattiva '+spec.name;
   head.append(on,el('span','',spec.shape),learnButton(key));
   const graph=document.createElementNS('http://www.w3.org/2000/svg','svg');
   graph.setAttribute('viewBox','0 0 220 54');graph.setAttribute('preserveAspectRatio','none');
   graph.setAttribute('aria-label',spec.name+' · '+spec.shape);graph.setAttribute('role','img');
   graph.append(document.createElementNS(graph.namespaceURI,'path'));
   const cursor=document.createElementNS(graph.namespaceURI,'line');cursor.setAttribute('y1',0);cursor.setAttribute('y2',54);graph.append(cursor);
   card.dataset.oscillator=spec.source;
   card.tabIndex=0;card.setAttribute('aria-label',spec.name);
   context(card,spec.name,()=>[
    {label:config.lfos[spec.source].enabled?'Spegni '+spec.name:'Accendi '+spec.name,action:()=>on.click()},
    {label:'Collega destinazione…',action:()=>card.querySelector('.pg-links select').focus()},
    {label:'Ripristina frequenza ('+spec.rate.toLocaleString('it-IT')+' Hz)',action:()=>touch(prefix+'.rate',(spec.rate-LFO_RATE[0])/(LFO_RATE[1]-LFO_RATE[0]))},
    assignItem(key)
   ]);
   card.append(head,graph,renderRoutes(spec.source,spec.name),
    slider('Frequenza (Hz)',prefix+'.rate',...LFO_RATE,.01,v=>LFO_RATE[0]+v*(LFO_RATE[1]-LFO_RATE[0]),hz=>(hz-LFO_RATE[0])/(LFO_RATE[1]-LFO_RATE[0])),
    slider('Profondità complessiva (%)',prefix+'.depth',0,100,1,v=>100*v,p=>p/100));
   oscillators.append(card);
  }
  const sources=el('details','pg-other-sources');
  sources.open=!!previousAudio;sources.append(el('summary','','TouchDesigner, battito, pad XY e audio'));
  const file=el('input');file.type='file';file.accept='audio/*';file.hidden=true;
  async function startAudio(input){
   try{if(await engine?.startAudio(input,audioHost))message(input?'Audio dal file locale.':'Microfono attivo · l’audio resta sul dispositivo.');}
   catch{message('Ingresso audio non disponibile. Controlla il microfono o prova un file audio.');}
  }
  file.onchange=()=>{if(file.files[0])void startAudio(file.files[0]);};
  const audio=el('div','pg-row');
  audio.append(button('Microfono',()=>void startAudio()),button('File audio',()=>file.click()),button('Ferma audio',()=>{stopMusic();engine?.stopAudio();}),file);
  sources.append(audio,audioHost);
  const tdChoices=MOD_SOURCES.filter(([source])=>source.startsWith('td'));
  const tdRoutes=el('div'),drawTd=()=>{
   const [key,name]=tdChoices.find(([id])=>id===tdInput);
   tdRoutes.replaceChildren(renderRoutes(key,name));
  };
  const clock=el('input');clock.type='checkbox';clock.checked=config.externalClock;
  clock.onchange=()=>{config.externalClock=clock.checked;changed();};
  sources.append(field('Sequencer e battito seguono il tempo di TouchDesigner',clock));
  sources.append(field('TouchDesigner',select(tdChoices,tdInput,id=>{tdInput=id;drawTd();})),tdRoutes);drawTd();
  for(const [source,name] of MOD_SOURCES.filter(([source])=>!config.lfos[source]&&!source.startsWith('td'))){
   const card=el('details','pg-source');
   card.append(el('summary','',name),renderRoutes(source,name));sources.append(card);
  }
  oscillatorView.append(oscillators,sources);
  renderSequence(sequenceView,previousSettings);
  show(modView);
 }
 function renderSequence(view,previousSettings){
  const seq=config.sequence;
  const top=el('div','pg-seq-transport');
  const run=button('',()=>touch('sequence',+!seq.enabled));
  run.append(el('span','pg-seq-play-label','Avvia sequencer'));
  run.dataset.performance='sequence';
  const timing=el('div','pg-seq-timing'),tempo=el('span','pg-seq-tempo');
  const division=select(SEQ_DIVISIONS.map(n=>[n,'1/'+(n*4)+' · '+n+(n===1?' passo per battito':' passi per battito')]),
   seq.division,v=>touch('sequence.division',SEQ_DIVISIONS.indexOf(+v)/(SEQ_DIVISIONS.length-1)));
  division.dataset.sequenceDivision='';
  timing.append(field('Suddivisione',division),learnButton('sequence.division'));
  top.append(run,learnButton('sequence'),tempo,timing);view.append(top);
  view.append(el('p','pg-seq-hint','Scegli un controllo per ogni traccia e accendi i passi su cui vuoi farlo intervenire.'));
  for(const [index,track] of sequenceTracks(seq).entries()){
   const card=el('section','pg-track'),head=el('div','pg-track-head'),label='Traccia '+(index+1);
   card.dataset.sequenceTrack=index;
   card.tabIndex=0;card.setAttribute('aria-label',label);
   const muteKey=sequenceControl(index,'muted');
   const mute=button('Silenzia',()=>touch(muteKey,+!track.muted),'pg-track-mute');
   mute.dataset.performance=muteKey;mute.setAttribute('aria-label','Silenzia '+label.toLowerCase());
   const title=el('strong','',label),targetField=field('Controllo della '+label.toLowerCase(),
    destinationSelect(track.target,value=>{track.target=value;changed();}));
   targetField.firstChild.classList.add('pg-visually-hidden');
   head.append(title,targetField,mute,learnButton(muteKey));
   const feedback=el('p','pg-track-status');feedback.dataset.trackStatus='';
   card.append(head,feedback);
   const grid=el('div','pg-seq-grid');
   const pattern=fn=>{
    const previous=track.steps.slice();
    for(let i=0;i<previous.length;i++)track.steps[i]=fn(i,previous);
    changed();
   };
   for(let group=0;group<4;group++){
    const block=el('div','pg-seq-block');
    for(let i=group*4;i<(group+1)*4;i++){
     const key=sequenceControl(index,i),pad=button(i+1,()=>touch(key,+!track.steps[i]));
     pad.dataset.sequenceStep=i;pad.dataset.performance=key;pad.setAttribute('aria-label',label+' · passo '+(i+1));block.append(pad);
     context(pad,label+' · passo '+(i+1),()=>[
      {label:track.steps[i]?'Spegni passo':'Accendi passo',action:()=>pad.click()},
      {label:'Ripeti ogni 4 passi da qui',action:()=>pattern(j=>j%4===i%4)},
      assignItem(key)
     ]);
    }
    grid.append(block);
   }
   const settings=el('details','pg-track-options'),actions=el('div','pg-row');
   settings.open=!!previousSettings[index];
   context(card,label,()=>[
    {label:track.muted?'Riattiva traccia':'Silenzia traccia',action:()=>mute.click()},
    {label:'Cambia destinazione…',action:()=>targetField.querySelector('select').focus()},
    {label:'Copia i 16 passi',action:()=>{copiedSteps=track.steps.slice();message('Passi copiati da '+label.toLowerCase());}},
    {label:'Incolla i 16 passi',disabled:!copiedSteps,action:()=>pattern(i=>copiedSteps[i])},
    {label:'Sposta di un passo a sinistra',action:()=>pattern((i,s)=>s[(i+1)%s.length])},
    {label:'Sposta di un passo a destra',action:()=>pattern((i,s)=>s[(i+s.length-1)%s.length])},
    {label:'Svuota passi',disabled:!track.steps.some(Boolean),action:()=>pattern(()=>false)}
   ]);
   actions.append(button('Ogni 4 passi',()=>pattern(i=>i%4===0)),button('Svuota passi',()=>pattern(()=>false)));
   settings.append(el('summary','','Intensità e passi'),slider('Intensità (%)',sequenceControl(index,'depth'),0,100,1,v=>100*v,p=>p/100),actions);
   card.append(grid,settings);view.append(card);
  }
 }
 function render(){
  for(const [key,node] of controlNodes)if(!node.range||!modulationPanel.contains(node.range))controlNodes.delete(key);
  renderFlow();renderEffects();if(renderedModConfig!==config||modFlowView!==modulationView())renderModulations();top.replaceChildren();if(!config.flow.enabled)renderCue();
  for(const id of ['A','B']){
   const d=engine.decks[id],card=el('section','pg-deck'),head=el('div','pg-deck-head'),name=el('input'),state=el('small');name.type='text';name.maxLength=80;name.value=d?.name||config.decks[id].name;name.setAttribute('aria-label','Nome scena '+id);name.onchange=()=>{if(engine.decks[id])engine.decks[id].name=name.value;config.decks[id].name=name.value;changed();};head.append(el('strong','pg-letter',id),name,state);card.append(head);
   card.dataset.pgDeck=id;card.tabIndex=-1;deckNodes[id]={card,state,preview:desk.channels[id].thumb,name};
   const transport=el('div','pg-row'),play=button('Pausa',()=>touch('play:'+id,target('play:'+id).get()>.5?0:1));play.dataset.play=id;transport.append(play,learnButton('play:'+id),button('Parametri',()=>openParameters(id)),button('Modifica nell’editor',()=>editDeck(id)));card.append(transport);
   if(id==='B')transport.append(monitorButton(),button('Colore di B',()=>{fxBus='B';renderEffects();desk.choose('fx');sync();}));
   card.append(slider('Velocità '+id,'param:'+id+':speed',.25,2,.01,v=>.25+v*1.75,v=>(v-.25)/1.75));
   const sources=el('details','pg-source'),summary=el('summary','','Carica scena');sources.append(summary);
   sources.append(button('Scena dell’editor',()=>loadScene(id,entry)),button('Copia '+(id==='A'?'B':'A'),()=>{const other=engine.decks[id==='A'?'B':'A'];if(other)loadScene(id,{...other,state:sceneOnly(other.state)});}),button('Sfera semplice',()=>loadScene(id,{state:newCreation(),name:'Sfera semplice',phase:0})),button('Nuvola orbitale',()=>loadScene(id,{state:particleCreation(newCreation()),name:'Nuvola orbitale',phase:0})));
   const file=el('input');file.type='file';file.accept='.json,application/json';file.hidden=true;file.onchange=async()=>{const f=file.files[0];if(!f)return;const request=++sceneRequests[id],session=engine;try{if(f.size>2e6)throw Error('Il progetto deve essere inferiore a 2 MB.');const q=readPreset(await f.text(),f.name);if(request===sceneRequests[id]&&engine===session)await loadScene(id,q);}catch(e){if(request===sceneRequests[id]&&engine===session)message(e.message);}file.value='';};sources.append(button('Importa progetto JSON',()=>file.click()),file);
   const library=el('select');library.setAttribute('aria-label','Preset dalla moodboard · scena '+id);
   library.append(new Option('Creazioni Prisma…',''));
   for(const [,label,entries] of CREATION_GROUPS){
    const group=el('optgroup');group.label=label;
    for(const recipe of entries)group.append(new Option(recipe.name,recipe.file));
    library.append(group);
   }
   library.onchange=async()=>{
    if(!library.value)return;
    const url=library.value,session=engine,request=++sceneRequests[id];
    library.value='';
    message('Apro il preset nella scena '+id+'…');
    try{
     const response=await fetch(url);if(!response.ok)throw Error('Impossibile aprire il preset.');
     const project=readPreset(await response.json());
     if(active&&engine===session&&sceneRequests[id]===request)await loadScene(id,project);
    }catch(error){if(active&&engine===session&&sceneRequests[id]===request)message(error.message);}
   };
   sources.append(library);
   const saved=[...(api.favorites?.()||[])].sort((a,b)=>(familyName(presetFamily(a.state))+' '+a.name).localeCompare(familyName(presetFamily(b.state))+' '+b.name,'it'));if(saved.length){const s=select([['','Dai preset salvati…'],...saved.map((x,i)=>[String(i),familyName(presetFamily(x.state))+' · '+(x.name||'Preset '+(i+1))])],'',v=>{if(v!=='')loadScene(id,saved[+v]);});sources.append(s);}if(config.flow.enabled){
    const row=el('div','pr-bank-actions'),draw=button('Casuale',()=>drawScene(id)),take=button('In onda',()=>touch('take.'+id,1));
    draw.dataset.drawScene=id;take.dataset.goLive=id;
    draw.title='Genera una scena completa da zero nel banco '+id;take.title='Porta il banco '+id+' in onda con la transizione selezionata';
    const load=button('Carica',()=>{sources.open=!sources.open;if(sources.open)library.focus({preventScroll:true});});
    load.dataset.pickScene=id;context(draw,'Scena casuale',()=>[assignItem('draw.'+id)]);
    row.append(load,draw,take);sources.classList.add('pr-bank-input');head.after(row,sources);
    card.append(renderBank(id,d));
   }else card.append(sources,renderBank(id,d));
   const change=el('details','pg-mutation'),variant=select(MUTATIONS,'grains',()=>{});
   change.append(el('summary','','Varia scena'),field('Varia',variant),field('Ampiezza A e B · %',numeric(Math.round(config.variationAmount*100),10,100,1,v=>{config.variationAmount=v/100;render();changed();})),button('Avvia passaggio',()=>touch('mutate.'+id+'.'+variant.value,1)),slider('Inizio ↔ variante','variant.'+id));card.append(change);top.append(card);
  }
  mixPanel.replaceChildren(el('h2','','Transizioni'));const crossfade=slider('Mix A / B · %','mix',0,100,.1,v=>v*100,v=>v/100);crossfade.classList.add('pg-crossfader');
  const live=el('div','pg-manual-transport'),actions=el('div','pg-row');actions.append(actionButton('A subito','cut.A'),actionButton('Transizione verso A','take.A'),actionButton('Transizione verso B','take.B'),actionButton('B subito','cut.B'));
  live.append(crossfade,actions);mixPanel.append(live);if(!config.flow.enabled)desk.dock('manual',live);
  const transitions=fold('Tipo di transizione'),caption=el('output');
  transitions.firstChild.append(caption);mixPanel.append(transitions);
  const syncPads=mixPads(transitions,MIX_CHOICES,value=>touch('transition',value));
  syncMixPads=value=>{syncPads(value);const name=MIX_CHOICES.find(([key])=>key===value)?.[1]||'';if(caption.textContent!==name)caption.textContent=name;};
  syncMixPads(config.transition);
  mixPanel.append(mixerScore.node);
  const choices=el('details','pg-transition-settings'),settings=el('div','pg-transition-grid');
  settings.append(choice('Direzione','direction',TRANSITION_DIRECTIONS.wipe),choice('Andamento','curve',[['linear','Lineare'],['smooth','Morbido'],['in','Accelera'],['out','Rallenta']]),choice('Durata in','unit',[['seconds','Secondi'],['beats','Battiti']]),slider('Tempo · BPM','bpm',30,300,1,v=>30+v*270,v=>(v-30)/270));
  choices.append(el('summary','','Direzione e ritmo'),settings);choices.open=showTransitionSettings;
  choices.ontoggle=()=>{if(choices.isConnected)showTransitionSettings=choices.open;};
  mixPanel.append(slider('Durata transizione','duration',.05,64,.05,v=>.05+v*63.95,v=>(v-.05)/63.95),choices);
  const quant=el('div','pg-row'),q=el('input');q.type='checkbox';q.onchange=()=>touch('quantize',+q.checked);controlNodes.set('quantize',{check:q});quant.append(field('Avvia sul prossimo battito',q),learnButton('quantize'),button('Tap tempo',tap));settings.append(quant);
  const memories=el('section','pg-memories'),padsLive=el('div','pg-memory-pads');
  const rebuild=()=>{
   padsLive.replaceChildren();
   config.memories.forEach((saved,i)=>{
    const save=()=>{config.memories[i]=readPerformance(config);changed();rebuild();message('Memoria '+(i+1)+' salvata');};
    const pad=button((saved?'':'＋ ')+(i+1),()=>{
     if(!saved)save();else if(!recallMemory(engine,i))message('Passa a Manuale per richiamare la memoria.');
    });
    pad.dataset.memory=i;pad.title=saved?'Richiama · tasto destro per sostituire o eliminare':'Salva macro ed effetti';
    pad.setAttribute('aria-label',pad.title+' '+(i+1));
    context(pad,'Memoria '+(i+1),()=>[{label:'Salva valori attuali',action:save},{label:'Svuota',action:()=>{config.memories[i]=null;changed();rebuild();}}]);
    padsLive.append(pad);
   });
  };rebuild();
  const locks=el('details');locks.append(el('summary','','Escludi dal richiamo'));
  [...config.macros.map(m=>m.name),'Effetti'].forEach((label,i)=>{
   const check=el('input');check.type='checkbox';check.checked=config.memoryLocks[i];
   check.onchange=()=>{config.memoryLocks[i]=check.checked;changed();};locks.append(field(label,check));
  });
  memories.append(performancePad(false));
  memories.append(el('h3','','Memorie · macro ed effetti'),padsLive,field('Durata in battiti',numeric(config.memoryBeats,0,32,.25,v=>{config.memoryBeats=v;changed();})),locks);
  const rack=el('section','pg-live-rack'),strip=el('div','pg-quick-macros'),hits=el('div','pg-live-hits');
  config.macros.forEach((m,i)=>{
   const key='macro:'+i,slider=el('input');slider.type='range';slider.min=0;slider.max=1000;slider.step=1;
   slider.dataset.quick=key;slider.setAttribute('aria-label',m.name);
   slider.oninput=()=>touch(key,slider.valueAsNumber/1000);
   slider.ondblclick=()=>openMacro(i);
   const item=field(m.name,slider);item.title=m.name+' · doppio clic per configurare';strip.append(item);
  });
  for(const [id,title] of LIVE_FILTERS){
   const b=button(title,()=>{});b.title='Tieni premuto per applicare '+title.toLowerCase()+' in uscita';
   const down=()=>engine?.setHeldFx('output',id,Math.max(.7,config.liveFx.output[id]));
   const up=()=>engine?.setHeldFx('output',id,0);
   b.onpointerdown=e=>{if(e.button===0){b.setPointerCapture(e.pointerId);down();}};
   b.onpointerup=b.onpointercancel=b.onlostpointercapture=b.onblur=up;
   b.onkeydown=e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();down();}};
   b.onkeyup=up;
   b.ondblclick=()=>{const key='fx.output.'+id;touch(key,config.liveFx.output[id]?0:.7);};
   b.dataset.liveHit=id;b.title+=' · doppio clic per fissare o liberare';hits.append(b);
  }
  rack.append(strip,hits);mixPanel.append(fold('Macro ed effetti',rack),fold('Memorie di esecuzione',memories));
  macrosPanel.replaceChildren(el('h2','','Macro'));const grid=el('div','pg-macro-grid');config.macros.forEach((m,i)=>{const c=el('section','pg-macro');c.append(slider(m.name,'macro:'+i),button(m.routes.length===1?'1 parametro · configura':m.routes.length+' parametri · configura',()=>openMacro(i),'quiet'));grid.append(c);});macrosPanel.append(grid);
  const xy=el('div','pg-xy');xy.tabIndex=0;xy.setAttribute('role','group');xy.setAttribute('aria-label','Pad XY · controlli macro');const dot=el('span');xy.append(dot);const move=e=>{const rect=xy.getBoundingClientRect();touch('macro:'+config.xyX,clamp((e.clientX-rect.left)/rect.width));touch('macro:'+config.xyY,1-clamp((e.clientY-rect.top)/rect.height));dot.style.left=(config.macros[config.xyX].value*100)+'%';dot.style.top=((1-config.macros[config.xyY].value)*100)+'%';};xy.onpointerdown=e=>{if(e.button!==0)return;xy.setPointerCapture(e.pointerId);move(e);};xy.onpointermove=e=>{if(xy.hasPointerCapture(e.pointerId))move(e);};xy.onkeydown=e=>{if(!e.key.startsWith('Arrow'))return;e.preventDefault();const x=e.key==='ArrowLeft'||e.key==='ArrowRight',i=x?config.xyX:config.xyY;touch('macro:'+i,clamp(config.macros[i].value+(e.key==='ArrowLeft'||e.key==='ArrowDown'?-.02:.02)));};
  const xyBox=el('div','pg-xy-box'),macroOptions=config.macros.map((m,i)=>[i,m.name]);xyBox.append(xy,field('X',select(macroOptions,config.xyX,v=>{config.xyX=+v;changed();})),field('Y',select(macroOptions,config.xyY,v=>{config.xyY=+v;changed();})));macrosPanel.append(xyBox);
  details.replaceChildren(el('h2','','Uscita'),slider('Livello uscita · %','master',0,100,.1,v=>v*100,v=>v/100));
  const quality=el('section');quality.append(el('h3','','Risoluzione'),field('Altezza uscita',select([[360,'360 px'],[540,'540 px'],[720,'720 px'],[1080,'1080 px']],config.resolution,v=>{config.resolution=+v;for(const id of ['A','B'])engine.refresh(id);changed();})));const auto=el('input');auto.type='checkbox';auto.checked=config.autoQuality;auto.onchange=()=>{
   config.autoQuality=auto.checked;
   if(!auto.checked)engine.scale=engine.workload=1;
   for(const id of ['A','B'])engine.refresh(id);
   changed();
  };quality.append(field('Adatta risoluzione e dettaglio dei banchi',auto));
  const alpha=el('input');alpha.type='checkbox';alpha.checked=config.alphaOutput;
  alpha.onchange=()=>{config.alphaOutput=alpha.checked;for(const id of ['A','B'])engine.refresh(id);changed();};
  quality.append(field('Mantieni trasparenza delle scene',alpha),button('Apri programma senza controlli',projectOutput),el('p','pg-help','L’uscita resta fissa. Disattiva l’adattamento per calcolare le scene alla risoluzione scelta, anche se la frequenza diminuisce.'));details.append(quality);sync();
 }
 function drawMonitorB(){
  const d=engine.decks.B,n=deckNodes.B;
  if(!d||!n||shell.classList.contains('pg-clean'))return;
  // Bank B's source is a live canvas. Only sample a complete frame before
  // the next draw, otherwise a tiny thumbnail can wait for an entire scene.
  if(config.flow.enabled&&(d.renderer.completionSync||d.submitted))return;
  const large=config.previewB,now=performance.now();
  if(!large&&now-(n.bPreviewAt??-Infinity)<150)return;
  const amount=engine.bColor.amount,variant=engine.mixer.variantMix[1],stage=d.stillStage||0;
  const h=large?Math.min(config.resolution,Math.floor(4096/d.ratio)):180;
  if(n.bScene===d&&n.bFrame===d.frames&&n.bStage===stage&&n.bAmount===amount&&
   n.bVariant===variant&&n.bHeight===h&&n.bLarge===large)return;
  const canvas=large?desk.previewCanvas:n.preview;
  if(large){
   const w=Math.round(h*d.ratio);
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  }
  engine.mixer.drawDeckB(canvas,amount);
  if(large){
   const ctx=n.preview.getContext('2d'),fit=Math.min(320/canvas.width,180/canvas.height),w=canvas.width*fit,h=canvas.height*fit;
   ctx.fillStyle='#000';ctx.fillRect(0,0,320,180);ctx.drawImage(canvas,(320-w)/2,(180-h)/2,w,h);
  }
  Object.assign(n,{bScene:d,bFrame:d.frames,bStage:stage,bAmount:amount,bVariant:variant,bHeight:h,bLarge:large,bPreviewAt:now});
 }
 let taps=[];function tap(){const now=performance.now();if(now-(taps.at(-1)||0)>2200)taps=[];taps.push(now);taps=taps.slice(-5);if(taps.length>1){config.bpm=clamp(60000/((now-taps[0])/(taps.length-1)),30,300);changed();}}
 function drawPreview(id,refinedCanvas){
  const d=engine?.decks[id],n=deckNodes[id];
  if(shell.classList.contains('pg-clean'))return;
  if(engine.flow.single&&!(id==='B'&&config.previewB)&&desk.view()!=='scenes'&&desk.view()!=='mix'&&n?.source===d&&n?.sampled)return;
  if(n&&d&&n.source!==d){n.source=d;n.sampled=false;}
  if(id==='B'){drawMonitorB();if(n&&d&&n.bScene===d)n.sampled=true;return;}
  if(!d||!n||!refinedCanvas&&(d.renderer.completionSync||d.frames===n.frames))return;
  const now=performance.now();
  if(!refinedCanvas&&n.frames!==undefined&&now-(n.previewAt||0)<150)return;
  n.sampled=true;const src=refinedCanvas||d.canvas,ctx=n.preview.getContext('2d'),fit=Math.min(320/src.width,180/src.height),w=src.width*fit,h=src.height*fit;
  ctx.fillStyle='#000';ctx.fillRect(0,0,320,180);ctx.drawImage(src,(320-w)/2,(180-h)/2,w,h);n.frames=d.frames;n.previewAt=now;
 }
 function syncRange(key,n,t){
    const v=n.read(t.get()),unit=key==='duration'?(config.unit==='beats'?'battiti':'s'):n.measure.textContent;
    if(n.measure.textContent!==unit)n.measure.textContent=unit;
    if(n.range.valueAsNumber!==v)n.range.value=v;
    n.range.style.setProperty('--pos',Math.min(1,Math.max(0,(v-Number(n.range.min))/(n.range.max-n.range.min)))*100+'%');
    const displayed=n.range.valueAsNumber;
    n.range.setAttribute('aria-valuetext',displayed.toLocaleString('it-IT')+(unit?' '+unit:''));
    if(document.activeElement!==n.num&&n.num.valueAsNumber!==displayed)n.num.value=displayed;
 }
 function sync(){if(!active||!engine||shell.classList.contains('pg-clean'))return;syncSet();
  const randomReady=engine.randomStandby.offer(engine,freshDraw,desk.view()==='scenes'&&!document.hidden,performance.now());
  for(const fold of shell.querySelectorAll('.pg-live-take[open]'))fold.locate?.();
  for(const x of mixPanel.querySelectorAll('[data-quick]')){
   const v=config.macros[+x.dataset.quick.slice(6)].value;
   x.value=1000*v;x.setAttribute('aria-valuetext',Math.round(v*100)+'%');
  }
  for(const x of mixPanel.querySelectorAll('[data-live-hit]'))x.setAttribute('aria-pressed',String(config.liveFx.output[x.dataset.liveHit]>0));
  for(const [key,n]of controlNodes){const t=target(key);if(!t)continue;if(n.auto){n.auto.checked=config.flow.grainMix==null;n.range.disabled=n.auto.checked;n.num.disabled=n.auto.checked;}if(n.range){
    syncRange(key,n,t);
   }if(n.select){if(key==='direction')syncDirection(n.select,config.transition,config.direction);else n.select.value=String(key.startsWith('flow.')?config.flow[key.slice(5)]:key.startsWith('cue.')?config.cue.settings[key.slice(4)]:config[key]);}if(n.num&&!n.range&&document.activeElement!==n.num)n.num.value=n.read(t.get());if(n.check)n.check.checked=!!config[key];}
  for(const b of shell.querySelectorAll('[data-b-monitor]')){b.hidden=false;b.disabled=!engine.decks.B;b.setAttribute('aria-pressed',String(config.previewB));}
  if(bColorReadout){
   const {signal,amount}=engine.bColor;
   const level=signal.toLocaleString('it-IT',{maximumFractionDigits:2,signDisplay:'exceptZero'});
   bColorReadout.value='Segnale '+level+' · Desaturazione applicata '+(amount*100).toLocaleString('it-IT',{maximumFractionDigits:1})+'%';
  }
  if(renderedModConfig===config&&modulationPanel.open&&!modulationPanel.hidden&&modView==='lfo'){
   for(const node of modulationPanel.querySelectorAll('[data-oscillator]')){
    const source=node.dataset.oscillator,settings=config.lfos[source],cycles=Math.max(1,Math.round(settings.rate*2));
    const graph=node.querySelector('svg'),trace=graph.firstElementChild,cursor=graph.lastElementChild;
    const shape=cycles+'/'+settings.depth;
    if(trace.dataset.shape!==shape){
     trace.setAttribute('d',Array.from({length:161},(_,i)=>(i?'L':'M')+(220*i/160).toFixed(2)+' '+(27-22*settings.depth*lfoWave(source,cycles*i/160)).toFixed(2)).join(' '));
     trace.dataset.shape=shape;
    }
    const x=(engine.lfoTurns[source]%cycles)*220/cycles;cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);
    node.classList.toggle('is-playing',settings.enabled);
   }
   for(const node of modulationPanel.querySelectorAll('[data-route-paused]'))node.hidden=!routePaused(node.dataset.routePaused);
  }
  if(renderedModConfig===config&&modulationPanel.open&&!modulationPanel.hidden&&modView==='seq'){
   const seq=config.sequence,division=modulationPanel.querySelector('[data-sequence-division]');
   if(document.activeElement!==division)division.value=seq.division;
   const run=modulationPanel.querySelector('.pg-seq-play-label'),tempo=modulationPanel.querySelector('.pg-seq-tempo');
   const title=seq.enabled?'Ferma sequencer':'Avvia sequencer';
   const timing=Math.round(engine.liveBpm||config.bpm)+' BPM · '+(16/seq.division)+' battiti';
   if(run.textContent!==title)run.textContent=title;
   if(tempo.textContent!==timing)tempo.textContent=timing;
   const tracks=sequenceTracks(seq);
   for(const row of modulationPanel.querySelectorAll('[data-sequence-track]')){
    const track=tracks[+row.dataset.sequenceTrack],paused=routePaused(track.target),status=row.querySelector('[data-track-status]');
    const hits=track.steps.filter(Boolean).length;
    const caption=track.muted?'Silenziata':paused?'In pausa in questa modalità':hits===1?'1 passo attivo':hits+' passi attivi';
    if(status.textContent!==caption)status.textContent=caption;
    row.classList.toggle('pg-track-muted',track.muted||paused);
    for(const pad of row.querySelectorAll('[data-sequence-step]')){
     const i=+pad.dataset.sequenceStep,pressed=String(track.steps[i]);
     if(pad.getAttribute('aria-pressed')!==pressed)pad.setAttribute('aria-pressed',pressed);
     pad.classList.toggle('pg-step-current',seq.enabled&&engine.step===i);
    }
   }
  }
  syncMixPads?.(config.transition);
  const gain=config.flow.enabled?(config.flow.fxEnabled?config.flow.fxAmount:0):1;
  const restore=effectsPanel.querySelector('[data-restore-fx]');
  if(restore)restore.hidden=gain>0;
  for(const b of shell.querySelectorAll('[data-effect],[data-performance]')){
   if(b.hasAttribute('data-sequence-step'))continue;
   const t=target(b.dataset.effect||b.dataset.performance);if(t?.kind==='value')b.setAttribute('aria-pressed',String(t.get()>0));
   if(b.dataset.effect){
    const [,bus,key]=b.dataset.effect.split('.'),applied=Math.max(engine.liveLevels[bus][key]||0,engine.heldFx[bus][key]||0);
    b.style.setProperty('--live-amount',Math.round(applied*gain*100)+'%');
   }
  }
  for(const id of ['A','B']){
   const d=engine.decks[id],n=deckNodes[id];if(!n)continue;
   n.state.textContent=engine.pending[id]?'Preparo…':d?(d.playing?'In riproduzione':'In pausa'):'In attesa';
   const b=n.card.querySelector('[data-play]');if(b)b.textContent=d?.playing?'Pausa':'Riproduci';
   const take=n.card.querySelector('[data-go-live]');
   if(take){
    const here=(engine.outputMix??config.mix)===(id==='A'?0:1);
    const label=here?'In onda':engine.pending[id]?'Preparo…':'Vai live';
    if(take.textContent!==label)take.textContent=label;
    take.disabled=!!engine.job||here||!engine.readyForMix(id);
    take.setAttribute('aria-pressed',String(here));
    const dice=n.card.querySelector('[data-draw-scene]');
    if(dice.classList.contains('is-ready')!==randomReady){
     dice.classList.toggle('is-ready',randomReady);
     dice.title=(randomReady?'Scena casuale pronta per il banco ':'Genera una scena completa da zero nel banco ')+id;
    }
    dice.disabled=!!engine.pending[id]&&engine.flow.loading!==id||!!engine.job;
   }
   const ready=engine.readyForMix(id),other=engine.readyForMix(id==='A'?'B':'A');
   if(n.ready!==ready||n.otherReady!==other){
    n.ready=ready;n.otherReady=other;
    for(const node of n.card.querySelectorAll('.pg-deck-head input,.pg-row>button:not([data-b-monitor]),.pg-mutation button,.pg-slot button:last-child,:scope>.pg-control input'))node.disabled=!ready;
    n.card.querySelector('.pg-source button:nth-of-type(2)').disabled=!other;
   }
   drawPreview(id);
  }
  for(const b of shell.querySelectorAll('[data-growth-deck],[data-solo-edit]'))b.disabled=!engine.readyForMix(b.dataset.growthDeck||config.flow.singleDeck);
  const deskMode=directorView||director?.running?'director':config.flow.enabled?'flow':'manual';desk.sync(engine,deskMode);
  if(deskMode!=='director'){
   if(deskMode==='manual')syncCue();
   for(const b of shell.querySelectorAll('.pg-manual-transport [data-action]'))b.disabled=!engine.readyForMix(b.dataset.action.at(-1));
   const mix=controlNodes.get('mix');
   if(mix)mix.num.disabled=mix.range.disabled=!engine.readyForMix('A')||!engine.readyForMix('B');
  }
  const playerParent=deskMode==='flow'?flowPanel.querySelector('.pg-flow-music'):modulationPanel.querySelector('.pg-other-sources');
  if(playerParent&&audioHost.parentElement!==playerParent){
   const below=deskMode==='flow'?playerParent.querySelector(':scope > .flow-listening, :scope > .pg-music-style'):null;
   playerParent.insertBefore(audioHost,below);
  }
  shell.classList.toggle('pg-flow',config.flow.enabled);flowMode.setAttribute('aria-pressed',String(deskMode==='flow'&&desk.view()!=='scenes'));manualMode.setAttribute('aria-pressed',String(deskMode==='manual'||desk.view()==='scenes'));directorButton.setAttribute('aria-pressed',String(deskMode==='director'));
  if(deskMode==='flow'){
   flowScore.update(engine);
   if(desk.view()==='flow'){
    flowMusicReadout?.();
    const label=flowPanel.querySelector('.vj-sequence-id');
    const text=engine.flow.single?'':'Scena '+String(config.flow.step+1).padStart(2,'0');
    if(label&&label.textContent!==text)label.textContent=text;
    flowPanel.querySelector('.pr-direction')?.refresh();
    const mode=flowPanel.querySelector('.pr-status');
    if(mode){
     const f=config.flow;
     const name=f.paused?'In pausa':engine.flow.manualBlending?'Mix manuale':engine.flow.sceneHeld?'Scena '+f.singleDeck+' bloccata':'Cambio automatico';
     const label=f.paused?name:name+'  ·  '+(engine.flow.evolutionHeld?'evoluzione bloccata':'evoluzione libera');
     if(mode.firstChild.textContent!==label)mode.firstChild.textContent=label;
     mode.lastChild.hidden=!f.paused&&!engine.flow.sceneHeld&&!engine.flow.evolutionHeld;
    }
    for(const node of flowPanel.querySelectorAll('[data-hold]'))node.setAttribute('aria-pressed',String(!!target('flow.'+node.dataset.hold)?.get()));
    const swatch=flowPanel.querySelector('.pr-backdrop input');
    const on=engine.decks[(engine.outputMix??config.mix)<.5?'A':'B'];
    const color=(config.flow.backgroundLock&&config.flow.backgroundStyle?.background)||on?.presented?.background||'#000000';
    if(swatch&&document.activeElement!==swatch&&swatch.value!==color)swatch.value=color;
    const reset=flowPanel.querySelector('[data-bg-reset]');if(reset)reset.disabled=!config.flow.backgroundLock;
   }
  }
  if(deskMode!=='director'&&desk.view()==='mix')mixerScore.update(engine);
  if(config.flow.enabled&&flowPanel.dataset.directorState&&flowPanel.dataset.directorState!==(engine.flow.single?config.flow.singleDeck:engine.flow.manualBlending?'blend':'auto'))renderFlow();
  const f=config.flow,fs=engine.flow.status(),visibleDeck=engine.decks[config.mix<.5?'A':'B'];
  const onAir=engine.decks[(engine.outputMix??config.mix)<.5?'A':'B'];
  for(const node of shell.querySelectorAll('[data-take-status]')){
   const seconds=engine.liveTake.deck===onAir?Math.floor(engine.liveTake.seconds):0;
   const text=(onAir===engine.decks.A?'A':'B')+' · '+seconds+' s';
   if(node.textContent!==text)node.textContent=text;
  }
  if(flowReadout){
   const toggle=flowPanel.querySelector('.pg-fx-toggle');
   if(toggle){
    toggle.setAttribute('aria-checked',String(f.fxEnabled));
    const level=controlNodes.get('flow.fxAmount');
    if(level)level.range.disabled=level.num.disabled=!f.fxEnabled;
   }
   const eye=flowPanel.querySelector('[data-vision]');
   if(eye){
    eye.checked=f.vision;
    const panel=flowPanel.querySelector('.pg-votes');
    if(panel){
     panel.hidden=!f.vision;
     const n=f.votes?.length||0,counter=panel.querySelector('output');
     if(counter.value!==String(n))counter.value=String(n);
     for(const b of panel.querySelectorAll('button'))b.disabled=b.dataset.flowVote==='0'?!n:!f.enabled||!engine.flow.journey;
    }
    const label=flowPanel.querySelector('[data-vision-status]'),text=!f.vision?'Spenta':f.paused?'In pausa':engine.flow.vision.label||'In osservazione';
    if(label.textContent!==text)label.textContent=text;
   }
   const prep=flowPanel.querySelector('[data-flow-preflight]'),bank=engine.flow.bank;
   if(prep){
    const ready=bank.status==='ready',busy=bank.status==='building'||engine.flow.requested;
    const label=ready?'Generazione libera':busy?'Annulla':'Prepara live';
    const note=ready?'Live · nuove variazioni su '+bank.slots.length+' strutture già pronte':busy?'Preparazione '+bank.done+' / 4 · '+Math.floor((performance.now()-(bank.started||performance.now()))/1000)+' s · Prossima scena salta l’attesa':'Precarica la grafica prima della performance.';
    if(prep.textContent!==label)prep.textContent=label;
    if(prep.nextElementSibling.textContent!==note)prep.nextElementSibling.textContent=note;
   }
   const upcoming=engine.decks[engine.flow.destination]?.name?.replace(/^Flow · /,'');
   const rec=flowPanel.querySelector('[data-flow-record]');
   if(rec){rec.disabled=!visibleDeck&&!capture.active;capture.update(rec);}
   const cue={manual:'Mix manuale',single:visibleDeck?.name,settle:'avvio',loading:'preparo la prossima',ready:upcoming?'Pronta · '+upcoming:visibleDeck?.name,
    transition:config.flowMixStyle?.label||'mix in corso',hold:'nuova scena',idle:'manuale'};
   const paused=engine.flow.single?'Evoluzione in pausa':f.cameraMode==='forward'?'avanzamento in pausa':'cambi in pausa';
   const caption=fs.error||(engine.flow.bank.status==='building'&&fs.phase!=='transition'?'Preparazione grafica · '+bank.done+' di 4 · Prossima scena salta l’attesa':f.paused?paused:cue[fs.phase])||visibleDeck?.name||'';
   if(flowReadout.textContent!==caption){
    flowReadout.textContent=caption;flowReadout.title=caption;
   }
  }
  if(flowPause){
   const next=shell.querySelector('[data-action="flow.next"]');
   if(next&&next.firstChild?.nodeType===3&&f.mode!=='single'){
    const text=engine.job?'Completa mix':'Prossima scena';
    if(next.firstChild.nodeValue!==text)next.firstChild.nodeValue=text;
   }
   const label=flowPause.querySelector('.pg-flow-pause-label');
   const caption=f.paused?'Riprendi':'Pausa';
   if(label.textContent!==caption)label.textContent=caption;flowPause.setAttribute('aria-pressed',String(f.paused));
  }
  syncFlowSwatches(flowPanel.querySelector('.pg-flow-colors'));
  shell.querySelector('[data-blackout]')?.classList.toggle('active',config.blackout);for(const b of shell.querySelectorAll('[data-map]')){const assigned=config.bindings[b.dataset.map],text=assigned?bindingName(assigned.input):'Assegna';if(b.textContent!==text)b.textContent=text;b.classList.toggle('assigned',!!assigned);}
  updateKeycaps(header,config.bindings,bindingName);updateKeycaps(black.parentElement,config.bindings,bindingName);if(!desk.live.hidden)updateKeycaps(desk.live,config.bindings,bindingName);
  const visiblePanel=consolePanel.querySelector('.pg-rack-panel:not([hidden])');if(visiblePanel)updateKeycaps(visiblePanel,config.bindings,bindingName);
  const gestures=[];for(const [key,b]of Object.entries(config.bindings))if(b.input.kind==='pointer'&&target(key)){
   const macro=key.match(/^macro:([0-7])$/),label=macro?config.macros[+macro[1]].name:({mix:'Mix',master:'Uscita'})[key]||shell.querySelector('[data-map="'+CSS.escape(key)+'"]')?.parentElement?.querySelector('label')?.textContent||key;
   gestures.push(bindingName(b.input)+' · '+label);
  }
  desk.showGestures(gestures);
 }
 function dialogHead(dialog,title){dialog.replaceChildren();dialog.setAttribute('aria-label',title);const head=el('header','pg-dialog-head');head.append(el('h2','',title),button('Chiudi',()=>dialog.close()));dialog.append(head);}
 function catalogOptions(id,includeColors=true){const d=engine.decks[id];return orderedControls((d?.catalog||[]).filter(x=>includeColors||x.kind!=='color')).map(x=>[x.path,x.name]);}
 function openParameters(id,initial='shape',destination=null){
  if(!destination)focusedDeck=id;
  dialogHead(parameterDialog,(destination?'Scegli una destinazione · scena ':'Parametri della scena ')+id);
  const eligible=p=>destination?p.kind==='number'&&numericTarget('param:'+id+':'+p.path)&&!destination.exclude.has('param:'+id+':'+p.path):!p.path.startsWith('ultra.');
  const search=el('input');search.type='search';search.placeholder='Cerca in tutti i parametri';search.setAttribute('aria-label','Cerca parametri scena '+id);
  const groups=[['all','Tutti i gruppi'],...Object.entries(CATEGORIES),['growth','Crescita e simulazioni']];
  // "Crescita" is a saved shortcut into the same entries, not a second catalog.
  const belongs=p=>group.value==='all'||group.value===p.group||group.value==='growth'&&
   ['Crescita botanica','Crescita e simulazioni','Motivi organici'].includes(p.section);
  const sections=()=>destination?[]:SIM_SECTIONS.filter(s=>group.value==='all'||group.value===s.group||group.value==='growth'&&s.group==='shape');
  const family=el('select');family.onchange=()=>{page=0;search.value='';draw();};
  function showFamilies(){
   family.replaceChildren(new Option('Tutte le sezioni',''));
   const names=new Set(orderedControls(engine.decks[id].catalog.filter(p=>eligible(p)&&belongs(p))).map(p=>indexParameter(p).section));
   for(const s of sections())names.add(s.title);
   for(const name of names)family.add(new Option(name,name));
   family.disabled=names.size<2;
  }
  const group=select(groups,initial,()=>{page=0;search.value='';showFamilies();draw();});
  showFamilies();
  const filters=el('div','pg-parameter-search'),list=el('div','pg-parameter-list'),pager=el('div','pg-parameter-pages'),count=el('output');
  const first=button('Precedenti',()=>{page--;draw();}),last=button('Successivi',()=>{page++;draw();});
  filters.append(search,field('Categoria',group),field('Sezione',family));
  const immediate=el('input');immediate.type='checkbox';immediate.onchange=()=>{page=0;draw();};
  const only=el('label','pg-available');only.append(immediate,'Solo pronti');
  pager.append(count,only,first,last);
  const actions=el('div','pg-parameter-tools');
  const deck=engine.decks[id];
  const resume=button('Riprendi automazioni',release);
  function release(){
   if(!deck?.audition?.size)return;
   deck.audition.clear();resume.hidden=true;
   if(engine?.decks[id]===deck)engine.refresh(id);
  }
  function stageValue(path,next){
   if(engine.decks[id]!==deck){parameterDialog.close();return;}
   if(engine.setParameter(id,path,next,true)){
    resume.hidden=!deck.audition?.size;
    const siblings=wallKeys.includes(path)?wallKeys:path==='filTintColor'?['filTintAmount']:path==='botPetalTintColor'?['botPetalTintAmount']:[];
    for(const k of siblings)if(k!==path)list.querySelector('[data-parameter="'+k+'"] .pg-param-value')?.syncValue?.(deck.state[k]);
    refreshReadouts(list.querySelectorAll('[data-combined]'),deck.state);
    changed();
   }
  }
  resume.hidden=true;resume.title='Ripristina il movimento dei parametri in prova. I valori modificati restano nella scena.';
  actions.append(resume);parameterDialog.onclose=destination?null:release;
  if(!destination&&!config.flow.enabled)actions.append(actionButton('Chiudi pelle','close.'+id),button('Aggiungi rotazione continua',()=>{
   const d=engine.decks[id];if(d){motionPreset(d.state,'turn');d.catalog=parameterCatalog(d.state);engine.refresh(id);d.playing=true;changed();draw();}
  }));
  parameterDialog.append(filters,pager,list,actions);
  let page=0;const limit=36,expanded=new Set();
  function addSimulation(section,auto){
   const valid=()=>active&&engine?.decks[id]===deck;
   const box=simulationPanel({section,live:true,read:()=>valid()?deck.state:null,
    pass:()=>deck.renderer?.ultra,
    learn:path=>deck.catalog.some(e=>e.path===path)?learnButton('param:'+id+':'+path):null,
    pick:async pass=>{
     parameterDialog.close();
     message('Seleziona una particella sul video. Esc per annullare.');
     try{return await pickRule(canvas,pass,()=>valid()&&deck.renderer?.ultra===pass)}
     finally{if(valid()&&!parameterDialog.open)parameterDialog.showModal()}
    },
    commit:(patch,history,redraw)=>{
     if(!valid()){parameterDialog.close();return}
     Object.assign(deck.state,patch);
     (config.ultraBanks??={})[id]=deck.state.ultra;
     if(redraw)deck.catalog=parameterCatalog(deck.state);
     deck.motionRevision=-1;engine.refresh(id);changed();
     if(redraw){const y=list.scrollTop,previous=family.value;expanded.add(section.id);showFamilies();family.value=previous;draw();list.scrollTop=y;}
    }
   });
   box.open=auto||expanded.has(section.id);
   box.ontoggle=()=>{if(box.isConnected)box.open?expanded.add(section.id):expanded.delete(section.id)};
   list.append(box);
  }
  function draw(){
   if(engine.decks[id]!==deck){parameterDialog.close();return;}
   list.replaceChildren();const query=search.value.trim().toLocaleLowerCase();
   family.disabled=!!query||family.options.length<3;group.disabled=!!query;
   const sim=destination?[]:(query?SIM_SECTIONS:sections()).filter(s=>query?simulationMatches(s,query):!family.value||family.value===s.title);
   const matches=orderedControls(deck.catalog.filter(p=>{
    if(!eligible(p))return false;
    if(!query&&(!belongs(p)||family.value&&family.value!==indexParameter(p).section))return false;
    return !immediate.checked||!conditionPlan(deck.state,p.path).condition;
   }),query);
   const starts=pageStarts(matches,limit);
   page=Math.max(0,Math.min(page,starts.length-1));
   const start=starts[page],end=starts[page+1]??matches.length;
   count.textContent=matches.length?(start+1)+'–'+end+' di '+matches.length:sim.length?(sim.length===1?sim[0].title:sim.length+' sezioni'):'Nessun parametro trovato';
   first.hidden=last.hidden=starts.length<=1;first.disabled=!page;last.disabled=end>=matches.length;
   list.scrollTop=0;
   if(!page)for(const s of sim)addSimulation(s,(!query&&!!family.value)||!!query&&sim.length===1);
   let lastSection='',lastTitle='';
   for(const p of matches.slice(start,end)){
    const {section:part,title,category}=indexParameter(p),prefix=query||group.value==='all'||group.value==='growth'?category+' · ':'';
    if(lastSection!==part||lastTitle!==title){
     const bar=el('div','pr-family-head');
     const heading=el('span','',prefix+part);
     if(part!==title&&!part.startsWith('Automazioni'))heading.append(el('span','pr-subtitle',' / '+title));
     bar.append(heading);attachReadout(bar,title,deck.state);
     list.append(bar);lastTitle=title;lastSection=part;
    }
    const row=el('div','pg-param'),value=readParameter(engine.decks[id].state,p.path),key='param:'+id+':'+p.path;let control;
    if(destination){
     const key='param:'+id+':'+p.path;
     const pick=button(p.name,()=>{
      if(engine.decks[id]!==deck){parameterDialog.close();return;}
      parameterDialog.close();destination.apply(key);
     },'pg-pick-param');
     pick.title=controlHelp(p.path,deck.state.engine,deck.state)||p.name;
     pick.dataset.parameter=p.path;
     const condition=conditionPlan(deck.state,p.path).condition;
     if(condition)pick.append(el('small','',condition));
     list.append(pick);continue;
    }
    if(p.kind==='color'){control=el('input');control.type='color';control.value=value;control.oninput=()=>stageValue(p.path,control.value);}
    else if(p.kind==='enum')control=select(p.values.map(x=>[x,optionLabel(p.path,x)]),value,v=>stageValue(p.path,v));
    else if(p.kind==='boolean'){control=el('input');control.type='checkbox';control.checked=value;control.onchange=()=>stageValue(p.path,control.checked);}
    else control=parameterEditor(p,value,next=>stageValue(p.path,next));
    row.append(field(p.name,control));
    const deckState=engine.decks[id].state;
    const help=controlHelp(p.path,deckState.engine,deckState);
    const info=el('details','pg-info'),description=el('p','pg-help'),summary=el('summary','','Info');
    summary.setAttribute('aria-label','Info · '+p.name);
    info.append(summary,description);row.append(info);
    function updateCondition(){
     const {condition,patch}=conditionPlan(deck.state,p.path);
     description.textContent=[help,condition].filter(x=>typeof x==='string'&&x).join(' ');
     info.hidden=!description.textContent;
     row.classList.toggle('pg-needs-source',!!condition);
     row.querySelector('.pg-activate')?.remove();
     if(!condition)return;
     const activate=button(patch?'Attiva':'Requisiti',()=>{
      if(engine.decks[id]!==deck){parameterDialog.close();return;}
      const plan=conditionPlan(deck.state,p.path);
      if(!plan.patch){info.open=!info.open;return;}
      const top=list.scrollTop;
      applyConditionPatch(deck.state,plan.patch);
      deck.catalog=parameterCatalog(deck.state);
      engine.refresh(id);changed();draw();list.scrollTop=top;
      list.querySelector('[data-parameter="'+CSS.escape(p.path)+'"] input, [data-parameter="'+CSS.escape(p.path)+'"] select')?.focus({preventScroll:true});
     },'pg-activate');
     activate.setAttribute('aria-label',activate.textContent+' · '+p.name);
     activate.title=[condition,...Object.entries(patch||{}).map(([k,v])=>conditionChangeTitle(k,v,k))].filter(Boolean).join('\n');
     row.insertBefore(activate,info);
    }
    updateCondition();row.updateCondition=updateCondition;
    if(p.kind!=='color')row.append(learnButton(key));else row.append(el('small','','Due colori via macro'));row.dataset.parameter=p.path;list.append(row);
   }}
  list.onchange=()=>{
   if(immediate.checked){const top=list.scrollTop;draw();list.scrollTop=top;return;}
   for(const r of list.children)r.updateCondition?.();
  };
  search.oninput=()=>{page=0;draw();};draw();parameterDialog.showModal();search.focus();}

 function openMacro(index){activeMacro=index;const m=config.macros[index];dialogHead(macroDialog,'Macro '+(index+1));const name=el('input');name.value=m.name;name.maxLength=40;name.onchange=()=>{m.name=name.value;changed();};macroDialog.append(field('Nome',name),el('p','pg-help','Un solo fader può guidare più parametri in A e B. I due estremi possono anche essere invertiti. I colori sfumano fra i due campioni. Aggiungere un collegamento non cambia la scena finché non muovi la macro.'));
  const routes=el('div');macroDialog.append(routes);for(const [i,r]of m.routes.entries()){
   const row=el('div','pg-route'),deck=select([['A','Scena A'],['B','Scena B']],r.deck,v=>{r.deck=v;changed();openMacroBody();}),picker=macroPicker(engine.decks[r.deck]?.catalog||[],r.path,v=>{r.path=v;const p=engine.decks[r.deck]?.catalog.find(x=>x.path===v);if(p){r.min=p.min;r.max=p.max;}changed();openMacroBody();}),param=picker.menu;row.append(field('Scena',deck),picker.box);const p=engine.decks[r.deck]?.catalog.find(x=>x.path===r.path);
   if(p?.kind==='color'){for(const key of ['from','to']){const c=el('input');c.type='color';c.value=r[key];c.oninput=()=>{r[key]=c.value;changed();};row.append(field(key==='from'?'A 0%':'A 100%',c));}}
   else if(p?.kind==='number'){
    for(const [key,label] of [['min','A 0%'],['max','A 100%']])
     row.append(field(label,parameterEditor(p,p.choices&&r[key]===p.max?p.choices.at(-1).value:r[key],v=>{r[key]=v;changed();},{slider:false,label:label+' · '+p.name})));
   }
   else if(!p)row.append(el('p','pg-help','Parametro non disponibile nella scena attuale. Scegline uno.'));
   const remove=button('Rimuovi',()=>{m.routes.splice(i,1);changed();openMacroBody();});
   row.tabIndex=0;row.setAttribute('aria-label','Macro · '+(p?.name||r.path));
   context(row,row.getAttribute('aria-label'),()=>[
    {label:'Cambia parametro…',action:()=>param.focus()},
    {label:'Inverti estremi',disabled:!p||!['color','number'].includes(p.kind),action:()=>{
     if(p.kind==='color')[r.from,r.to]=[r.to,r.from];
     else [r.min,r.max]=[r.max,r.min];
     changed();openMacroBody();
    }},
    {label:'Rimuovi collegamento',action:()=>remove.click()}
   ]);
   row.append(remove);routes.append(row);
  }
  macroDialog.append(button('Aggiungi parametro',()=>{if(m.routes.length>=16)return message('Massimo 16 parametri per macro.');m.routes.push({deck:'A',path:'scale',min:.5,max:1.7,from:'#000000',to:'#ffffff'});changed();openMacroBody();}));if(!macroDialog.open)macroDialog.showModal();
 }
 function openMacroBody(){openMacro(activeMacro);}
 macroDialog.addEventListener('close',()=>{renderModulations();render();changed();});
 function sequenceMappingOptions(){
  return sequenceTracks(config.sequence).flatMap((track,index)=>{
   const name='Traccia '+(index+1);
   return [
    [sequenceControl(index,'muted'),name+' · silenzia'],
    [sequenceControl(index,'depth'),name+' · intensità'],
    ...track.steps.map((_,i)=>[sequenceControl(index,i),name+' · passo '+(i+1)])
   ];
  });
 }
 function mappingCatalog(){const fixed=[...FLOW_DEPTHS.map(([k,label])=>['flow.'+k,'Flow · ampiezza · '+label]),['flow.mode','Flow · blocca scena'],['flow.holdEvolution','Flow · blocca evoluzione'],['flow.moodX','Flow · geometrico / organico'],['flow.moodY','Flow · energia'],['flow.backgroundLock','Flow · blocca sfondo'],['flow.shuffleBackground','Flow · cambia sfondo'],['draw.A','Scena casuale in A'],['draw.B','Scena casuale in B'],['flow.style','Flow · stile musicale'],['preview.B','Monitor B'],['bDesaturation','Desaturazione massima di B'],['bSignal','Segnale di modulazione di B'],['cue.generate','Scena casuale nel banco fuori onda'],['cue.load','Porta in onda il banco opposto'],['cue.mood','Prossima scena · mood'],['cue.colors','Prossima scena · palette'],['cue.intensity','Prossima scena · intensità'],['cue.variety','Prossima scena · varietà'],['flow.enabled','Flow · blocca scena (vecchia mappa)'],['flow.fxEnabled','Flow · attiva effetti'],['flow.fxAmount','Flow · intensità effetti'],['flow.vision','Flow · analisi visiva'],['flow.matrix','Flow · materia 3D'],['flow.musicAuto','Flow · audio automatico'],['flow.growth','Flow · crescita nelle nuove scene'],['flow.cameraMode','Flow · camera'],['flow.mood','Flow · mood'],['flow.colors','Flow · palette'],['flow.speed','Flow · velocità'],['flow.mixLength','Flow · durata del mix'],['flow.mixForce','Flow · deformazione del mix'],['flow.intensity','Flow · intensità'],['flow.variety','Flow · varietà'],['flow.grainMix','Flow · granelli nella prossima scena'],['flow.paused','Flow · pausa'],['flow.steer','Flow · evolvi'],['flow.next','Flow · prossima scena'],['mix','Mix A/B'],['take.A','Transizione verso A'],['take.B','Transizione verso B'],['cut.A','A subito'],['cut.B','B subito'],['transition','Tipo transizione'],['direction','Direzione tendina'],['curve','Andamento'],['duration','Durata'],['unit','Secondi / battiti'],['bpm','BPM'],['quantize','Partenza sul battito'],['master','Livello uscita'],['blackout','Nero'],['close.A','Chiudi pelle A'],['close.B','Chiudi pelle B'],['play:A','Riproduzione A'],['play:B','Riproduzione B'],...config.macros.map((m,i)=>['macro:'+i,'Macro · '+m.name]),['freeze','Fermo'],['invert','Inverti'],['flash','Lampo'],['rewind','Riavvolgi'],['strobe','Strobo'],['impact','Colpo'],['random','Casuale'],['sequence','Sequencer'],['sequence.division','Sequencer · divisione'],...[1,2].flatMap(n=>[['enabled','Attivo'],['rate','Frequenza'],['depth','Profondità']].map(([key,label])=>['lfo.'+n+'.'+key,'LFO '+n+' · '+label])),...sequenceMappingOptions(),...LIVE_BUSES.flatMap(([id,name])=>LIVE_FILTERS.map(([key,label])=>['fx.'+id+'.'+key,name+' · '+label])),...['A','B'].flatMap(id=>[['variant.'+id,'Inizio ↔ variante '+id],...MUTATIONS.map(([k,n])=>['mutate.'+id+'.'+k,'Varia '+id+' · '+n])])];for(const id of ['A','B'])for(const [p,n]of catalogOptions(id,false))fixed.push([`param:${id}:${p}`,id+' · '+n]);return fixed;}
 function openMapping(key,notice=''){
  targetKey=key;inputs.learning=null;
  if(!mapDialog.open)inputs.release();
  const catalog=mappingCatalog().filter(([id])=>availableControl(id));
  drawMappingDialog({dialog:mapDialog,config,inputs,catalog,key,redraw:openMapping,changed,notice});
 }
 mapDialog.addEventListener('close',()=>{if(inputs)inputs.learning=null;});
 function freshDraw(){return manualFlowScene(randomFlowSettings(config.flow),engine.ratio);}
 async function drawScene(id){
  if(!active||!['A','B'].includes(id)||engine.pending[id]&&engine.flow.loading!==id)return false;
  if(engine.job||engine.restoring)return false;
  const draw=engine.randomStandby.take(engine,freshDraw);
  return loadScene(id,draw);
 }
 async function loadScene(id,snapshot,initial=false){if(!active)return false;
  if(config.flow.enabled&&!initial){
   if(engine.job){message('Attendi la fine del mix prima di sostituire un banco.');return false;}
   engine.flow.setSceneHold(true);
  }
  const session=engine;sceneRequests[id]++;if(director?.running)director.stop();message('Preparo la scena '+id+'. Il mix attuale resta visibile.');
  const ok=await engine.load(id,{...snapshot,state:sceneOnly(snapshot.state)});
  if(!active||session!==engine)return false;
  if(ok){
   if(!initial)engine.flow.manualLoaded(id);
   render();changed();message('Scena '+id+' pronta · '+engine.decks[id].name);
  }
  return ok;
 }
 function notify(kind,id,detail){if(!active)return;if(kind==='monitor'){drawMonitorB();return;}if(kind==='frame'||kind==='refined'){drawPreview(id,kind==='refined'?engine.still.renderer.canvas:null);return;}if(kind==='error'||kind==='notice')message(detail);else if(kind==='flow'||kind==='cue'){changed();}else if(kind==='ready'){
   if(config.flow.enabled&&engine.decks[id]?.generated&&deckNodes[id]){
    const n=deckNodes[id];n.frames=n.bScene=undefined;
    n.name.value=engine.decks[id].name;
    sync();
   }else{render();changed();}
  }else if(kind==='loading')sync();else if(kind==='transition-end'){changed();message('Transizione completata.');}else if(kind==='stats'&&performance.now()-messageAt>4500){
   const {fps,sourceFps,outputFps,sceneGapMs}=engine.stats;
   const mix=Math.round(outputFps??fps),scene=Math.round(sourceFps??fps);
   const detail=sceneGapMs>80?' · pausa '+sceneGapMs+' ms':engine.scale<1||engine.workload<1?' · anteprima adattiva':'';
    status.textContent=scene+' fps scena · '+mix+' fps mix'+detail;}}
 async function open(source){if(active||opening)return;opening=true;directorView=false;opener.disabled=true;try{
   const fresh=canvas.cloneNode();
   const note=setTimeout(()=>api.toast('Preparo il mixer…'),350);
   try{await prepareMixer(fresh);}finally{clearTimeout(note);}
   await api.suspend();entry=api.getSnapshot();config=normalizePlayground(entry.state.playground)||defaultPlayground(entry);for(const id of ['A','B'])if(!Number.isFinite(config.decks[id].state.volume))config.decks[id]={name:entry.name,state:sceneOnly(entry.state),phase:entry.phase,playing:true};
   if(new URL(location.href).searchParams.get('quality')==='native'){
    config.autoQuality=false;
    config.resolution=1080;
   }
   const savedProject=entry.state.playground;
   if(!savedProject?.flow?.enabled&&savedProject?.decks){
    // A legacy performance already has two user-supplied banks. Restore
    // them as a held set, including a hand-mixed intermediate position.
    Object.assign(config.flow,{enabled:true,paused:false,mode:'single',manualBlend:config.mix>0&&config.mix<1,singleDeck:config.mix>=.5?'B':'A'});
    delete config.singleScene;
   }else if(!savedProject?.flow?.enabled){
    const link=new URL(location.href).searchParams;
    if(link.get('playground')==='single'&&link.has('matrix')&&Number.isFinite(+link.get('matrix'))){
     config.flow.matrix=clamp(+link.get('matrix'));
    }
    if(entry.state.ultra)(config.ultraBanks??={}).A=structuredClone(entry.state.ultra);
    config.singleScene={name:entry.name,state:sceneOnly(entry.state),phase:entry.phase,ratio:entry.ratio,playing:true};
    Object.assign(config.flow,{enabled:true,paused:false,mode:'single',manualBlend:false,singleDeck:'A',originPhase:entry.phase||0,elapsed:0});
    config.ratio=entry.ratio;config.freeze=false;config.mix=0;
    config.decks.A=config.singleScene;
    if(source!=='single'){
     config.flow.mode='mix';
     delete config.singleScene;
    }
   }
   active=true;shell.hidden=false;document.body.classList.add('pg-open');for(const node of document.querySelectorAll('body > .topbar,body > .workspace'))node.inert=true;
   canvas.replaceWith(fresh);canvas=fresh;engine=new PlaygroundEngine(canvas,config,notify);
   engine.freshFlow=!savedProject&&config.flow.enabled;
   director=new PlaygroundDirector(engine,{notify:directorUI,save:persist});brief.value=config.director.brief;directorUI();stage.style.aspectRatio=String(engine.ratio);inputs=new PlaygroundInputs(config,mappedInputTarget,(text,id,moved)=>{
    if(text==='assigned'){recordMappingEdit(config);changed();const note=moved?.length?'Comando riassegnato. La mappatura è salvata nel progetto.':'Assegnazione salvata nel progetto.';message(note);if(mapDialog.open)openMapping(id,note);}
    else{message(text);const status=mapDialog.querySelector('[role=status]');if(mapDialog.open&&status)status.textContent=text;}
   },canvas);
   const solo=engine.flow.single;
   if(config.flow.enabled){
    engine.flow.start();
    if(!savedProject||source==='single'){
     const src=api.previewSource?.();
     if(src){engine.holdSource=src;engine.mixer.upload(config.flow.singleDeck==='A'?0:1,src);}
    }
   }
   render();message(solo?'Preparo la scena…':'Preparo le due scene vive…');syncTimer=setInterval(sync,150);
   if(solo){
    const id=config.flow.singleDeck;
    const started=engine;
    if(!await loadScene(id,config.singleScene||config.decks[id],true)&&active&&engine===started&&!started.decks[id]&&!started.pending[id]){
     message('Riprovo dalla scena originale…');
     const ok=await started.load(id,{...(config.singleScene||config.decks[id]),recovering:true});
     if(!ok&&active&&engine===started)message('Scena sospesa · premi Evolvi per riprovare');
    }
    const other=id==='A'?'B':'A';
    if(active&&engine===started&&started.flow.single&&savedProject?.decks&&config.decks[other]&&!started.decks[other]&&!started.pending[other]){
     void loadScene(other,config.decks[other],true);
    }
   }else{
    await loadScene('A',config.decks.A,true);
    if(active&&engine&&!engine.flow.single&&!engine.decks.B&&!engine.pending.B){
     const pg=engine;
     if((pg.flow.manualBlending||!await pg.flow.initialB())&&active&&engine===pg&&!pg.restoring&&!pg.flow.single&&!pg.pending.B&&!pg.decks.B){
      // A quick click on Flow may arrive between the two initial loads.
      // Keep B's original project in the manual snapshot even if superseded.
      pg.bootB=true;
      try{await loadScene('B',config.decks.B,true);}
      finally{pg.bootB=false;}
     }
    }
   }
  }catch(e){message(e.message);api.toast(e.message);if(active)close();else api.resume();}finally{opening=false;opener.disabled=false;}}
 function close(){if(!active)return;void finishSet();capture.stop();outputWindow?.close();outputWindow=null;const address=new URL(location.href);if(address.searchParams.has('playground')){address.searchParams.delete('playground');history.replaceState(null,'',address);}
director?.stop();director=null;inputs?.dispose();persist();active=false;clearTimeout(saveTimer);clearInterval(syncTimer);for(const dialog of [mapDialog,macroDialog,parameterDialog])if(dialog.open)dialog.close();engine?.dispose(true);engine=null;inputs=null;shell.hidden=true;document.body.classList.remove('pg-open');for(const node of document.querySelectorAll('body > .topbar,body > .workspace'))node.inert=false;if(document.fullscreenElement===shell)document.exitFullscreen().catch(()=>{});api.resume();opener.focus();}
 function editDeck(id){const d=engine.decks[id];if(!d)return;const snapshot={state:sceneOnly(d.state),name:d.name,phase:d.phase,ratio:d.ratio,assistantHistory:api.getSnapshot().assistantHistory},p=performanceSnapshot();close();snapshot.state.playground=p;api.adopt(snapshot);api.toast('Modifica la scena; nel Playground usa “Carica scena → Scena dell’editor” per portarla in A o B.');}
 window.addEventListener('pagehide',()=>{outputWindow?.close();director?.stop();engine?.stopAudio();if(active)persist();});
 shell.addEventListener('input',event=>{
  if(!director?.running)return;
  const node=event.target;
  if([directorPanel,effectsPanel,modulationPanel,mapDialog].some(panel=>panel.contains(node)))return;
  const key=node.dataset.control||node.closest('.pg-control')?.querySelector('[data-control]')?.dataset.control;
  if(!key||!directorOverlayControl(key))director.stop();
 },true);
 function externalEdit(id){if(engine?.decks[id]){engine.refresh(id);changed();}}
 function externalTransport(id,position,run){
  const deck=engine?.decks[id];if(!deck)return;
  deck.phase=position*Math.PI*2;deck.renderer.resetLiveDynamics();externalEdit(id);
  if(deck.playing!==run)engine.toggle(id);
 }
 function openScenes(){if(active){desk.choose('scenes');sync();}}
 function openModulation(view='lfo'){
  if(!active)return;
  desk.choose('mod');selectModView?.(view==='seq'?'seq':'lfo');
 }
 function getStatus(){
  if(!engine)return null;
  const decks=Object.fromEntries(Object.entries(engine.decks).map(([id,d])=>[id,d?{
   name:d.name,engine:d.state.engine,frames:d.frames+(d.refinedFrames||0),liveFrames:d.frames,
   refinedFrames:d.refinedFrames||0,phase:d.phase,playing:d.playing
  }:null]));
  return {decks,pending:{...engine.pending},mode:directorView||director?.running?'director':config.flow.enabled?'flow':'manual',
   mix:config.mix,outputMix:engine.outputMix,transitioning:!!engine.job,
   bColor:{...engine.bColor},previewB:config.previewB,programFormat:engine.mixer.programOutput?.format,
   transition:{type:config.transition,curve:config.curve,duration:config.duration,unit:config.unit},
   cue:engine.cueStatus(),cueSettings:{...config.cue.settings},stats:engine.stats,
   flow:engine.flow.status(),flowSettings:{...config.flow}};
 }
 return {open,close,externalEdit,externalTransport,openScenes,openModulation,openMapping,
  get active(){return active;},get engine(){return engine;},get director(){return director;},
  getSnapshot:performanceSnapshot,getStatus,loadScene,drawScene,setControl:touch,
  generateCue:()=>engine?.generateCue()??Promise.resolve(false),loadCue};
}
