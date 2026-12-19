import {proofSize,makeProof,viewProof} from './loop-proof.js?v=8ebd98b0900c';
import {changeStrokes,strokeIssue} from './spatial-deformation.js?v=8ebd98b0900c';
import {requestPick,finishPick,picking} from './scene-pick.js?v=8ebd98b0900c';
import {spotControls} from './spot-controls.js?v=8ebd98b0900c';
import {scoreEditorPulse,restoreMusic,musicSnapshot,musicFrame,musicScene,musicStyle,musicActive,followMusicClock,musicSettings} from './pc-music.js?v=8ebd98b0900c';
import {mountMusic} from './music-panel.js?v=8ebd98b0900c';
import {keepScreenAwake,gpuDeadline} from './render-guard.js?v=8ebd98b0900c';
import {presetFamily,familyName} from './preset-families.js?v=8ebd98b0900c';
import {nextSceneItemId} from './path-meta.js?v=8ebd98b0900c';
import {mountTouchDesigner,editChannel,channelValue} from './touchdesigner-link.js?v=8ebd98b0900c';
import {closeLivingSkin} from './living-panel.js?v=8ebd98b0900c';
import {mountDynamicsOverlay} from './dynamics-overlay.js?v=8ebd98b0900c';
import {DYNAMICS_DEFAULTS} from './dynamics.js?v=8ebd98b0900c';
import {animationPhase,setDuration,setKeepMotionSpeed,trackSeconds,usesFixedCadence,clockStatus,exportLoop,seamFrame,loopStatus} from './animation-clock.js?v=8ebd98b0900c';
import {VeilTransition} from './veil-transition.js?v=8ebd98b0900c';
import {mountSavedPresets,mountGalleryReferences} from './preset-library.js?v=8ebd98b0900c';
import {MOODS as searchPalettes} from './model.js?v=8ebd98b0900c';
import {REFERENCE_PRESETS} from './reference-presets.js?v=8ebd98b0900c';
import {mountPresetSync} from './preset-sync.js?v=8ebd98b0900c';
import {selectionMarkup} from './scene-inspector.js?v=8ebd98b0900c';
import {composePanel,refinePanel,selectionRows} from './workflow-panels.js?v=8ebd98b0900c';
import {mountDesk} from './studio-desk.js?v=8ebd98b0900c';
import {mountWorkflowTools} from './workflow-tools.js?v=8ebd98b0900c';
import {decorateInspector} from './inspector-state.js?v=8ebd98b0900c';
import {GROWTH_DEFAULTS,GROWTH_STUDIES} from './growth-material.js?v=8ebd98b0900c';
import {BASE_FORMS} from './base-forms.js?v=8ebd98b0900c';
import {BOTANICAL_GROWTH_KEYS,hasBotanicalGrowth,petalCountLabel} from './botanical-model.js?v=8ebd98b0900c';
import {integrateStructure} from './structure-model.js?v=8ebd98b0900c';
import {applyVeilLook,applyVeilGeometry,beginVeilTransform,VEIL_LOOKS} from './veil-model.js?v=8ebd98b0900c';
import {IMAGE_OPERATORS} from './image-graph.js?v=8ebd98b0900c';
import {mountFinishingOrder} from './finishing-order.js?v=8ebd98b0900c';
import {mountFinishingAreas} from './finishing-areas.js?v=8ebd98b0900c';
import {FINISH_DEFAULTS,FINISH_FILTERS,GLYPH_DEFAULTS,EDGE_DEFAULTS,GLITCH_DEFAULTS,TONE_NEUTRAL,PHOTO_NEUTRAL,luminousPrintEnabled,feedbackWarmupFrames} from './finishing.js?v=8ebd98b0900c';
import {Renderer,fieldAt,sampleFrame,routedScene} from './renderer.js?v=8ebd98b0900c';
import {bindStillButton,refinedPlans,LoopResolution,stillRefinementEnabled} from './still-preview.js?v=8ebd98b0900c';
import {showDesktopMenu,bindDesktopMenu} from './desktop-menu.js?v=8ebd98b0900c';
import {parameterUnits} from './parameter-units.js?v=8ebd98b0900c';
import {parameterRow,fieldRaw,syncField,installScaleKeys} from './parameter-fields.js?v=8ebd98b0900c';
import {setGrainMotion,cloudBody,grainMix} from './body-layers.js?v=8ebd98b0900c';
import {buildPanel,pathValue,pathMeta,writePath} from './panels.js?v=8ebd98b0900c';
import {MAX_COLORS,MAX_LIGHTS,newLight,cleanLightName,lightLabel,MATERIAL_STYLES,LEGACY_MATERIAL_STYLES,EXTRA_BASE,BACKDROPS,SHAPE_TRACKS,LIGHT_SOURCES,INTERFERENCE_STYLE,activateEditedTint,syncMaterialControl} from './studio-model.js?v=8ebd98b0900c';
import {mountPaletteWorkbench,mountPaletteBrowser,paletteCount} from './palette-workbench.js?v=8ebd98b0900c';
import {BASE,PRESETS,META,GROUPS,preset,randomize} from './model.js?v=8ebd98b0900c';
import {newCreation,material,upgrade,motionPreset,surprise,similar,varyCreation,hasMotion,normalizeCreation,evolutionTracks,sculpt,bloomExample,lightRig,textureStyle} from './creative-model.js?v=8ebd98b0900c';
import {animateCellular} from './cellular-form.js?v=8ebd98b0900c';
import {interpretDescription,applyDescriptionPlan,descriptionCatalog} from './description.js?v=8ebd98b0900c';
import {PreviewQuality,PREVIEW_MODES} from './preview-quality.js?v=8ebd98b0900c';
import {MAX_PRESET_BYTES,cleanPresetName,favoriteName,favoriteDate,uniqueDownloadName,presetDocument,readPreset} from './preset-files.js?v=8ebd98b0900c';
import {VideoExportSession} from './video-export.js?v=8ebd98b0900c';
import {RenderSession} from './render-session.js?v=8ebd98b0900c';
import {usesParticleSurface,supportsManualFields} from './living-composition.js?v=8ebd98b0900c';
import {MAX_FORCE_POINTS} from './particle-forces.js?v=8ebd98b0900c';
import {applyLivingStyle} from './living-panel.js?v=8ebd98b0900c';
import {PARTICLE_META,PARTICLE_STUDIES,particleSphere,particleCreation,varyParticles,varyParticleMotion,FIBER_STYLES,FILM_STYLES,LINK_STYLES,LIVING_STYLES} from './particle-model.js?v=8ebd98b0900c';
import {assistantCatalog} from './assistant-model.js?v=8ebd98b0900c';
import {readAssistantHistory} from './assistant-history.js?v=8ebd98b0900c';
import {mountParticlePaths} from './particle-path-interaction.js?v=8ebd98b0900c';
import {mountParticleForces} from './particle-interaction.js?v=8ebd98b0900c';
import {renderNavigation,navigationTabs,mountControlSearch} from './inspector-navigation.js?v=8ebd98b0900c';
import {prepareInspector,captureInspector,mountStudioLayout,configureControlHelp} from './inspector-ui.js?v=8ebd98b0900c';
let studioDesk,inspectorStatus,workflowTools,playground,playgroundModule,playgroundSuspended=false;let panelCache=new Map();
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
import {icon} from './studio-icons.js?v=8ebd98b0900c';
function icons(root=document){root.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))}icons();$('#undo').innerHTML=icon('undo');$('#redo').innerHTML=icon('redo');
import {simulationPanel,pickRule} from './ultra-panel.js?v=8ebd98b0900c';
import {mutate,SIM_SECTIONS,ULTRA_PARAMS} from './ultra.js?v=8ebd98b0900c';
let state=newCreation(),activePreset=-1,tab='shape',mode='rotate',phase=0,playing=false,dirty=true,ratio=16/9,renderer,history=[],future=[],dragBefore=null;
let randomAnchor=structuredClone(state),locks={},randomAmount=.45,randomScope='all',lastTick=0,lastDraw=0;
let dynamicsOverlay;let finishOrderEditor;let finishAreas=null,forceEditor=null,guideEditor=null,bodyTracking=null,audioReactive=null;
let selectedLightId=1,refining=false,refined=false,lastEdit=performance.now(),lastGpuSample=0;
let previewMode='auto';try{const value=localStorage.getItem('prisma-preview-quality');if(Object.hasOwn(PREVIEW_MODES,value))previewMode=value;}catch{}
const previewQuality=new PreviewQuality(previewMode);
let storage;try{storage=localStorage;}catch{}
const renderSession=new RenderSession(storage);
let gpuPaused=renderSession.blocked,startupWarm=true,automaticRecoveries=0,manualRecoveryRequested=false,preparingSince=0,submissionTime=0,previewRevision=0,thumbnailWork=0,lastCompletedFrames=0;
let projectRevision=0;
let previewScene=0,waitingForScene=false,previewPoster=null,loadingRecipe=0;
let assistantHistory=[],refreshAssistant;
function switchAssistantHistory(entries,prompt=''){
 assistantHistory=entries;$('#creation-description').value=prompt;$('#description-status').textContent='';
 $('#description-undo').hidden=true;refreshAssistant?.();
}
function projectSnapshot(){return {state,ratio,phase,pcMusic:musicSnapshot(),name:$('#art-name').textContent,assistantHistory};}
// Closing or reloading while shaders compile is a normal interruption too.
window.addEventListener('pagehide',()=>{if(!gpuPaused)renderSession.complete();});
let openedItem=null,openedPerformance=null;
let restoredCurrent=false;try{const saved=JSON.parse(localStorage.getItem('prisma-current-v2')||'null');if(saved?.state){restoredCurrent=true;restoreMusic(saved.pcMusic);if(saved.name)$('#art-name').textContent=saved.name;state=normalizeCreation(saved.state);ratio=saved.ratio||16/9;phase=saved.phase||0;switchAssistantHistory(readAssistantHistory(saved.assistantHistory),typeof saved.assistantPrompt==='string'?saved.assistantPrompt.slice(0,4000):'');}}catch{}
function cachedCreation(kind){try{const saved=JSON.parse(localStorage.getItem('prisma-last-'+kind)||'null');if(saved?.state?.engine===kind||kind==='solid'&&saved?.state)return {...saved,state:normalizeCreation(saved.state)};if(kind==='particles'){const old=localStorage.getItem('prisma.pathfinder.v1');if(old)return readPreset(old);}}catch{}return null;}
// Recover actual work saved by earlier versions. A bookmarked engine name
// alone must never create a different scene or split the workspace.
const startupAddress=new URL(location.href);
if(!restoredCurrent){
 const legacyFirst=startupAddress.searchParams.get('engine')==='particles'?'particles':'solid';
 const saved=cachedCreation(legacyFirst)||cachedCreation(legacyFirst==='solid'?'particles':'solid');
 if(saved){
  state=saved.state;ratio=saved.ratio||ratio;phase=saved.phase||0;
  switchAssistantHistory(readAssistantHistory(saved.assistantHistory));
  $('#art-name').textContent=saved.name||'Scena recuperata';
 }
}
if(startupAddress.searchParams.has('engine')){
 startupAddress.searchParams.delete('engine');window.history.replaceState(null,'',startupAddress);
}
randomAnchor=structuredClone(state);
const canvas=$('#art'),board=$('#artboard');
canvas.tabIndex=0;
function sculptAction(action,index){
 const issue=action==='pin'||action==='edit'?strokeIssue(state,action==='edit'):'';
 if(issue){toast(issue);return false;}
 const next={...state};
 if(!changeStrokes(next,action,index))return false;
 remember();Object.assign(state,next);mark();renderControls();
 toast(action==='pin'?'Gesto fissato. Usa Alt e trascina in un altro punto.':action==='edit'?'Gesto nel campo attivo':action==='delete'?'Gesto eliminato':'Visibilità aggiornata');
 return true;
}
let selection=null,pickRevision=0;
const selectedPanel=()=>$('#controls .scene-selection');
function returnToTab(){
 const scroll=selection?.scroll??0;
 selection=null;pickRevision++;
 renderControls();$('#controls').scrollTop=scroll;
}
function inspectHits(hits,x,y,light){
 const id=hits[0]?.id;
 if(!id){if(selection)returnToTab();return;}
 workflowTools?.closeEditor();studioDesk?.openPanel();
 selection={id,hits,x,y,light,state,scroll:selection?.scroll??$('#controls').scrollTop};
 renderControls();$('#controls').scrollTop=0;
}
function selectAt(e){
 if(!renderer||!matchMedia('(min-width: 760px)').matches||playgroundSuspended||busy||previewPoster)return;
 const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
 if(x<0||y<0||x>1||y>1)return;
 const scene=state,ticket=++pickRevision;
 requestPick(renderer.gl,x,y,hits=>{
  if(ticket!==pickRevision||scene!==state||playgroundSuspended||busy)return;
  inspectHits(hits,x,y);
 });
 dirty=true;refined=false;
}
function focusAt(x,y,gesture,selected){
 spotControls(idleCanvas.hidden?canvas:idleCanvas,x,y,{art:canvas,state,gesture,sculptAction,
  pick:done=>{
   if(selected)return done([selected],sampleFrame(routedScene(state,phase),animationPhase(state,phase)));
   if(!renderer)return done([],state);
   const requestState=state;
   requestPick(renderer.gl,x,y,hits=>{
    if(requestState===state)done(hits,sampleFrame(routedScene(state,phase),animationPhase(state,phase)));
   });
   dirty=true;refined=false;
  },
  value:parameterValue,set:setValue,meta:controlMeta,canAdd:state.palette.length<MAX_COLORS,
  add:hex=>{remember();state.palette=[...state.palette,hex];mark();renderControls();},
  open:(key,label)=>{
   const tab=Object.keys(GROUPS).find(t=>GROUPS[t].includes(key))||'shape';
   for(const id of new Set([tab,'material','shape','light','background','finish'])){
    if(workflowTools?.revealControl({tab:id,selector:'[data-param="'+key+'"]',label}))return;
   }
   showTab(tab);
  }});
}
canvas.addEventListener('pointerdown',e=>{
 if(e.altKey&&e.button===0){
  e.stopImmediatePropagation();e.preventDefault();const r=canvas.getBoundingClientRect();
  focusAt((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,e);
 }
},true);
bindDesktopMenu(canvas,(_,event)=>{
 const r=canvas.getBoundingClientRect(),atPointer=event.type==='contextmenu'&&(event.clientX||event.clientY);
 const x=atPointer?(event.clientX-r.left)/r.width:.5,y=atPointer?(event.clientY-r.top)/r.height:.5;
 const items=[{label:'Regola da qui…',shortcut:'Alt + clic',action:()=>focusAt(x,y)},{label:playing?'Pausa':'Riproduci',shortcut:'Spazio',action:()=>$('#play').click()}];
 if(supportsManualFields(state)){
  for(const [kind,name] of [['attract','attrattore'],['repel','repulsore']])items.push({label:'Aggiungi '+name+(atPointer?' qui':' al centro'),disabled:(state.forcePoints?.length||0)>=MAX_FORCE_POINTS,action:()=>forceEditor.addAt(kind,x,y)});
  items.push({label:'Disegna un percorso…',action:()=>$('#guide-tool').click()});
 }
 items.push({label:stillRefinementEnabled()?'Disattiva rifinitura di immagini e loop':'Attiva rifinitura di immagini e loop',action:()=>stillButton.click()},
  {label:'Centra la scena',action:()=>$('#fit').click()},
  {label:'Modifica le luci',action:()=>{showTab('light');setMode('light');}},
  {label:'Apri inquadratura',action:()=>showTab('background')},
  {label:document.fullscreenElement?'Esci da schermo intero':'Schermo intero',shortcut:'F',action:()=>$('#fullscreen').click()});
 return {anchor:canvas,label:'Anteprima',items};
});
// A complete paused preview replaces the interactive image only when ready.
// Its bounded tiles run on a separate surface, so cancellation never exposes
// a half-rendered image or changes the current creation.
const idleCanvas=document.createElement('canvas');idleCanvas.id='art-refined';idleCanvas.hidden=true;idleCanvas.setAttribute('aria-hidden','true');idleCanvas.style.cssText='position:absolute;inset:0;pointer-events:none;';canvas.after(idleCanvas);
$('.stage-options').prepend(mountMusic(true,()=>[state],patch=>{
 remember(undefined,'Attiva requisito audio');Object.assign(state,patch);syncMasterStates();mark();renderControls();syncHandles();
}));
let musicMoving=false;
window.addEventListener('prisma-music-start',()=>{if(previewPoster)beginScenePreview();});
window.addEventListener('prisma-music-stop',()=>{
 musicStyle(canvas,null);musicStyle(idleCanvas,null);musicMoving=false;dirty=true;refined=false;
});
let idleRenderer=null,idleJob=null,idleGeneration=0,previewSubmission=null,protectedRevision=-1;
function cancelIdlePreview(hide=true){idleGeneration++;if(hide){idleCanvas.hidden=true;delete idleCanvas.dataset.stage;}}
const loopResolution=new LoopResolution();
const stillButton=document.createElement('button');$('#performance-open').before(stillButton);bindStillButton(stillButton);
window.addEventListener('prisma-still-refinement',()=>{loopResolution.reset();cancelIdlePreview();dirty=true;refined=false;lastEdit=performance.now();$('#preview-size').textContent=canvas.width+' × '+canvas.height;});
let motionRevision=-1,hasAnimatedImage=true;
function movingPreview(s){
 if(!playing)return false;
 if(s!==state)return true;
 if(motionRevision!==previewRevision){hasAnimatedImage=hasMotion(s);motionRevision=previewRevision;}
 return hasAnimatedImage;
}
async function awaitIdleStop(){cancelIdlePreview();await renderer?.stopCooperative();if(idleJob)await idleJob.promise;}
function refineIdlePreview(){
 const revision=previewRevision,generation=idleGeneration,atPhase=phase,source=structuredClone(state),boardWidth=board.clientWidth,boardHeight=board.clientHeight;
 const target=previewQuality.idlePlan(boardWidth,boardHeight,devicePixelRatio||1);
 const plans=refinedPlans(canvas.width,canvas.height,target.width,target.height,Math.max(4,target.samples),previewQuality.mode==='fluid'?1:1.5);
 refined=true;refining=true;const job={promise:null};idleJob=job;
 const stale=()=>generation!==idleGeneration||revision!==previewRevision||!stillRefinementEnabled()||movingPreview(state)||document.hidden||gpuPaused||playgroundSuspended||busy||thumbnailWork>0||!!$('dialog[open]')||board.clientWidth!==boardWidth||board.clientHeight!==boardHeight;
 job.promise=(async()=>{
  try{
   if(stale())return;
   if(!idleRenderer||idleRenderer.gl.isContextLost()){idleRenderer?.dispose({loseContext:false});idleRenderer=new Renderer(document.createElement('canvas'));}
   renderSession.begin();$('#preview-size').textContent=`${canvas.width} × ${canvas.height} · rifinisco…`;
   for(const [index,plan] of plans.entries()){
    const options={...plan,preview:false,cooperative:false,stillPreview:true,geometryBudget:1,trackTiming:false,dynamicsFrame:renderer?.dynamicsFrame,cancelled:stale};
    if(stale()||!await idleRenderer.prepareAsync(source,atPhase,options)||!await idleRenderer.drawAccumulated(source,atPhase,plan.width,plan.height,options)||stale())break;
    idleCanvas.width=plan.width;idleCanvas.height=plan.height;
    idleCanvas.getContext('2d').drawImage(idleRenderer.canvas,0,0);
    idleCanvas.dataset.stage=String(index+1);idleCanvas.hidden=false;
    previewQuality.inheritStill(plan.width,plan.height);
    if(index===plans.length-1&&previewQuality.mode!=='fluid'&&previewQuality.workload===1&&previewQuality.lastCost<previewQuality.profile.budget*.65){
     loopResolution.reset([previewScene,boardWidth,boardHeight,devicePixelRatio].join('/'),performance.now());
     loopResolution.gain=Math.min(1.5,Math.max(1,plan.width/target.width));
    }
    $('#preview-size').textContent=`${plan.width} × ${plan.height} · ${index+1===plans.length?'rifinita':'rifinisco…'}`;
    if(index+1<plans.length)await new Promise(resolve=>requestAnimationFrame(resolve));
   }
  }catch(error){
   // A failed optional refinement must not take the working interactive canvas
   // away, nor retry the same costly pass in an endless animation-frame loop.
   if(!stale())console.warn('Rifinitura anteprima non disponibile:',error);
  }finally{
   // A cancelled tile can still be in flight. Drain it before letting another
   // preview/export/thumbnail submit work on a second context.
   try{if(idleRenderer&&!idleRenderer.gl.isContextLost())await idleRenderer.waitForGpu();}catch{}
   if(idleCanvas.hidden&&!waitingForScene)$('#preview-size').textContent=`${canvas.width} × ${canvas.height}`;
   if(stale())refined=false;
   if(!gpuPaused)renderSession.complete();
   if(idleJob===job){idleJob=null;refining=false;}
  }
 })();
}
function toast(msg){$('#toast').textContent=msg;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),3200)}
function remember(before=state,label){history.push({...projectSnapshot(),state:structuredClone(before),label:label||workflowTools?.lastAction||'Modifica'});if(history.length>50)history.shift();future=[];historyButtons()}
function historyButtons(){$('#undo').disabled=!history.length;$('#redo').disabled=!future.length;$('#description-undo').hidden=!history.at(-1)?.assistantEntry;}historyButtons();
let inspectorRefresh=0;
let audition=null;
window.addEventListener('prisma-audition',e=>{
 audition=null;
 if(e.detail){
  audition=structuredClone(state);e.detail(audition);
 }
 cancelIdlePreview();renderer?.cancelCooperative();dirty=true;refined=false;previewRevision++;lastEdit=performance.now();
});
function mark(manual=true){const spot=document.getElementById('prisma-spot');if(spot&&spot.snapshot!==state)spot.close();audition=null;if(previewPoster||loadingRecipe)beginScenePreview();projectRevision++;renderer?.cancelCooperative();workflowTools?.dirty();studioDesk?.schedule();if(!inspectorRefresh)inspectorRefresh=requestAnimationFrame(()=>{inspectorRefresh=0;inspectorStatus?.refresh();});cancelIdlePreview();dirty=true;refined=false;previewRevision++;lastEdit=performance.now();scheduleSave();if(manual){randomAnchor=null;if(activePreset!==-1){activePreset=-1;$$('.preset.active').forEach(x=>x.classList.remove('active'))}}syncHandles();syncTransport();finishAreas?.sync()}
function controlMeta(key){
 const m=META[key];
 if(key==='roundness'&&hasBotanicalGrowth(state))return ['Squadratura',...m.slice(1)];
 return m&&['environmentCycles','filmCycles'].includes(key)&&state.perfectLoop!==false?[m[0],1,m[2],1]:m;
}
function clampValue(key,value){if(key==='pDirection')return Number(value)<0?-1:1;const meta=controlMeta(key);return meta?parameterUnits(key,meta).snap(Number(value)):value;}
function parameterValue(key,s=state){if(key==='sceneGrains')return grainMix(s);if(key==='thinFilm'&&cloudBody(s)&&grainMix(s)>=1)return s.pFilm;return s[key];}
function setValue(key,value,record=false){if(record)remember();if(GROUPS.material.includes(key)||/^(dyn|fil|loop|struct|environment|film|petal|stem|colorWave|ground)/.test(key))upgrade(state);if(key==='duration'){const ratio=setDuration(state,clampValue(key,value));if(usesFixedCadence(state)){phase*=ratio;if(loopStatus(state).closed)phase%=Math.PI*2;}}else state[key]=clampValue(key,value);syncMaterialControl(state,key);mark();syncValue(key)}
function format(key,value){return parameterUnits(key,controlMeta(key)).format(value);}
function slider(key,ends){
 const meta=controlMeta(key),value=parameterValue(key);
 const extra=key==='botPetalCount'?'<output data-petal-auto'+(value===0?'':' hidden')+'>Automatico</output>':'';
 return parameterRow({key,meta,value,ends,extra,id:'range-'+key,rangeAttr:'data-param="'+key+'"',numberAttr:'data-number="'+key+'"'});
}
const heading=name=>name===name.toLocaleUpperCase('it')?name.charAt(0)+name.slice(1).toLocaleLowerCase('it'):name;
const section=(name,content)=>`<details class="control-section control-details primary-section"><summary>${heading(name)}</summary>${content}</details>`;
const details=(name,content)=>`<details class="control-details"><summary>${heading(name)}</summary>${content}</details>`;
const colorField=(key,label)=>`<label class="color-field">${label}<input type="color" data-color="${key}" value="${state[key]}"></label>`;
const check=(key,label)=>`<label class="check"><input type="checkbox" data-check="${key}" ${state[key]?'checked':''}>${label}</label>`;
const inspectorBaseline={...newCreation(),sceneGrains:0,grainDispersal:0};
const inspectorEngine=()=>'studio';
function renderTabs(){renderNavigation($('#tabs'),inspectorEngine(),tab,icon);studioDesk?.navigation()}
function rawPanelMarkup(id){return id==='audio'?(audioReactive?.panel()||'<p class="help" role="status">Carico i controlli audio…</p>'):id==='body'?(bodyTracking?.panel()||'<p class="help" role="status">Carico il tracking…</p>'):buildPanel(id,state,{slider,section,details,colorField,check,icon,forcePanel:()=>forceEditor?.panel()||'',guidePanel:()=>guideEditor?.panel()||'',finishAreaPanel:()=>finishAreas?.panel()||'',finishBrushPanel:()=>finishAreas?.brushPanel()||''},selectedLightId);}
function panelMarkup(id){if(!panelCache.has(id))panelCache.set(id,composePanel(id,rawPanelMarkup,state));return panelCache.get(id);}
function showTab(id){selection=null;pickRevision++;if(!workflowTools?.editingTrack)workflowTools?.closeEditor();studioDesk?.openPanel();$('#controls').classList.remove('only-changed','search-reveal');id=({grains:'shape',trails:'shape',tone:'background'})[id]||id;tab=navigationTabs(inspectorEngine()).some(t=>t.id===id)?id:'shape';try{localStorage.setItem('prisma-last-tab',tab);}catch{}renderTabs();renderControls();$('#controls').scrollTop=0;void loadInteractionPanel(tab);}
function syncBaseTitle(previousForm){
 if(previousForm===state.baseForm)return;
 renderer?.resetLiveDynamics();
 const title=$('#art-name'),defaultName=i=>i?BASE_FORMS[i]:'Sfera semplice';
 if(!openedItem&&title.textContent===defaultName(previousForm))title.textContent=defaultName(state.baseForm);
}
const simulationOpen=new Set();
function attachSimulation(root){
 const selected=state;
 for(const section of SIM_SECTIONS.filter(s=>s.tab===tab)){
  const tool=simulationPanel({section,read:()=>selected===state?state:null,pass:()=>renderer?.ultra,play:setPlaying,variants:showVariants,
   pick:pass=>pickRule(canvas,pass,()=>state===selected&&pass===renderer?.ultra),
   commit:(patch,history,redraw)=>{
    if(selected!==state)return;
    if(history)remember();
    Object.assign(state,patch);mark();
    if(redraw)renderControls();
   }
  });
  tool.ontoggle=()=>{if(tool.isConnected)tool.open?simulationOpen.add(section.id):simulationOpen.delete(section.id)};
  tool.open=simulationOpen.has(section.id);
  const parent=tab==='shape'&&[...root.querySelectorAll(':scope>details')].find(d=>d.querySelector('summary')?.textContent.trim().startsWith('Crescita e'));
  if(parent)(parent.querySelector('[data-simulation]')||parent.querySelector('summary')).after(tool);
  else root.append(tool);
 }
}
function revealSimulation(section){
 simulationOpen.add(section.id);showTab(section.tab);
 const tool=document.querySelector('[data-simulation="'+section.id+'"]');
 if(!tool)return;
 for(let d=tool;d;d=d.parentElement.closest('details'))d.open=true;
 tool.scrollIntoView({block:'start'});tool.querySelector('summary').focus({preventScroll:true});
}
function renderControls(){dynamicsOverlay?.sync();
 workflowTools?.beforeRender();$('#controls').classList.remove('search-reveal');panelCache.clear();
 captureInspector($('#controls'));
 audioReactive?.beforeRender();state.thinShellMode=(state.thinShell||0)>.5;const scroll=$('#controls').scrollTop;
 if(!state.lights.some(l=>l.id===selectedLightId))selectedLightId=state.lights[0]?.id;
 if(!navigationTabs(inspectorEngine()).some(t=>t.id===tab))tab='shape';renderTabs();
 const root=$('#controls');
 const focus=selection?.state===state&&selectionMarkup(state,selection,{slider,colorField});
 if(!focus)selection=null;
 root.classList.toggle('has-selection',!!focus);
 root.innerHTML=focus||panelMarkup(tab);
 if(focus){root.omittedControls=[];selectionRows(root,state);}
 prepareInspector(root,'studio/'+tab,state);
 if(!focus)refinePanel(root,workflowTools?.level||'simple',{state,baseline:inspectorBaseline,tab});
 inspectorStatus=!focus&&tab==='library'?{refresh(){}}:decorateInspector({root:$('#controls'),state,baseline:inspectorBaseline,tab,edit:(change,message,stop=false)=>{
  const previousForm=state.baseForm;
  remember();change(state);syncBaseTitle(previousForm);syncMasterStates();if(stop)setPlaying(false);mark();renderControls();toast(message);
 }});
 if(!focus)attachSimulation(root);
 finishAreas?.sync();finishOrderEditor?.sync();audioReactive?.afterRender();workflowTools?.decorate($('#controls'));$('#controls').scrollTop=scroll;workflowTools?.afterRender();studioDesk?.schedule();
}
function syncMasterStates(){state.animateRotation=['rotateX','rotateY','rotateZ'].some(k=>state.motions[k].enabled);state.animateShape=SHAPE_TRACKS.some(k=>state.motions[k].enabled);state.animateColor=state.motions.gradientOffset.enabled||state.motions.colorWavePhase.enabled;state.animateLight=state.lights.some(l=>l.orbit.enabled)}
configureControlHelp({getState:()=>state,applyPatch(patch){
 remember();
 for(const [key,value] of Object.entries(patch)){
  writePath(state,key,value);
  if(!key.includes('.'))syncMaterialControl(state,key);
 }
 syncMasterStates();mark();renderControls();
}});
function syncMotionPeriods(){for(const el of $$('[data-motion-period]'))el.textContent=trackSeconds(state,pathValue(state,el.dataset.motionPeriod)).toFixed(2);}
function syncNested(path){syncMotionPeriods();const value=pathValue(state,path);syncField($(`[data-path="${path}"]`),value);syncField($(`[data-number-path="${path}"]`),value);}
function setNested(path,value){const meta=pathMeta(path,state);if(!meta||!Number.isFinite(+value))return;writePath(state,path,parameterUnits(path,meta).snap(+value));mark();syncNested(path);}
function syncValue(key){
 syncMotionPeriods();
 const value=parameterValue(key);
 const range=$(`[data-param="${key}"]`),number=$(`[data-number="${key}"]`);
 syncField(range,value);
 if(key==='botPetalCount'&&range){range.setAttribute('aria-valuetext',petalCountLabel(value));range.closest('.param').querySelector('[data-petal-auto]').hidden=value!==0;}
 syncField(number,value);
}
$('#tabs').addEventListener('click',e=>{const t=e.target.closest('[data-tab]');if(t)showTab(t.dataset.tab)});
installScaleKeys($('#controls'));
// These editors keep their own undo snapshots for a complete drag or numeric edit.
const projectHistoryInput='input:not([type=search],[data-palette],[data-palette-hex],[data-layer-toggle],[data-audio],[data-force-param],[data-force-number],[data-force-enabled],[data-guide-param],[data-guide-number],[data-guide-flag],[data-body-param],[data-body-number],[data-body-check],[data-region-key],[data-region-range],[data-shelf-edit])';
let previewExpired,keyGesture=null,playingBeforeVariants=false;
const controlsRoot=$('#controls');
controlsRoot.addEventListener('change',e=>{
 if(!selection||!e.target.matches('[data-selection-depth]'))return;
 selection.id=Number(e.target.value);selection.group=null;
 renderControls();controlsRoot.scrollTop=0;
});
controlsRoot.addEventListener('click',e=>{
 const b=e.target.closest('.scene-selection button');
 if(!b||!selection)return;
 if(b.dataset.selectionGroup){
  selection.group=b.dataset.selectionGroup;
  renderControls();controlsRoot.scrollTop=0;
  if(!e.detail)selectedPanel()?.querySelector('[aria-pressed=true]')?.focus();
 }else if(b.hasAttribute('data-selection-close'))returnToTab();
 else if(b.hasAttribute('data-selection-local')){
  const {x,y,id,hits}=selection;
  focusAt(x,y,null,hits.find(h=>h.id===id));
 }else if(b.hasAttribute('data-selection-links')||b.dataset.selectionRoute){
  showTab('motion');
  const el=$('#parameter-routes');
  if(el){for(let d=el;d;d=d.parentElement)if(d.tagName==='DETAILS')d.open=true;el.scrollIntoView({block:'start'});
   if(b.dataset.selectionRoute)el.querySelector('[data-route-index="'+Number(b.dataset.selectionRoute)+'"] .route-name')?.click();
  }
 }else if(b.hasAttribute('data-selection-palette'))showTab('color');
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&selection&&!e.defaultPrevented&&!playgroundSuspended&&!$('dialog[open]')&&!workflowTools?.editingTrack&&!e.target.closest('input:not([type=range]),textarea,select,[contenteditable=true]')){
  e.preventDefault();returnToTab();canvas.focus({preventScroll:true});
 }
});

controlsRoot.addEventListener('keydown',e=>{
 const el=e.target;
 if(!el.matches(projectHistoryInput)||el.type!=='range'||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key))return;
 const now=performance.now();
 if(keyGesture?.el!==el||now-keyGesture.time>550||keyGesture.entry!==history.at(-1))
  keyGesture={el,before:structuredClone(state),entry:history.at(-1),started:false};
 keyGesture.time=now;
 dragBefore=keyGesture.before;
},true);
controlsRoot.addEventListener('focusout',e=>{if(e.target.matches(projectHistoryInput)){keyGesture=null;dragBefore=null;}});
controlsRoot.addEventListener('pointerdown',e=>{keyGesture=null;if(e.button===0&&e.target.matches(projectHistoryInput))dragBefore=structuredClone(state)});
$('#controls').addEventListener('focusin',e=>{if(e.target.matches(projectHistoryInput)&&!dragBefore)dragBefore=structuredClone(state)});
$('#controls').addEventListener('input',e=>{const el=e.target;if(el.dataset.param){setValue(el.dataset.param,fieldRaw(el))}if(el.dataset.number&&el.value!==''&&Number.isFinite(+el.value)){setValue(el.dataset.number,fieldRaw(el))}if(el.dataset.color){if(el.dataset.color==='internalColor'||el.dataset.color==='sssColor')upgrade(state);state[el.dataset.color]=el.value;const strength=activateEditedTint(state,el.dataset.color);if(strength)syncValue(strength);mark()}});
$('#controls').addEventListener('click',e=>{if(e.target.closest('[data-uniform-grains]')){remember();Object.assign(state,{pSizeVar:0,pSizeSpread:0,pSizeBias:0,pLargeCount:0,pNodeRatio:0});mark();renderControls();toast('Diametri uniformi · quantità e forma conservate');return;}if(e.target.closest('[data-close-skin]')){remember();closeLivingSkin(state);mark();renderControls();toast('Pelle chiusa · aperture e pori azzerati');return;}if(e.target.closest('[data-dynamics-reset]')){remember();Object.assign(state,DYNAMICS_DEFAULTS);mark();renderControls();toast('Dinamica ripristinata');}});
$('#controls').addEventListener('change',e=>{const el=e.target;if(el.dataset.grainMotion!==undefined){remember(undefined,el.checked?'Avvia movimento granelli':'Ferma movimento granelli');setGrainMotion(state,el.checked,animationPhase(state,phase));mark();persistCurrent();renderControls();return;}if(el.id==='finish-preset-file'){importFinishPreset(el);return;}if(el.dataset.finishSelect){remember();state[el.dataset.finishSelect]=Number(el.value);mark();renderControls();return;}if(el.id==='glyph-characters'){remember();state.finishGlyphChars=el.value||' .:-=+*#%@';mark();return;}if(el.dataset.livingEnabled){remember();state.pLiving=el.checked?2:0;mark();renderControls();return;}if(el.matches(projectHistoryInput)){const key=el.dataset.param||el.dataset.number,before=dragBefore||state;const label=key?controlMeta(key)[0]+' '+format(key,parameterValue(key,before))+' → '+format(key,parameterValue(key)):undefined;if(keyGesture?.el===el&&keyGesture.started&&history.at(-1)===keyGesture.entry){
 keyGesture.entry.label=label||keyGesture.entry.label;historyButtons();
}else{
 remember(before,label);
 if(keyGesture?.el===el){keyGesture.started=true;keyGesture.entry=history.at(-1);}
}
dragBefore=null}if(el.dataset.particleSelect){remember();if(el.dataset.particleSelect==='pLiving')applyLivingStyle(state,['off','fibres','tissue','membrane','veils'][Number(el.value)]);else state[el.dataset.particleSelect]=Number(el.value);mark();renderControls();}if(el.dataset.check){if(el.dataset.check==='keepMotionSpeed')setKeepMotionSpeed(state,el.checked);if(el.dataset.check==='thinShellMode'){upgrade(state);state.thinShell=el.checked?1:0;}if(el.dataset.check==='environmentRotate')upgrade(state);state[el.dataset.check]=el.checked;finishOrderEditor?.sync();if(['finishGlyphSource','finishEdgeSource','finishGlitchAnimate','finishGlitchFlash','keepMotionSpeed','finishScanSource','perfectLoop'].includes(el.dataset.check))renderControls();mark()}if(el.id==='material-picker'&&el.value!==''){remember();material(state,+el.value);mark();renderControls();$('#art-name').textContent=state.materialName;}if(el.id==='environment'){remember();upgrade(state);state.environment=el.value;mark();renderControls()}if(el.id==='light-rig'&&el.value!==''){remember();lightRig(state,+el.value);selectedLightId=state.lights[0]?.id;syncMasterStates();mark();renderControls();setMode('light');toast('Schema di luci applicato')}if(el.id==='bg-mode'){remember();state.bgMode=el.value;mark();renderControls()}if(el.dataset.number){syncField(el,parameterValue(el.dataset.number),true)}if(tab==='motion'&&(['growthFlow','filmFlow','filmSwirl','pTravel','pVortex','pReentry','pLife','pBreath','pPulse','pSignal','pRandom','pJitter','pWander','pSpaceWarp'].includes(el.dataset.param||el.dataset.number)||el.dataset.check==='environmentRotate'))renderControls()});
const paletteTools=mountPaletteWorkbench($('#controls'),{
 read:()=>state.palette,
 begin:label=>remember(undefined,label),
 live:colors=>{state.palette=colors;mark();},
 commit:(colors,label)=>{remember(undefined,label);state.palette=colors;mark();renderControls();},
 notify:toast,
 browse:()=>showGallery(true,'palette')
});
$('#controls').addEventListener('click',e=>{if(e.target.closest('#show-lights'))setMode('light')});
$('#controls').addEventListener('input',e=>{const el=e.target;if(el.dataset.path)setNested(el.dataset.path,fieldRaw(el));if(el.dataset.numberPath&&el.value!=='')setNested(el.dataset.numberPath,fieldRaw(el));if(el.dataset.pathColor){writePath(state,el.dataset.pathColor,el.value);mark()}});
$('#controls').addEventListener('change',e=>{const el=e.target;if(el.dataset.pathCheck){writePath(state,el.dataset.pathCheck,el.checked);syncMasterStates();mark();renderControls();if(el.checked&&(/motions|orbit|pulse/.test(el.dataset.pathCheck)))setPlaying(true)}if(el.dataset.pathSelect){remember();writePath(state,el.dataset.pathSelect,el.dataset.pathSelect.endsWith('.direction')?Number(el.value):el.value);mark();renderControls()}if(el.dataset.numberPath)syncField(el,pathValue(state,el.dataset.numberPath),true);if(el.dataset.finishPaletteHex!==undefined){const i=Number(el.dataset.finishPaletteHex);if(/^#[0-9a-f]{6}$/i.test(el.value)){remember();state.finishPaletteColors[i]=el.value.toLowerCase();mark();renderControls()}else{el.value=state.finishPaletteColors[i];toast('Usa un codice come #7c85ff')}}});
$('#controls').addEventListener('change',e=>{
 const nameInput=e.target;
 if(nameInput.dataset.lightName!==undefined){
  const light=state.lights.find(l=>l.id===Number(nameInput.dataset.lightName));
  if(!light)return;
  const name=cleanLightName(nameInput.value);nameInput.value=name;
  if((light.name||'')===name)return;
  remember(undefined,'Rinomina luce');
  if(name)light.name=name;else delete light.name;
  const label=lightLabel(light,state.lights.indexOf(light));
  for(const chip of document.querySelectorAll(`[data-light-label="${light.id}"]`)){
   chip.textContent=label;chip.closest('button').setAttribute('aria-label','Seleziona '+label);
  }
  for(const option of document.querySelectorAll(`[data-shadow-light-name="${light.id}"]`)){
   option.textContent=label+(light.enabled?'':' · spenta');
  }
  mark();return;
 }
 const key=e.target.dataset.param||e.target.dataset.number;
 if(tab!=='shape'||!BOTANICAL_GROWTH_KEYS.includes(key)||hasBotanicalGrowth(state)===!!$('#shape-botanical'))return;
 const focused=document.activeElement===e.target,field=e.target.hasAttribute('data-number')?'number':'param';
 renderControls();
 if(focused){
  const input=$(`#controls [data-${field}="${key}"]`);
  for(let d=input?.closest('details');d;d=d.parentElement.closest('details'))d.open=true;
  input?.focus({preventScroll:true});
 }
});
$('#controls').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-edit-scene-seed')){openSceneSeed();return;}
 if(b.dataset.structureOriginal&&state.structureOriginal){exportPreset({name:'Struttura originale prima dell’adattamento',state:state.structureOriginal,ratio,phase});return;}
 if(b.dataset.veilLoop){remember();state.pVeilMorph=.5;state.motions.pVeilMorph={...state.motions.pVeilMorph,enabled:true,amplitude:.5,cycles:1,phase:270,direction:1,curve:'sine',mode:'wave',pace:0,hold:0};mark();renderControls();setPlaying(true);toast('Transizione nel loop');}
 if(b.dataset.cellLoop){remember();animateCellular(upgrade(state));phase=0;mark();renderControls();setPlaying(true);toast('Crescita cellulare nel loop');return;}
 if(b.dataset.veilReturn){remember();state.pLiving=state.pVeilSourceKind===4?0:state.pVeilSourceKind||0;mark();renderControls();toast('Forma di partenza ripristinata');}
 if(b.dataset.veilTransform){remember();beginVeilTransform(state);mark();showTab('shape');toast('Forma conservata: aumenta Trasformazione in veli');}
 if(b.dataset.veilLook){remember();applyVeilGeometry(state,b.dataset.veilLook);mark();renderControls();toast('Disposizione dei veli modificata · scena conservata');}
 if(b.dataset.livingCore){remember();if(!state.pLiving)applyLivingStyle(state,'membrane');state.pCount=Math.max(16000,state.pCount);state.pOpacity=Math.max(.35,state.pOpacity);state.pLivingBlend=.5;state.pSurfaceBind=1;mark();showTab('grains');}
 if(b.id==='roots-contacts-on'){remember();upgrade(state);state.petalAmount=1;state.petalCollision=1;state.petalSphereCollision=1;mark();renderControls();toast('Contatti attivi · percorsi animati sospesi; usa Materia che scorre');}
 if(b.id==='roots-all-sphere'){remember();upgrade(state);Object.assign(state,{petalAmount:1,petalCoverage:1,petalDirectionSpread:1,petalRows:6,petalCoil:.65,petalReentry:1,petalWidth:.075,petalSharp:.35,petalLength:1,petalBlend:.5});mark();renderControls();}
 if(b.id==='roots-flow-loop'){remember();upgrade(state);state.petalAmount=1;state.petalFlow=.8;Object.assign(state.motions.petalFlowPhase,{enabled:true,mode:'cycle',cycles:1});mark();renderControls();setPlaying(true);}
 if(b.id==='roots-orbit-loop'){remember();upgrade(state);state.petalAmount=1;state.motions.petalCoil.enabled=false;Object.assign(state.motions.petalOrbitPhase,{enabled:true,mode:'cycle',cycles:1});mark();renderControls();setPlaying(true);}
 if(b.dataset.livingStyle&&LIVING_STYLES[b.dataset.livingStyle]){remember();applyLivingStyle(state,b.dataset.livingStyle);mark();renderControls();toast('Struttura applicata · forma, colori e loop conservati');}
 if(b.dataset.linkStyle&&LINK_STYLES[b.dataset.linkStyle]){remember();Object.assign(state,LINK_STYLES[b.dataset.linkStyle]);mark();renderControls();toast('Connessioni applicate alla tua materia');}
 if(b.dataset.fiberStyle&&FIBER_STYLES[b.dataset.fiberStyle]){remember();Object.assign(state,FIBER_STYLES[b.dataset.fiberStyle]);mark();renderControls();toast('Trama applicata alla tua materia');}
 if(b.id==='particle-sphere'){remember();particleSphere(state);syncMasterStates();mark();renderControls();toast('Sfera piena · deformazioni e campi disattivati');}
 if(b.dataset.filmLight==='soft'){remember();state.environment='studio';state.environmentPower=1.7;state.lights=[{...newLight(1),color:'#ffffff',x:-3,y:2,z:3,power:3,size:1.1,visible:false},{...newLight(2),color:'#ffffff',x:2,y:-1,z:2,power:1.7,size:.7,visible:false}];mark();renderControls();toast('Luci morbide bianche · modificabili in Luci');}
 if(b.dataset.filmLook==='cobalt'){remember();upgrade(state);Object.assign(state,INTERFERENCE_STYLE,usesParticleSurface(state)?{pFilm:1}:{});mark();renderControls();toast('Interferenza cobalto e oro · regola Spessore e Contrasto');}
 if(b.dataset.particleFilm&&FILM_STYLES[b.dataset.particleFilm]){remember();Object.assign(state,FILM_STYLES[b.dataset.particleFilm]);mark();renderControls();setPlaying(true);toast('Pellicola applicata · forma e palette conservate');}
 if(b.dataset.particleMaterial){remember();Object.assign(state,b.dataset.particleMaterial==='pearl'?{metal:.08,roughness:.3,gloss:.8,iridescence:.65,pLighting:1,emission:.12,filmThickness:420,iridShift:0}:{metal:1,roughness:.2,gloss:.9,iridescence:0,pLighting:1,emission:.06});mark();renderControls();toast('Materia applicata · palette conservata');}
 if(b.id==='vary-motion'){remember();state=varyParticleMotion(state,crypto.getRandomValues(new Uint32Array(1))[0],randomAmount);mark();renderControls();setPlaying(true);toast('Nuova coreografia · materia e colori conservati');}
 if(b.dataset.stroke){sculptAction(b.dataset.stroke,Number(b.dataset.at));return;}
 if(b.id==='load-bloom-example'){remember();adopt(bloomExample(),'Bloom · fiore animato');syncMasterStates();setPlaying(true);}
 if(b.dataset.textureStyle!==undefined){remember();textureStyle(state,Number(b.dataset.textureStyle));mark();renderControls();toast('Texture applicata · forma e materia conservate');}
 if(b.dataset.growthStudy!==undefined){remember();upgrade(state);Object.assign(state,GROWTH_STUDIES[Number(b.dataset.growthStudy)].values);mark();renderControls();toast('Crescita applicata');}
 if(b.dataset.roots){
  const n=Number(b.dataset.roots);
  if(![1,5,12,24].includes(n))return;
  const locks=new Set(state.controlLocks||[]);
  remember();
  if(!locks.has('bioSites'))state.bioSites=n;
  if(!locks.has('bioAttach')&&n>1)state.bioAttach=1;
  mark();renderControls();toast(state.bioSites+' punti di germinazione · regola Scala della crescita per la copertura');return;
 }
 if(b.id==='bio-glb'&&!busy){
   const snapshot=structuredClone(state),time=phase;
   b.disabled=true;
   Promise.all([import('./growth-pass.js?v=8ebd98b0900c'),import('./growth-glb.js?v=8ebd98b0900c')]).then(async ([pass,file])=>{
    const mesh=await pass.captureGrowth(renderer,snapshot,time);
    const link=document.createElement('a');link.download='Prisma-crescita.glb';
    link.href=URL.createObjectURL(file.growthGLB(mesh));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    toast('Esportata la geometria della crescita');
   }).catch(e=>toast(e.message)).finally(()=>{b.disabled=false;mark()});
  }
 if(b.id==='reset-growth'){remember();Object.assign(state,GROWTH_DEFAULTS);mark();renderControls();toast('Crescita azzerata');}
 if(b.id==='reset-texture'){remember();for(const k of ['textureDepth','textureScale','textureOrganic','textureAngle','textureWrinkles','textureFolds','textureWear','textureRipples','surfaceTexture','textureRandomness','textureWarp','textureLink','texturePatch','textureSeed'])state[k]=EXTRA_BASE[k];mark();renderControls();toast('Texture azzerata');}
 if(b.id==='organic-spines'){remember();upgrade(state);state.petalBlend=Math.max(.78,state.petalBlend||0);state.petalRoot=Math.max(.55,state.petalRoot||0);state.petalRandom=Math.max(.22,state.petalRandom||0);state.petalDisorder=Math.max(.28,state.petalDisorder||0);state.petalWander=Math.max(.18,state.petalWander||0);state.petalKnots=Math.max(.2,state.petalKnots||0);if(Math.abs(state.petalCurl)<.01)state.petalCurl=.18;mark();renderControls();toast('Punte fuse nella superficie · materia e colori conservati')}
 if(b.dataset.sculpt!==undefined){remember();sculpt(state,Number(b.dataset.sculpt));syncMasterStates();mark();renderControls();}
 if(b.dataset.lightSource!==undefined&&state.lights.length<MAX_LIGHTS){remember();upgrade(state);const id=nextSceneItemId(state,'lights');state.lights.push({...newLight(id),...LIGHT_SOURCES[Number(b.dataset.lightSource)].values});selectedLightId=id;mark();renderControls();setMode('light');}
 if(b.dataset.backdrop!==undefined){const backdrop=BACKDROPS[Number(b.dataset.backdrop)];if(backdrop){remember();Object.assign(state,{bgMode:backdrop.mode||'studio',background:backdrop.colors[0],background2:backdrop.colors[1],bgHeight:-.65,bgSoftness:1.1,bgWash:backdrop.wash??.12,bgShade:backdrop.shade??.06});mark();renderControls();toast(`Fondale ${backdrop.name}`);}}
 if(b.id==='finish-palette-add'&&state.finishPaletteColors.length<MAX_COLORS){remember();state.finishPaletteColors.push(state.finishPaletteColors.at(-1));mark();renderControls()}
 if(b.id==='finish-palette-copy'){remember();state.finishPaletteColors=[...state.palette];mark();renderControls()}
 if(b.dataset.finishPaletteRemove!==undefined&&state.finishPaletteColors.length>1){remember();state.finishPaletteColors.splice(Number(b.dataset.finishPaletteRemove),1);mark();renderControls()}
 if(b.dataset.finishPaletteMove!==undefined){const i=Number(b.dataset.finishPaletteMove),j=i+Number(b.dataset.direction);if(j>=0&&j<state.finishPaletteColors.length){remember();[state.finishPaletteColors[i],state.finishPaletteColors[j]]=[state.finishPaletteColors[j],state.finishPaletteColors[i]];mark();renderControls()}}
 if(b.id==='reset-palette-map'){remember();for(const [key,value]of Object.entries(FINISH_DEFAULTS))if(key.startsWith('finishPalette'))state[key]=structuredClone(value);for(const [key,track]of Object.entries(state.motions))if(key.startsWith('finishPalette'))track.enabled=false;mark();renderControls()}
 if(b.id==='add-light'&&state.lights.length<MAX_LIGHTS){remember();const id=nextSceneItemId(state,'lights');const light=newLight(id);light.x=(state.lights.length%2?1:-1)*2;light.color=state.palette[state.lights.length%state.palette.length];state.lights.push(light);selectedLightId=id;mark();renderControls();setMode('light')}
 if(b.dataset.lightSelect){selectedLightId=Number(b.dataset.lightSelect);renderControls();syncHandles()}
 if(b.dataset.removeLight){remember();const id=Number(b.dataset.removeLight);state.lights=state.lights.filter(l=>l.id!==id);if(state.pShadowLight===id)state.pShadowLight=-1;syncMasterStates();mark();renderControls()}
 if(b.id==='add-inside-light')addInsideLight();
 if(b.dataset.jumpTab){showTab(b.dataset.jumpTab);if(b.dataset.jumpParam){const input=$(`#controls [data-param="${b.dataset.jumpParam}"]`);for(let group=input?.closest('details');group;group=group.parentElement.closest('details'))group.open=true;input?.scrollIntoView({block:'nearest'});}return;}
 if(b.dataset.motionPreset){remember();motionPreset(state,b.dataset.motionPreset);phase=0;mark();renderControls();syncMasterStates();setPlaying(true);}
 if(b.dataset.legacyMaterial!==undefined){remember();Object.assign(state,LEGACY_MATERIAL_STYLES[+b.dataset.legacyMaterial].values,{renderVersion:2,fullness:1});state.fullness=1-state.hollow*(1-state.wallThickness);state.materialName=LEGACY_MATERIAL_STYLES[+b.dataset.legacyMaterial].name;mark();renderControls();}
 if(b.dataset.lightDepth){const l=state.lights.find(l=>l.id===selectedLightId);if(l){remember();if(b.dataset.lightDepth==='inside'){upgrade(state);const p=interiorPosition();[l.x,l.y,l.z]=p;Object.assign(l,{type:'orb',size:.12,length:.12});}else l.z=Math.max(1.5,Math.abs(l.z))*(b.dataset.lightDepth==='back'?-1:1);mark();renderControls()}}
 if(b.dataset.material!==undefined){remember();material(state,Number(b.dataset.material));state.materialName=MATERIAL_STYLES[+b.dataset.material].name;$('#art-name').textContent=state.materialName;mark();renderControls();$('#art-name').textContent=state.materialName;}
 if(b.id==='test-backlight'){remember();let l=state.lights.find(l=>l.id===selectedLightId);if(!l){l=newLight(nextSceneItemId(state,'lights'));state.lights.push(l);selectedLightId=l.id}Object.assign(l,{enabled:true,visible:true,type:'circle',x:0,y:.12,z:-2.6,size:.22,power:2.6,softness:.1,color:'#dfeaff',orbit:{...l.orbit,enabled:true,mode:'cycle',cycles:1,phase:0,direction:1,axis:'y'}});phase=0;syncMasterStates();mark();renderControls();setPlaying(true);toast('Luce in orbita · passa davanti e dietro la figura')}
 if(b.dataset.fractalFormula!==undefined){remember();upgrade(state);state.fractalKind=Number(b.dataset.fractalFormula);if(!(state.fractalAmount>0))state.fractalAmount=1;mark();renderControls();return;}
 if(b.dataset.baseForm!==undefined||b.dataset.startProfile){
  const seed=b.dataset.startProfile,form=seed?0:Number(b.dataset.baseForm);
  const fromSeed=state.baseForm===0&&state.stretchY===.02&&state.stretchZ===.06&&[.02,1].includes(state.stretchX);
  if(!BASE_FORMS[form]||!seed&&!fromSeed&&form===state.baseForm)return;
  const label=hasBotanicalGrowth(state)?'Forma di supporto':'Forma di base';
  const change=label+' · '+(seed?b.textContent:BASE_FORMS[form]);
  const previousForm=state.baseForm;
  remember(undefined,change);
  const values={baseForm:form};
  if(seed||fromSeed)Object.assign(values,{stretchX:seed==='point'?.02:1,stretchY:seed?.02:1,stretchZ:seed?.06:1});
  for(const [k,v] of Object.entries(values))if(!state.controlLocks?.includes(k))state[k]=v;
  syncBaseTitle(previousForm);mark();renderControls();
  if(e.detail===0)$('#controls .primitive-select')?.focus({preventScroll:true});
  toast(change);if(gpuPaused)retryPreview();return;
 }
 if(b.dataset.glyphStyle!==undefined){remember();state.finishGlyphStyle=Number(b.dataset.glyphStyle);state.finishGlyph=true;state.finishEnabled=true;mark();renderControls();}
 if(b.id==='reset-edge'){remember();Object.assign(state,EDGE_DEFAULTS);mark();renderControls();}
 if(b.id==='reset-glitch'){remember();Object.assign(state,GLITCH_DEFAULTS);mark();renderControls();}
 if(b.id==='reset-scan'||b.id==='reset-warp'||b.id==='reset-glass'){remember();const prefix=b.id==='reset-scan'?'finishScan':b.id==='reset-warp'?'finishWarp':'finishGlass';for(const [k,v]of Object.entries(FINISH_DEFAULTS))if(k.startsWith(prefix))state[k]=v;mark();renderControls();}
 if(b.id==='reset-glyph'){remember();Object.assign(state,GLYPH_DEFAULTS);mark();renderControls();}
 if(b.id==='finish-save-preset'){const filters=Object.fromEntries(finishPresetKeys.map(key=>[key,state[key]]));filters.motions=Object.fromEntries(Object.entries(state.motions).filter(([key])=>key.startsWith('finish')));save(new Blob([JSON.stringify({prismaFilters:1,filters},null,2)],{type:'application/json'}),'prisma-filtri.json');return;}
 if(b.id==='finish-load-preset'){$('#finish-preset-file').click();return;}
 if(b.id==='finish-compare'){randomAnchor??=structuredClone(state);state.finishCompare=!state.finishCompare;mark(false);renderControls();}
 if(['reset-photo','reset-mosaic','reset-rgb','reset-lens','reset-finishing'].includes(b.id)){remember();const values=b.id==='reset-photo'?TONE_NEUTRAL:b.id==='reset-lens'?{vignette:0,lensDistortion:0,grain:0,grainSize:1}:b.id==='reset-finishing'?{...FINISH_DEFAULTS,finishTone:state.finishTone}:Object.fromEntries(Object.entries(FINISH_DEFAULTS).filter(([k])=>b.id==='reset-rgb'?k.startsWith('finishRgb'):k.startsWith('finishCell')||k.startsWith('finishMosaic')));Object.assign(state,structuredClone(values));mark();renderControls();}
});
function applyPreset(i,kind=state.engine){remember();workflowTools?.closeEditor();switchAssistantHistory([]);renderer?.resetLiveDynamics();state=kind==='particles'?particleCreation(newCreation(),i,state.seed):preset(i);activePreset=i;randomAnchor=structuredClone(state);phase=0;mark(false);const title=(state.engine==='particles'?PARTICLE_STUDIES:PRESETS)[i].name;$('#art-name').textContent=title;beginScenePreview('presets/'+(kind==='particles'?'particle-':'')+i+'.webp',title);$('#seed').value=state.seed;$$('.preset').forEach((p,j)=>p.classList.toggle('active',p.dataset.preset===String(i)&&p.dataset.presetEngine===kind));renderControls();syncTransport();syncHandles()}
function particleLayerLabel(i){const p=particleCreation(newCreation(),i);return [[p.pCount>0&&p.pOpacity>0,"Granelli"],[p.pLinks>0,"Fili"],[p.pTrailCount>0,"Scie"],[p.pLiving>0,"Pelle"]].filter(([on])=>on).map(([,name])=>name).join(" + ");}
function makePresets(){
 const cards=[];
 for(const [kind,scenes] of [['solid',PRESETS],['particles',PARTICLE_STUDIES]]){
  scenes.forEach((p,i)=>{
   const prefix=kind==='particles'?'particle-':'',photo=prefix+i;
   const detail=kind==='particles'?particleLayerLabel(i):p.label;
   cards.push(`<button class="preset" data-preset="${i}" data-preset-engine="${kind}" data-family="${presetFamily({...p.values,engine:kind})}" aria-label="Carica ${p.name}"><img class="preset-image" alt="" loading="lazy" src="presets/${photo}.webp"><span class="preset-name">${p.name}</span><span class="preset-sub">${detail}</span></button>`);
  });
 }
 cards.push('<button class="preset" data-veil-preset="petals" data-family="layers" aria-label="Carica Petali di velo"><img class="preset-image" alt="" loading="lazy" src="presets/veil-petals.webp"><span class="preset-name">Petali di velo</span><span class="preset-sub">Veli</span></button>');
 $('.rail-heading .count').textContent=String(cards.length).padStart(2,'0');$('#presets').innerHTML=cards.join('');
}
let presetRequest=0;
function cancelPendingRecipe(){
 ++presetRequest;
 if(loadingRecipe){beginScenePreview();dirty=true;}
}
// Wait for deliberate hover or keyboard focus. Only a catalogued project
// may start a speculative link. Leave the live desk and exports alone.
let hoverTimer,hoverCard,hoverRequest,hoverTime=-Infinity;
function releaseCard(){
 clearTimeout(hoverTimer);hoverRequest?.abort();hoverRequest=null;hoverCard=null;
}
function focusCard(event){
 const card=event.target.closest?.('[data-recipe-file]');
 if(!card||card===hoverCard)return;
 releaseCard();
 const file=card.dataset.recipeFile;
 if(!REFERENCE_PRESETS.some(x=>x.file===file))return;
 hoverCard=card;
 hoverTimer=setTimeout(async()=>{
  const eligible=()=>card===hoverCard&&card.isConnected&&card.getClientRects().length&&
   !document.hidden&&!busy&&!gpuPaused&&!playgroundSuspended&&!loadingRecipe&&!playing&&renderer&&!renderer.completionSync;
  if(!eligible()||performance.now()-hoverTime<1800)return;
  const controller=hoverRequest=new AbortController();
  try{
   const response=await fetch(new URL(file,location.href),{redirect:'error',signal:controller.signal});
   if(!response.ok)return;
   const raw=await response.text();
   if(controller.signal.aborted||!eligible())return;
   const q=readPreset(raw);
   if(renderer.primeSurface(q.state,q.phase||0))hoverTime=performance.now();
  }catch{/* An explicit open reports failures and retries normally. */}
 },320);
}
for(const type of ['pointerover','focusin'])document.addEventListener(type,focusCard);
for(const type of ['pointerout','focusout'])document.addEventListener(type,e=>{
 if(hoverCard?.contains(e.target)&&!hoverCard.contains(e.relatedTarget))releaseCard();
});
async function openReference(event){
 releaseCard();
 const recipe=event.target.closest('[data-recipe-file]');if(!recipe)return;
 const request=++presetRequest,file=recipe.dataset.recipeFile,dialog=recipe.closest('dialog');
 document.querySelectorAll('[data-recipe-file][aria-busy]').forEach(card=>card.removeAttribute('aria-busy'));
 recipe.setAttribute('aria-busy','true');recipe.dataset.openRequest=String(request);
 const current=()=>request===presetRequest&&(!dialog||dialog.open&&!$('#gallery-reference').hidden);
 try{
  if(!await loadRecipe(file,current))return;
  document.querySelectorAll('[data-recipe-file]').forEach(card=>card.classList.toggle('active',card.dataset.recipeFile===file));
  dialog?.close();toast('Scena aperta · '+$('#art-name').textContent);
 }catch(error){if(current())toast(error.message);}
 finally{if(recipe.dataset.openRequest===String(request)){recipe.removeAttribute('aria-busy');delete recipe.dataset.openRequest;}}
}
function growToward(project){
 const target=normalizeCreation(project.state);
 const tracks=evolutionTracks(state,sampleFrame(target,project.phase||0));
 const count=Object.keys(tracks).length;
 if(!count){toast('Nessuna variazione disponibile sulle tracce libere');return;}
 remember(undefined,'Evolvi verso '+project.name);
 workflowTools?.closeEditor();
 if(tracks.sceneGrains)state.sceneGrains=grainMix(state);
 Object.assign(state.motions,tracks);syncMasterStates();
 $('#gallery-dialog').close();seekLoop(0);mark();renderControls();setPlaying(true);
 toast(count+' curve aggiunte · Modifica i punti nella timeline');
}
function referenceMenu(target){
 const card=target.closest('[data-recipe-file]');if(!card)return;
 const url=new URL(location.pathname,location.origin);url.searchParams.set('preset',card.dataset.recipeFile);
 const name=card.querySelector('.preset-name')?.textContent||card.getAttribute('aria-label');
 return {anchor:card,label:name,items:[
  {label:'Carica nella scena',action:()=>card.click()},
  {label:'Evolvi verso il preset · aggiungi curve',action:async()=>{
   try{await loadRecipe(card.dataset.recipeFile,()=>true,true)}catch(error){toast(error.message)}
  }},
  {label:'Apri in una nuova scheda',action:()=>window.open(url.href,'_blank','noopener')},
  {label:'Copia link al preset',disabled:!navigator.clipboard?.writeText,action:async()=>{
   try{await navigator.clipboard.writeText(url.href);toast('Link al preset copiato');}catch{toast('Il browser non ha consentito la copia del link');}
  }}
 ]};
}
bindDesktopMenu($('#controls'),referenceMenu);
bindDesktopMenu($('#gallery-dialog'),referenceMenu);
$('#controls').addEventListener('click',openReference);
$('#presets').addEventListener('click',e=>{
 cancelPendingRecipe();
 const veil=e.target.closest('[data-veil-preset]');if(veil){remember();const next=newCreation();next.engine=state.engine;applyVeilLook(next,veil.dataset.veilPreset);adopt(next,veil.dataset.veilPreset==='halo'?'Aureola a strati':'Petali di velo',{},veil.querySelector('img')?.src);return;}const living=e.target.closest('[data-living-preset]');if(living){remember();const i=+living.dataset.livingPreset;adopt({...particleCreation(newCreation(),i,state.seed),engine:'solid'},PARTICLE_STUDIES[i].name,{},living.querySelector('img')?.src);return;}const p=e.target.closest('[data-preset]');if(p)applyPreset(+p.dataset.preset,p.dataset.presetEngine)});$('#reset').onclick=()=>{remember();adopt(newCreation(),'Sfera semplice',{ratio:16/9,phase:0});};
function restoreHistory(snapshot){
 openedItem=null;openedPerformance=null;
 restoreMusic(snapshot.pcMusic);
 beginScenePreview();
 if(assistantHistory!==snapshot.assistantHistory)switchAssistantHistory(snapshot.assistantHistory);
 else if(snapshot.assistantEntry)refreshAssistant?.();
 renderer?.resetLiveDynamics();state=snapshot.state;if(snapshot.name)$('#art-name').textContent=snapshot.name;ratio=snapshot.ratio;phase=snapshot.phase;syncAspect();fitBoard();}
function moveHistory(from,to,undone){
 let step=from.pop();
 while(step&&!step.assistantEntry&&step.playback===undefined&&from.length&&step.ratio===ratio&&JSON.stringify(step.state)===JSON.stringify(state))step=from.pop();
 if(!step)return;
 to.push({...projectSnapshot(),state:structuredClone(state),assistantEntry:step.assistantEntry,label:step.label,
  ...(typeof step.playback==='boolean'?{playback:playing}:{})});
 if(step.assistantEntry)step.assistantEntry.undone=undone;
 restoreHistory(step);syncMasterStates();
 if(typeof step.playback==='boolean')setPlaying(step.playback);
 else if(!hasMotion(state))setPlaying(false);
 mark(false);randomAnchor=structuredClone(state);renderControls();historyButtons();
 $('#seed').value=state.seed;workflowTools?.refreshStatus();
}
function undo(){keyGesture=null;dragBefore=null;moveHistory(history,future,true);}
function redo(){keyGesture=null;dragBefore=null;moveHistory(future,history,false);}
$('#undo').onclick=undo;$('#redo').onclick=redo;
document.addEventListener('keydown',e=>{
 if(playgroundSuspended||$('dialog[open]'))return;
 const textField=e.target.matches('textarea,input:not([type]),input[type=text],input[type=search],[contenteditable=true]');
 if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())&&!textField){e.preventDefault();dragBefore=null;(e.shiftKey||e.key.toLowerCase()==='y')?redo():undo();return;}
 if(!e.target.matches('input,select,textarea,button,[contenteditable=true]')&&e.code==='Space'){e.preventDefault();setPlaying(!playing);}
});
function syncAspect(){
 const select=$('#aspect');let custom=select.querySelector('[data-custom-aspect]');
 const stock=[...select.options].find(option=>option!==custom&&Math.abs(Number(option.value)-ratio)<.001);
 if(stock){custom?.remove();select.value=stock.value;return;}
 if(!custom){custom=document.createElement('option');custom.dataset.customAspect='';select.append(custom);}
 custom.value=String(ratio);custom.textContent=ratio.toLocaleString('it-IT',{maximumFractionDigits:3})+' : 1';select.value=custom.value;
}
function fitBoard(){const v=$('#viewport');v.style.setProperty('--board-ratio',ratio);const maxW=v.clientWidth,maxH=v.clientHeight;let w=maxW,h=w/ratio;if(h>maxH){h=maxH;w=h*ratio}const width=`${Math.floor(w)}px`,height=`${Math.floor(h)}px`;if(board.style.width!==width||board.style.height!==height){renderer?.cancelCooperative();cancelIdlePreview();previewRevision++;refined=false;lastEdit=performance.now();board.style.width=width;board.style.height=height;dirty=true}forceEditor?.sync();guideEditor?.sync();dynamicsOverlay?.sync();}
new ResizeObserver(fitBoard).observe($('#viewport'));$('#aspect').onchange=e=>{remember();ratio=+e.target.value;fitBoard();mark(false)};
$('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('#viewport').requestFullscreen)await $('#viewport').requestFullscreen();else toast('Usa la modalità a schermo intero del browser.')}catch{toast('Schermo intero non disponibile in questo browser.')}};
function setMode(m){
 mode=m;
 for(const key of ['rotate','move','light','attract','repel','guide','avoid']){
  const tool=$('#'+key+'-tool');
  tool.classList.toggle('active',key===m);
  tool.setAttribute('aria-pressed',String(key===m));
 }
 const fieldMode=['attract','repel','guide','avoid'].includes(m);
 const summary=document.querySelector('.scene-interactions > summary');
 if(summary){
  summary.classList.toggle('tool-in-use',fieldMode);
  const title=summary.querySelector('.active-scene-tool');if(title)title.textContent=fieldMode?$('#'+m+'-tool .tool-label').textContent:'Interagisci';
 }
 $('#light-handles').hidden=m!=='light';
 $('#gesture-hint').textContent={rotate:'Trascina per ruotare · scorri per ingrandire',move:'Trascina per spostare la figura',light:'Trascina le luci · scorri sui punti per la profondità',attract:'Clic per attirare · rotella per il raggio',repel:'Clic per respingere · rotella per il raggio',guide:'Trascina per disegnare · sposta i nodi per piegare la curva',avoid:'Disegna una curva di repulsione · regola la forza in Interazione'}[m];
 syncHandles();
}
['rotate','move','light'].forEach(m=>$(`#${m}-tool`).onclick=()=>setMode(m));$('#fit').onclick=()=>{remember();state.scale=1;state.pVolumeDolly=0;state.positionX=0;state.positionY=0;state.rotateX=0;state.rotateY=0;mark();renderControls()};
function syncHandles(){
 if(mode==='rotate'){
  const hint='Clic per selezionare · trascina per ruotare · Alt + trascina per deformare';
  const label=$('#gesture-hint');if(label.textContent!==hint)label.textContent=hint;
 }
 dynamicsOverlay?.sync();forceEditor?.sync();guideEditor?.sync();const container=$('#light-handles'),ids=state.lights.filter(l=>l.enabled).map(l=>l.id);
 if([...container.children].map(el=>Number(el.dataset.lightId)).join(',')!==ids.join(','))container.innerHTML=state.lights.filter(l=>l.enabled).map(l=>`<button class="light-handle" data-light-id="${l.id}" aria-label="Sposta luce ${l.id}"></button>`).join('');
 for(const el of container.children){const l=state.lights.find(l=>l.id===Number(el.dataset.lightId)),index=state.lights.indexOf(l),w=Math.max(1,ratio),h=Math.max(1,1/ratio);el.style.left=`${Math.max(4,Math.min(96,(l.x/(3.4*w)+.5)*100))}%`;el.style.top=`${Math.max(4,Math.min(96,(.5-l.y/(3.4*h))*100))}%`;el.style.borderColor=l.color;el.style.color=l.color;const inside=fieldAt(state,[l.x,l.y,l.z])<0;el.classList.toggle('inside',inside);el.classList.toggle('behind',!inside&&l.z<0);el.classList.toggle('selected',l.id===selectedLightId);el.textContent=String(index+1)+(inside?'●':l.z<0?'−':'');el.setAttribute('aria-label',`Trascina ${lightLabel(l,index)}, ${inside?'dentro':l.z<0?'dietro':'davanti'} alla figura`);el.title=`${lightLabel(l,index)} · X ${l.x.toFixed(1)}, Y ${l.y.toFixed(1)}, Z ${l.z.toFixed(1)}`;}
}
let drag=null;const pointers=new Map();canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){
  drag={x:e.clientX,y:e.clientY,s:structuredClone(state),mode,pickable:!e.shiftKey&&(mode==='rotate'||mode==='move')};
 }else if(pointers.size===2){
  if(!drag.moved)remember(drag.s);
  drag.moved=true;drag.pickable=false;const a=[...pointers.values()];drag.pinch=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);drag.baseScale=state.scale}});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId)||!drag)return;
 if(!drag.moved){
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
  drag.moved=true;remember(drag.s);
 }
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const a=[...pointers.values()];state.scale=clampValue('scale',drag.baseScale*Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)/drag.pinch)}else{const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(mode==='rotate'&&!e.shiftKey){state.rotateY=((drag.s.rotateY+dx*.45+540)%360)-180;state.rotateX=clampValue('rotateX',drag.s.rotateX+dy*.45)}else if(mode==='move'||e.shiftKey){const size=Math.min(board.clientWidth,board.clientHeight);state.positionX=clampValue('positionX',drag.s.positionX+dx/size*3.4);state.positionY=clampValue('positionY',drag.s.positionY-dy/size*3.4)}else{const l=state.lights.find(l=>l.id===selectedLightId),origin=drag.s.lights.find(l=>l.id===selectedLightId);if(l&&origin){l.x=Math.max(-5,Math.min(5,origin.x+dx/Math.min(board.clientWidth,board.clientHeight)*3.4));l.y=Math.max(-5,Math.min(5,origin.y-dy/Math.min(board.clientWidth,board.clientHeight)*3.4))}}}mark();['scale','rotateX','rotateY','positionX','positionY','lightAngle','lightHeight'].forEach(syncValue)});
function endDrag(e){
 if(!pointers.delete(e.pointerId))return;
 if(!pointers.size){
  const tap=drag?.pickable&&!drag.moved&&drag.mode===mode&&e.type==='pointerup'&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4;
  drag=null;if(tap)selectAt(e);
 }else if(drag){
  const pt=[...pointers.values()][0];drag={x:pt.x,y:pt.y,s:structuredClone(state),moved:true};
 }
}canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
canvas.addEventListener('wheel',e=>{
 e.preventDefault();
 if(!canvas.wheelTimer)remember();
 clearTimeout(canvas.wheelTimer);canvas.wheelTimer=setTimeout(()=>canvas.wheelTimer=null,300);
 const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
 if(!e.altKey){
  setValue('pVolumeDolly',(state.pVolumeDolly||0)-pixels*.0005);
 }else setValue('scale',state.scale-pixels*.001);
},{passive:false});
function lightMenu(target){
 const anchor=target.closest('[data-light-id],[data-light-select]');
 if(!anchor)return;
 const id=Number(anchor.dataset.lightId||anchor.dataset.lightSelect),light=state.lights.find(item=>item.id===id);
 if(!light)return;
 function change(label,edit){remember(undefined,label);edit();syncMasterStates();mark();renderControls();syncHandles();}
 return {anchor,label:lightLabel(light,state.lights.indexOf(light)),items:[
  {label:'Modifica luce…',action:()=>{selectedLightId=id;showTab('light');setMode('light');}},
  {label:light.enabled?'Spegni luce':'Accendi luce',action:()=>change('Attivazione luce',()=>{light.enabled=!light.enabled;})},
  {label:'Duplica luce',disabled:state.lights.length>=MAX_LIGHTS,action:()=>change('Duplica luce',()=>{
   const copy=structuredClone(light);copy.id=nextSceneItemId(state,'lights');state.lights.push(copy);selectedLightId=copy.id;
  })},
  {label:'Rimuovi luce',action:()=>change('Rimuovi luce',()=>{
   state.lights=state.lights.filter(l=>l.id!==id);if(state.pShadowLight===id)state.pShadowLight=-1;if(selectedLightId===id)selectedLightId=state.lights[0]?.id;
  })}
 ]};
}
bindDesktopMenu($('#controls'),lightMenu);
bindDesktopMenu($('#light-handles'),lightMenu);
let lightDrag=null;
$('#light-handles').addEventListener('pointerdown',e=>{const handle=e.target.closest('[data-light-id]');if(!handle||e.button!==0)return;e.stopPropagation();handle.setPointerCapture(e.pointerId);const l=state.lights.find(l=>l.id===Number(handle.dataset.lightId));selectedLightId=l.id;if(playing)setPlaying(false);lightDrag={id:l.id,x:e.clientX,y:e.clientY,start:{...l}};renderControls();syncHandles()});
$('#light-handles').addEventListener('pointermove',e=>{if(!lightDrag)return;const l=state.lights.find(l=>l.id===lightDrag.id);if(!l)return;
 if(!lightDrag.moved){
  if(Math.hypot(e.clientX-lightDrag.x,e.clientY-lightDrag.y)<3)return;
  remember();lightDrag.moved=true;
 }
 const scale=3.4/Math.min(board.clientWidth,board.clientHeight);if(e.shiftKey)l.z=Math.max(-5,Math.min(5,lightDrag.start.z+(e.clientY-lightDrag.y)*scale));else{l.x=Math.max(-5,Math.min(5,lightDrag.start.x+(e.clientX-lightDrag.x)*scale));l.y=Math.max(-5,Math.min(5,lightDrag.start.y-(e.clientY-lightDrag.y)*scale))}mark();['x','y','z'].forEach(k=>syncNested(`lights.${l.id}.${k}`))});
for(const type of ['pointerup','pointercancel'])$('#light-handles').addEventListener(type,()=>{
 if(lightDrag&&!lightDrag.moved&&type==='pointerup')inspectHits([{id:13}],null,null,lightDrag.id);
 lightDrag=null;
});
$('#light-handles').addEventListener('wheel',e=>{const h=e.target.closest('[data-light-id]');if(!h)return;e.preventDefault();const l=state.lights.find(l=>l.id===Number(h.dataset.lightId));remember();l.z=Math.max(-5,Math.min(5,l.z-e.deltaY*.01));mark();syncNested(`lights.${l.id}.z`)},{passive:false});
$('#light-handles').addEventListener('keydown',e=>{const h=e.target.closest('[data-light-id]');if(!h||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const l=state.lights.find(l=>l.id===Number(h.dataset.lightId));remember();const key=e.shiftKey?'z':e.key==='ArrowLeft'||e.key==='ArrowRight'?'x':'y';l[key]=Math.max(-5,Math.min(5,l[key]+(e.key==='ArrowRight'||e.key==='ArrowUp'?.15:-.15)));mark();syncNested(`lights.${l.id}.${key}`)});
function setPlaying(value){if(playing!==value){renderer?.cancelCooperative();cancelIdlePreview();previewRevision++;refined=false;dirty=true;lastEdit=performance.now();}playing=value;lastTick=0;$('#play').innerHTML=icon(playing?'pause':'play');$('#play').setAttribute('aria-label',playing?'Metti in pausa':'Avvia animazione');$('#play-label').textContent=playing?'Movimento in corso':'Riproduci'}
$('#play').onclick=()=>setPlaying(!playing);$('#motion-tab').onclick=()=>showTab('motion');$('#timeline').oninput=e=>seekLoop(+e.target.value/1000);
function seekLoop(turns){
 renderer?.resetLiveDynamics();turns=Math.max(0,Math.min(1,turns));
 phase=turns*Math.PI*2;mark(false);workflowTools?.syncPlayhead();studioDesk?.position();
}
function loopPosition(){return phase===Math.PI*2?1:((phase/(Math.PI*2))%1+1)%1;}
const playheadSlider=$('#timeline'),loopTimeLabel=$('#loop-time');
// Keep the timeline as an always-available scrub strip. The counter also
// accepts an exact time, without changing speed or loop duration.
const clockButton=document.createElement('button'),clockField=document.createElement('input');
clockButton.type='button';clockButton.className='editor-clock';
clockButton.title='Vai a un tempo preciso, in secondi';
clockButton.setAttribute('aria-label',clockButton.title);
clockField.type='number';clockField.step='any';clockField.min='0';clockField.hidden=true;
clockField.className='editor-seek';clockField.setAttribute('aria-label','Posizione in secondi');
loopTimeLabel.before(clockButton,clockField);clockButton.append(loopTimeLabel);
clockButton.onclick=()=>{
 const span=state.duration/state.speed;
 clockField.max=String(span);clockField.value=String(Number((loopPosition()*span).toFixed(4)));
 clockButton.hidden=true;clockField.hidden=false;clockField.focus();clockField.select();
};
function closeCounter(commit){
 if(clockField.hidden)return;
 const t=clockField.valueAsNumber;
 clockField.hidden=true;clockButton.hidden=false;
 if(commit&&Number.isFinite(t)){setPlaying(false);seekLoop(t*state.speed/state.duration);syncPlayTime();}
}
clockField.onkeydown=e=>{
 e.stopPropagation();
 if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();closeCounter(e.key==='Enter');clockButton.focus({preventScroll:true});}
};
clockField.onblur=()=>closeCounter(true);
const loopSeconds=new Intl.NumberFormat('it-IT',{maximumFractionDigits:1});
let shownElapsed=-1,shownDuration=-1;
const jogBar=document.createElement('span');
jogBar.className='frame-jog';
const jump=(frames)=>{
 setPlaying(false);
 const fps=exportFps||60,span=state.duration/state.speed;
 const sample=frames===0?0:Math.round(loopPosition()*span*fps)+frames;
 seekLoop(sample/(span*fps));syncPlayTime();
};
for(const [offset,label,path] of [[0,'Torna all’inizio','M4 3v14M16 4 7 10l9 6z'],[-1,'Indietro di un fotogramma','M4 4v12m11-12-8 6 8 6'],[1,'Avanti di un fotogramma','M16 4v12M5 4l8 6-8 6']]){
 const b=document.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);
 b.innerHTML='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6" aria-hidden="true"><path d="'+path+'"/></svg>';
 b.onclick=()=>jump(offset);jogBar.append(b);
}
$('#play').after(jogBar);
const timeTicks=document.createElement('div');timeTicks.className='time-ticks';timeTicks.setAttribute('aria-hidden','true');
playheadSlider.before(timeTicks);
playheadSlider.addEventListener('keydown',e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
  e.preventDefault();e.stopPropagation();jump((e.key==='ArrowRight'?1:-1)*(e.shiftKey?10:1));
 }
});

function syncPlayTime(){
 const position=loopPosition(),duration=state.duration/state.speed;
 playheadSlider.value=position*1000;playheadSlider.style.setProperty('--meter',position*100+'%');
 const precision=playing?10:1000;
 const elapsed=Math.round(position*duration*precision)/precision;
 if(shownElapsed===elapsed&&shownDuration===duration)return;
 if(shownDuration!==duration){
  timeTicks.replaceChildren();
  for(let i=0;i<=4;i++){
   const tick=document.createElement('span');
   tick.textContent=loopSeconds.format(i*duration/4)+' s';timeTicks.append(tick);
  }
 }
 shownElapsed=elapsed;shownDuration=duration;
 const current=playing?loopSeconds.format(elapsed):String(elapsed).replace('.',','),total=loopSeconds.format(duration);
 const currentText=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(Math.floor(elapsed%60)).padStart(2,'0')+'.'+String(Math.round(elapsed*1000)%1000).padStart(3,'0');
 loopTimeLabel.textContent=currentText;
 loopTimeLabel.dataset.duration=total+' s';
 playheadSlider.setAttribute('aria-valuetext',current+' s su '+total+' s');
}
function syncTransport(){syncPlayTime();if($('#motion-clock-status'))$('#motion-clock-status').textContent=clockStatus(state);if($('#effective-duration'))$('#effective-duration').textContent=`${(state.duration/state.speed).toFixed(1)} s`;}
let previewHasFrame=false,primedBrushScene=-1,refineAfter=0;
function primeEditorBrush(){
 if(!renderer||!previewHasFrame||loadingRecipe||playing||busy||dirty||thumbnailWork||drag||document.hidden||
    document.body.classList.contains('pg-open')||renderer.kind!=='solid'||state.sceneGrains||state.pVolumeContinuity||
    primedBrushScene===previewScene)return;
 primedBrushScene=previewScene;
 // The current scene remains usable if speculative linking is unavailable.
 try{renderer.primeBrush(state,animationPhase(state,phase));}catch{}
}
function beginScenePreview(src,title){
 // Never inherit a 4K limit, or the reduced grain budget, from the last scene.
 loopResolution.reset();previewQuality.setMode(previewQuality.mode);
 loadingRecipe=0;previewScene++;waitingForScene=true;previewHasFrame=false;previewPoster=null;preparingSince=0;
 if(src&&!bodyTracking?.active&&!gpuPaused){
  const image=new Image();image.alt='';image.className='preset-loading-image';
  previewPoster={image,title};image.onerror=()=>{
   if(previewPoster?.image!==image)return;
   previewPoster=null;if(!gpuPaused)renderMessage('Preparo l’anteprima…');
  };image.src=src;
 }
 if(!gpuPaused)renderMessage('Preparo l’anteprima…');
 return previewScene;
}
function renderMessage(message,recover=false){
 const box=$('#render-error'),poster=!recover&&previewPoster;
 box.classList.toggle('has-frame',!recover&&previewHasFrame&&canvas.width>1);box.classList.toggle('first-frame',!recover&&waitingForScene);box.classList.toggle('with-poster',!!poster);
 const text=document.createElement('p');text.textContent=poster?'Anteprima del preset · '+poster.title+' · Render in preparazione':message;
 if(poster)box.replaceChildren(poster.image,text);else box.replaceChildren(text);
 box.hidden=false;box.classList.toggle('preparing',!recover);
 if(recover){const actions=document.createElement('div');actions.className='recovery-actions';const retry=document.createElement('button');retry.className='primary';retry.textContent='Riprova anteprima';retry.onclick=retryPreview;const download=document.createElement('button');download.className='outline';download.textContent='Scarica progetto';download.onclick=()=>$('#project-download').click();actions.append(retry,download);box.append(actions);}
}
function suspendPreview(error){renderer?.cancelCooperative();cancelIdlePreview();gpuPaused=true;preparingSince=0;refining=false;refined=false;previewRevision++;setPlaying(false);renderSession.fail();persistCurrent();renderMessage(error?.message||'La grafica è stata sospesa. La creazione è conservata; puoi modificarla o scaricarla.',true);console.error(error);}
function rebuildPreview(){
 try{cancelIdlePreview();renderer?.dispose({loseContext:false});renderer=new Renderer(canvas);lastGpuSample=0;lastCompletedFrames=0;submissionTime=0;previewHasFrame=false;startupWarm=true;gpuPaused=false;preparingSince=0;previewQuality.recover();previewFilterIndex=0;dirty=true;refined=false;renderSession.begin();renderMessage('Ripristino l’anteprima…');}catch(error){suspendPreview(error);}
}
function retryPreview(){
 renderSession.restart();
 if(renderer?.gl.isContextLost()){manualRecoveryRequested=true;renderMessage('Ripristino la grafica. Creazione è conservata…');renderer.recoveryExtension?.restoreContext();setTimeout(()=>{if(renderer?.gl.isContextLost())renderMessage('La grafica non è ancora disponibile. Puoi riprovare o scaricare la creazione.',true);},3000);return;}
 rebuildPreview();
}
followMusicClock(t=>{if(!playgroundSuspended&&!document.hidden)frame(t,true);});
function frame(time,fromAudio=false){
 if(!fromAudio)requestAnimationFrame(frame);
 if(musicActive())time=performance.now();
 if(playgroundSuspended||proofPlaying||variantCover){lastTick=0;return;}
 if($('#performance-dialog').open&&time-(frame.statsTime||0)>400){updatePerformanceInfo();frame.statsTime=time;}
 if(document.hidden){cancelIdlePreview();refined=false;lastTick=0;return;}
 const pulse=scoreEditorPulse(state,musicFrame(),time,projectRevision);
 if(pulse){
  musicStyle(canvas,pulse);musicStyle(idleCanvas,pulse);
  if(pulse.active||musicMoving){cancelIdlePreview();dirty=true;refined=false;}
  musicMoving=pulse.active;
 }
 if(!pulse&&audioReactive?.tick(time)){cancelIdlePreview();dirty=true;refined=false;}
 if(!renderer||gpuPaused)return;
 if(bodyTracking?.tick(time)){cancelIdlePreview();dirty=true;refined=false;}
 if(bodyTracking?.active&&previewPoster)beginScenePreview();
 if(loadingRecipe)return;
 try{
  if(idleJob&&(busy||thumbnailWork||$('dialog[open]')))cancelIdlePreview();
  renderer.pollGpuTime();renderer.pollCompletion();const completed=renderer.completedFrames!==lastCompletedFrames;lastCompletedFrames=renderer.completedFrames;
  if(renderer.gpuSample!==lastGpuSample){lastGpuSample=renderer.gpuSample;const observation=previewSubmission||{interactive:false};if(previewQuality.observe(renderer.gpuMilliseconds,time,{gpu:true,...observation})){dirty=true;refined=false;}}
  const confirmsScene=previewSubmission?.scene===previewScene&&renderer.kind===previewSubmission.kind&&renderer.completedFrames>previewSubmission.beforeFrame;
  if((completed||waitingForScene)&&confirmsScene){
   if(submissionTime){
    const c=renderer.gpuMilliseconds||Math.max(1,time-submissionTime);
    const cost=Math.max(c,previewQuality.lastCpuCost||0,(time-submissionTime)*.52);
    if(previewSubmission.scene===previewScene&&!previewSubmission.warmup)loopResolution.update(previewSubmission.loopKey,time,cost,previewQuality.profile.budget,previewSubmission.grow);
   }
   // A cold link may have consumed the entire idle period before the first frame.
   if(!previewHasFrame||previewSubmission?.warmup)refineAfter=performance.now()+(previewSubmission?.warmup||state.growthAmount>0?4200:450);
   waitingForScene=false;previewPoster=null;if(!previewHasFrame&&!playgroundModule)idleCallback(anticipateFlow);
    previewHasFrame=true;renderSession.complete();if(!$('#render-error').hidden){$('#render-error').hidden=true;$('#render-error').replaceChildren();}if(!renderer.timerExtension&&submissionTime&&previewQuality.observe(time-submissionTime,time,{gpu:true,...(previewSubmission||{interactive:false})})){dirty=true;refined=false;}submissionTime=0;
   if(startupWarm){startupWarm=false;dirty=true;}
   if(previewSubmission.volumePreview)dirty=true;
   if(previewSubmission.caption)$('#preview-size').textContent=previewSubmission.caption;
  }
  if(time-lastEdit>650&&time>refineAfter&&previewHasFrame&&primedBrushScene!==previewScene)primeEditorBrush();
  if(!lastTick)lastTick=time;const dt=Math.max(0,(time-lastTick)/1000);lastTick=time;
  const trackedState=audition||bodyTracking?.preview(state)||state,previewState=pulse?musicScene(trackedState,pulse,true):audioReactive?.preview(trackedState)||trackedState;
  const moving=movingPreview(previewState)||!!renderer?.ultra?.pending;
  if(playing){phase+=(previewState.dynAmount>0?Math.min(dt,.1):dt)*previewState.speed*(musicSettings.custom?1:pulse?.rate??1)/state.duration*Math.PI*2;if(loopStatus(previewState).closed)phase%=Math.PI*2;if(moving){dirty=true;refined=false;}syncPlayTime();workflowTools?.syncPlayhead();studioDesk?.position();}
  // Keep at most one preview draw in flight. Idle refinement drains a cancelled
  // tile before returning this shared GPU slot to the interactive canvas.
  if(renderer.completionSync||(!dirty&&(refining||idleJob))||busy||thumbnailWork)return;
  if(dirty&&time-lastDraw>=15){
   const w=board.clientWidth,h=board.clientHeight,interactive=musicMoving||audioReactive?.active||bodyTracking?.active||playing||time-lastEdit<350||!!drag||!!lightDrag||!!forceEditor?.dragging||!!guideEditor?.dragging;
   // Moving weaves follow the measured GPU budget.
   // A still image, the idle refinement and the export keep all 1800.
   if(w&&h){const options={preview:true,gardenChanged:()=>{dirty=true},quality:'fast',liveDynamics:true,frameInterval:playing?Math.min(dt,.067):0,geometryBudget:interactive?previewQuality.workload:1,botanicalPreview:interactive&&previewQuality.mode!=='detail',rayBudget:interactive&&previewQuality.mode!=='detail'&&previewState.structWeave>0&&previewState.structWeaveBranching>0?Math.round(480+1320*Math.pow(previewQuality.workload,3)):0};
    // Use the unmodulated graph for neighbourhoods, the sound-driven pose for vertices.
    if(pulse?.active)options.webRest=trackedState;
    // The volume and its fields can already play while the last few percent
    // of refractive surface are compiling. Never change the stored mix, and
    // only hand off to the complete pair after the first real image is visible.
    const earlyVolume=previewState.pVolumeContinuity>=.9&&previewState.pVolumeContinuity<1&&
     previewState.pVolumeDensity>0&&previewState.engine==='solid'&&!previewState.pLiving&&
     !previewState.sceneGrains&&!previewState.filLength&&!previewState.motions?.pVolumeContinuity?.enabled&&
     !previewState.motions?.sceneGrains?.enabled&&!previewState.finishFeedback&&
     renderer.layerPlan(previewState,phase)?.fieldOnly;
    const firstVolume=earlyVolume&&!previewHasFrame;
    const handoff=earlyVolume&&previewSubmission?.scene===previewScene&&previewSubmission.volumePreview;
    options.volumePreview=!!(firstVolume||handoff&&(forceEditor?.dragging||time-lastEdit<180));
    const ready=renderer.prepare(previewState,phase,options);
    if(firstVolume&&!preparingSince){
     // Queue the surface link behind the volume shaders, without forcing a
     // synchronous query. Subsequent pointer events only update uniforms.
     renderer.prepare(previewState,phase,{...options,volumePreview:false});
    }
    if(!ready){
     if(!preparingSince){
      preparingSince=time;previewExpired=gpuDeadline();renderSession.begin();persistCurrent();
      if(!earlyVolume||!previewHasFrame)renderMessage('Preparo l’anteprima…');
     }
     // Keep the actual preview or the saved still on screen. Show real
     // elapsed time, not an estimate of GPU compiler progress.
     const seconds=Math.floor((time-preparingSince)/1000);
     if(seconds>=1&&(!earlyVolume||!previewHasFrame)){
      const message=$('#render-error p');
      if(message&&message.dataset.seconds!==String(seconds)){
       message.dataset.seconds=String(seconds);
       message.textContent=(previewPoster?'Anteprima salvata · '+previewPoster.title+' · ':'')+'Preparo la scena · '+seconds+' s';
      }
     }
     if(previewExpired?.())throw Error('La preparazione richiede troppo tempo. Riprova con l’anteprima fluida.');
     if(!earlyVolume||!previewHasFrame)return;
     options.volumePreview=true;
     if(!renderer.prepare(previewState,phase,options))return;
    }
    if(handoff&&!options.volumePreview&&!previewSubmission.primed){
     if(renderer.primeVolumeSurface(previewState,phase,options)){previewSubmission.primed=true;return;}
    }
    const justPrepared=!!preparingSince;if(!options.volumePreview)preparingSince=0;
    const stable=moving&&stillRefinementEnabled()&&previewQuality.mode!=='fluid'&&!justPrepared&&!startupWarm&&
     !musicMoving&&!audioReactive?.active&&!bodyTracking?.active&&!drag&&!lightDrag&&!forceEditor?.dragging&&!guideEditor?.dragging&&
     time-lastEdit>175&&!(previewState.finishEnabled!==false&&previewState.finishFeedback&&previewState.finishFeedbackMix>0);
    // A new scene invalidates the budget. Moving a slider inside that scene
    // pauses refinement without throwing away the resolution already earned.
    const loopKey=stillRefinementEnabled()&&previewQuality.mode!=='fluid'?[previewScene,w,h,devicePixelRatio].join('/'):null;
    if(loopKey!==loopResolution.key)loopResolution.reset(loopKey,time);
    let [width,height]=previewQuality.size(w,h,devicePixelRatio||1,interactive,loopResolution.gain);if(startupWarm&&Math.max(width,height)>192){const scale=192/Math.max(width,height);width=Math.max(1,Math.round(width*scale));height=Math.max(1,Math.round(height*scale));}
    if(protectedRevision!==previewRevision){protectedRevision=previewRevision;renderSession.begin();}
    const before=performance.now(),bakes=renderer.bakeUploads||0;if(picking(renderer.gl))options.cooperative=false;
    if(renderer.draw(previewState,phase,width,height,options)){if(picking(renderer.gl))queueMicrotask(()=>finishPick(renderer.gl));const cost=performance.now()-before;
     // Initial field/JIT work is one-off; ongoing animated field bakes still
     // count toward the motion budget and retain adaptive pixel reduction.
     const kind=renderer.cooperativePreview?.busy?'solid':renderer.kind;
     const submitted=renderer.kind===kind?renderer.impl:renderer.implementations?.[kind];
     previewSubmission={scene:previewScene,kind,loopKey,volumePreview:options.volumePreview,grow:stable,beforeFrame:submitted?.completedFrames||0,interactive,warmup:startupWarm||justPrepared,preparing:!playing&&(renderer.bakeUploads||0)!==bakes};
     previewQuality.lastCpuCost=cost;
     const lowerDetail=previewQuality.workload<.999||options.botanicalPreview&&renderer.reducedBotanicalDetail;
     previewSubmission.caption=`${width} × ${height}${options.volumePreview?' · completo la superficie':interactive&&lowerDetail?' · dettaglio adattivo':''}`;dirty=false;lastDraw=time;submissionTime=time;
    }
   }
  }
  if(!playing&&!dirty&&!previewSubmission?.volumePreview&&(refined||!stillRefinementEnabled())&&time-lastEdit>1500&&time-(frame.lastPrime||0)>700){frame.lastPrime=time;primePreviewFilters();if(!primingExport&&primedRevision!==previewRevision&&time-lastEdit>3500)idleCallback(primeExport);}
  const feedbackVisible=previewState.finishEnabled!==false&&!previewState.finishCompare&&previewState.finishFeedback&&previewState.finishFeedbackMix>0&&(previewState.finishFeedbackMemory>0||luminousPrintEnabled(previewState));
  if(!audition&&stillRefinementEnabled()&&!previewSubmission?.volumePreview&&previewHasFrame&&!waitingForScene&&!feedbackVisible&&!musicMoving&&!audioReactive?.active&&!bodyTracking?.active&&!moving&&!dirty&&!refined&&!idleJob&&!renderer.completionSync&&time>refineAfter&&time-lastEdit>225&&!drag&&!lightDrag&&!forceEditor?.dragging&&!guideEditor?.dragging&&!$('dialog[open]'))refineIdlePreview();
 }catch(error){suspendPreview(error);}
}
function updatePerformanceInfo(){
 const stats=(idleCanvas.hidden?renderer:idleRenderer)?.lastImageGraphStats;
 const panel=$('#gpu-network');panel.hidden=!stats;
 if(stats){
  $('#gpu-network-total').textContent=stats.drawCalls+' passaggi GPU · '+(stats.bytes/1048576).toFixed(1)+' MiB di texture · '+stats.sceneCopies+' copie della scena';
  if(panel.open){
   const rows=stats.nodes.map(n=>{
    const row=document.createElement('li');
    const status=n.reused?'risultato in memoria':n.skipped?'calcolo evitato':n.calls+' passaggi';
    row.textContent=IMAGE_OPERATORS[n.op].label+' · '+n.id+' — '+status;
    return row;
   });
   $('#gpu-network-nodes').replaceChildren(...rows);
  }
 }
 const ms=renderer?.gpuMilliseconds,shown=idleCanvas.hidden?canvas:idleCanvas;$('#gpu-frame-info').textContent=gpuPaused?'Anteprima sospesa · creazione conservata':`Anteprima ${shown.width} × ${shown.height}${Number.isFinite(ms)?` · movimento GPU ${ms.toFixed(1)} ms`:' · misurazione in corso'}`;}
$('#performance-open').onclick=()=>{const info=renderer?.hardwareInfo();$('#gpu-name').textContent=info?.name||'GPU non rilevata';$('#gpu-software').hidden=!info?.software;$('#preview-quality').value=previewQuality.mode;updatePerformanceInfo();$('#performance-dialog').showModal();};
$('#preview-quality').onchange=e=>{previewQuality.setMode(e.target.value);try{localStorage.setItem('prisma-preview-quality',previewQuality.mode);}catch{}mark(false);toast('Qualità dell’anteprima aggiornata');};
const groupNames={shape:'Forma',material:'Materiale',color:'Colori',light:'Luci',background:'Sfondo',tone:'Colore ed esposizione',photo:'Filtri',motion:'Movimento'};
function renderLocks(){$('#lock-options').innerHTML=Object.entries(groupNames).map(([g,name])=>`<button class="lock ${locks[g]?'locked':''}" data-lock="${g}" aria-pressed="${!!locks[g]}">${icon(locks[g]?'lock':'unlock')}${name}</button>`).join('')}
function bindPercentReadout(id,onInput){
 const range=document.getElementById(id),output=document.getElementById(id+'-value');
 function sync(){const value=range.valueAsNumber,label=value+'%';range.setAttribute('aria-valuetext',label);output.textContent=label;onInput?.(value);}
 range.addEventListener('input',sync);sync();
}
$('#lock-options').onclick=e=>{const b=e.target.closest('[data-lock]');if(b){locks[b.dataset.lock]=!locks[b.dataset.lock];renderLocks()}};$('#random-settings').onclick=()=>{renderLocks();$('#random-dialog').showModal()};bindPercentReadout('variation',value=>{randomAmount=value/100;});$('#random-scope').onchange=e=>randomScope=e.target.value;
function doRandom(){remember();let seed=Number($('#seed').value)>>>0;if(!$('#repeat-seed').checked)seed=crypto.getRandomValues(new Uint32Array(1))[0];
 // Freeze the last manual edit once per variation sequence, outside live dragging.
 randomAnchor??=structuredClone(state);
 const source=$('#repeat-seed').checked?{...randomAnchor,engine:state.engine,pLiving:state.pLiving}:state;
 const next=varyCreation(source,seed,randomAmount,randomScope,locks);
 for(const [group,keys]of Object.entries(GROUPS))if(locks[group]||(randomScope!=='all'&&randomScope!==group&&!(randomScope==='sceneMotion'&&group==='motion')))for(const key of keys)next[key]=structuredClone(state[key]);
 if(locks.motion||!['all','motion','sceneMotion'].includes(randomScope))next.motions=structuredClone(state.motions);
 if(randomScope==='sceneMotion'&&!locks.motion&&!locks.light){const scene=varyCreation(state,seed,randomAmount,randomScope,locks);next.lights=scene.lights;next.environmentRotate=scene.environmentRotate;next.environmentCycles=scene.environmentCycles;}
 for(const key of workflowTools?.lockedKeys||[])if(Object.hasOwn(state,key))next[key]=structuredClone(state[key]);next.engine=state.engine;next.pLiving=state.pLiving;next.pVeilFromForm=state.pVeilFromForm;state=next;$('#seed').value=seed;mark(false);activePreset=-1;renderControls();syncMasterStates();toast('Variazione applicata · '+(randomScope==='all'?'gruppi sbloccati':$('#random-scope').selectedOptions[0].textContent));}

// Shape and randomization use the same seed editor. Only an explicit apply
// edits the scene; typing a seed for a future randomization remains reversible.
let seedHome=null;
function openSceneSeed(){
 const dialog=$('#random-dialog'),input=$('#seed');
 const field=input.closest('label');seedHome=document.createComment('seed');field.before(seedHome);$('#scene-seed-help').before(field);
 dialog.dataset.seedEditor=input.value;
 dialog.querySelector('h2').textContent='Seme della scena';
 input.value=state.seed;dialog.showModal();input.focus();input.select();
}
$('#random-dialog').addEventListener('close',()=>{
 const dialog=$('#random-dialog');
 if(dialog.hasAttribute('data-seed-editor')){
  const input=$('#seed');input.value=dialog.dataset.seedEditor;seedHome?.replaceWith(input.closest('label'));seedHome=null;
 }
 delete dialog.dataset.seedEditor;dialog.querySelector('h2').textContent='Variazione casuale';
});
$('#apply-scene-seed').onclick=()=>{
 const input=$('#seed');if(input.value===''||!input.reportValidity())return;
 const value=input.valueAsNumber;
 if(value!==state.seed){remember(undefined,'Seme della scena');state.seed=value;mark();renderControls();}
 if($('#random-dialog').hasAttribute('data-seed-editor'))$('#random-dialog').dataset.seedEditor=String(value);
 $('#random-dialog').close();
};
$('#seed').onchange=()=>{if(!$('#random-dialog').hasAttribute('data-seed-editor'))$('#repeat-seed').checked=true};$('#randomize').onclick=doSurprise;$('#random-apply').onclick=()=>{doRandom();$('#random-dialog').close()};
// Exports use a separate render surface, preserving the preview and its exact framing.
let proofPlaying=false,exportType='image',exportWidth=2048,exportHeight=2048,busy=false,cancelled=false,videoSession=null,exportRenderer=null,exportFps=60,loopMethod='seam',videoTarget='desktop';
const sizes=[['1024,1024','Quadrato · 1024 × 1024'],['2048,2048','Quadrato · 2048 × 2048'],['4096,4096','Quadrato · 4096 × 4096'],['1179,2556','Telefono · 1179 × 2556'],['2732,2048','Tablet · 2732 × 2048'],['3440,1440','Ultrawide · 3440 × 1440'],['3840,1080','Doppio monitor · 3840 × 1080'],['1080,1920','Verticale · 1080 × 1920'],['2160,3840','Verticale 4K · 2160 × 3840'],['1920,1080','Desktop · 1920 × 1080'],['3840,2160','Desktop 4K · 3840 × 2160'],['custom','Personalizzata']];
function exportUI(){const queue=$('#mp4-batch');if(queue)queue.hidden=exportType!=='video';const selected=sizes.find(([v])=>v===`${exportWidth},${exportHeight}`)?.[0]||'custom';let html='';if(exportType==='image')html=`<label class="field">Formato del file<select id="file-format"><option value="png">PNG · qualità e trasparenza</option><option value="jpeg">JPEG · file leggero</option><option value="webp">WebP · qualità e file compatto</option></select></label>`;
 if(exportType==='video')html=`<label class="field">Destinazione<select id="video-target"><option value="desktop" ${videoTarget==='desktop'?'selected':''}>Windows / Mac · video MP4</option><option value="iphone" ${videoTarget==='iphone'?'selected':''}>iPhone · video per Live Photo</option></select></label><label class="field">Fluidità del video<select id="video-fps"><option value="60" ${exportFps===60?'selected':''}>60 fps · massima fluidità</option><option value="30" ${exportFps===30?'selected':''}>30 fps · file più leggero</option></select></label>`;
 if(exportType!=='wallpaper'){html+=`<label class="field">Risoluzione<select id="export-resolution">${sizes.map(([v,n])=>`<option value="${v}" ${v===selected?'selected':''}>${n}</option>`).join('')}</select></label><div class="two-col"><label class="field">Larghezza<input id="export-width" type="number" min="64" max="4096" value="${exportWidth}"></label><label class="field">Altezza<input id="export-height" type="number" min="64" max="4096" value="${exportHeight}"></label></div><p class="export-meta" id="export-meta"></p>`}
 if(exportType==='video')html+='<div class="proof-options"><label class="field">Anteprima senza compressione<select id="proof-span"><option value="1">Primo secondo</option><option value="3">Primi 3 secondi</option><option value="0">Loop intero</option></select></label><p class="help" id="proof-size"></p><button type="button" class="outline full" id="proof-run">Calcola e riproduci</button></div>';
 if(exportType==='image')html+='<p class="help">Il download conserva l’istante visibile e l’inquadratura della tavola. PNG e WebP supportano lo sfondo trasparente.</p>';
 if(exportType==='video')html+=`<label class="field">Fine del video<select id="loop-method"><option value="seam" ${loopMethod==='seam'?'selected':''}>Raccorda se necessario</option><option value="natural" ${loopMethod==='natural'?'selected':''}>Usa la durata del ciclo più vicina</option><option value="fit" ${loopMethod==='fit'?'selected':''}>Adatta il moto alla durata</option><option value="raw" ${loopMethod==='raw'?'selected':''}>Mantieni il finale originale</option></select></label><p id="export-loop-status" class="help" aria-live="polite"></p><div id="video-notes" class="export-note"><strong>MP4 H.264 · ogni fotogramma calcolato</strong><br>Windows: importa il video in Lively Wallpaper o Wallpaper Engine.<br>Mac: importa il video in un’app per wallpaper video, ad esempio Dynamic Wallpaper Engine.<br>I sistemi non impostano automaticamente il file come sfondo.</div><p class="help">Velocità e movimenti seguono il pannello Movimento. Tieni questa scheda aperta durante l’esportazione. Il video usa il colore di sfondo anche quando la tavola è trasparente.</p>`;
 if(exportType==='wallpaper')html=`<div class="export-note"><strong>Un wallpaper interattivo in un solo file HTML.</strong><br>Contiene la tua creazione e il suo movimento, funziona anche offline e si adatta allo schermo.</div><p class="help">Windows: importa il file in Lively Wallpaper.<br>Mac: aprilo con un’app per wallpaper web che supporti file locali.<br>Puoi anche aprirlo nel browser a schermo intero.</p>`;
 html+='<div class="export-note">I filtri attivi e il loro ordine sono inclusi nel file, anche durante il confronto Prima.</div><button type="button" id="export-finishing" class="quiet full">Regola filtri prima dell’export</button>';if(musicActive())html+='<p class="export-note">Audio PC agisce in diretta. Il file esportato usa la scena di base e non contiene il suono del computer.</p>';else if(audioReactive?.active)html+='<p class="export-note">Audio live attivo: questo export usa la scena di base. Per includere l’influenza attuale scegli Audio → Congela risposta nella scena. La registrazione e il replay sono disponibili in Audio, ma questo export non include ancora la reazione animata.</p>';if(bodyTracking?.active)html+='<p class="export-note">Tracking live attivo: il file usa il preset. Per includere i campi attuali, chiudi qui e scegli Interazione → Mani e braccia → Congela questa influenza nel preset.</p>';$('#export-options').innerHTML=html;$('#download-label').textContent={image:'Scarica immagine',video:'Crea e scarica MP4',wallpaper:'Scarica wallpaper HTML'}[exportType];$('#export-message').textContent='';exportMeta();
}
function videoLoop(s){
 if(videoTarget==='iphone')return exportLoop({...s,duration:3,speed:1},loopMethod==='natural'?'fit':loopMethod);
 return exportLoop(s,loopMethod);
}
function exportMeta(){
 const el=$('#export-meta');if(!el)return;
 if(exportType!=='video'){el.textContent=exportWidth+' × '+exportHeight+' px';return;}
 const loop=videoLoop(state),width=exportWidth+exportWidth%2,height=exportHeight+exportHeight%2;
 el.textContent=`${width} × ${height} px · ${loop.seconds.toFixed(2)} s · ${exportFps} fps · ${Math.round(loop.seconds*exportFps).toLocaleString('it-IT')} fotogrammi`;
 const span=$('#proof-span');
 if(span){
  const size=proofSize(width,height,Math.round(loop.seconds*exportFps),exportFps,+span.value);
  $('#proof-size').textContent=size.frames+' fotogrammi a '+exportFps+' fps · '+size.label+' temporanei. Usa la qualità del video. Alla chiusura i dati vengono rimossi.';
 }
 const status=$('#export-loop-status');if(!status)return;
 const issue=loop.status.free?'La dinamica è libera. ':loop.status.temporal?'La persistenza tiene memoria dei fotogrammi. ':'';
 status.textContent=loop.repeat?'Ciclo completo.':issue+(loop.smooth?'Raccordo sfumato negli ultimi 0,42 s circa. Durata e cadenza conservate.':'Il finale può saltare alla ripartenza. Puoi scegliere il raccordo sfumato.');
}
function updateExportSize(w,h){exportWidth=w;exportHeight=h;ratio=w/h;syncAspect();fitBoard();exportMeta()}
let primingExport=null,primingPreview=false,primedRevision=-1,previewFilterIndex=0;
const idleCallback=callback=>typeof requestIdleCallback==='function'?requestIdleCallback(callback):setTimeout(callback,40);
function primeExport(){
 if(primingExport||primedRevision===previewRevision||busy||gpuPaused||document.hidden||exportType==='wallpaper')return;
 const scene=structuredClone(state),revision=previewRevision,at=phase;
 let task;
 task=(async()=>{
  try{
   if(!exportRenderer||exportRenderer.gl.isContextLost()){exportRenderer?.dispose();exportRenderer=new Renderer(document.createElement('canvas'));}
   const init={cancelled:()=>busy||revision!==previewRevision||document.hidden||playgroundSuspended};
   if(await exportRenderer.prepareAsync(scene,at,init)&&!init.cancelled()){
    for(const kind of scene.finishOrder||[]){
     const filter=FINISH_FILTERS[kind];
     if(filter&&scene[filter.enabled]&&scene[filter.mix]>0)exportRenderer.prepareFilter(kind);
    }
    primedRevision=revision;
   }
  }catch(error){console.debug('Preparazione anticipata export:',error.message);}
  finally{if(primingExport===task)primingExport=null;}
 })();
 primingExport=task;
}
function primePreviewFilters(){
 const effects=['mosaic','edge','warp','scan','feedback','glyph'];
 if(primingPreview||!renderer||previewFilterIndex>=effects.length)return;
 primingPreview=true;
 idleCallback(()=>{
  primingPreview=false;
  if(!document.hidden&&!playing&&!dirty&&!busy&&!idleJob&&!renderer.completionSync&&!renderer.gl.isContextLost()){
   try{renderer.prepareFilter(effects[previewFilterIndex++]);}catch(error){console.debug('Preparazione anticipata filtro:',error.message);}
  }
 });
}
$('#export-open').onclick=()=>{const large=exportType==='image'?2048:1920;if(ratio>=1){exportWidth=large;exportHeight=Math.round(large/ratio)}else{exportHeight=large;exportWidth=Math.round(large*ratio)}exportUI();$('#export-dialog').showModal();idleCallback(primeExport);};
$$('[data-export]').forEach(b=>b.onclick=()=>{if(busy)return;exportType=b.dataset.export;$$('[data-export]').forEach(x=>x.classList.toggle('selected',x===b));if(exportType==='video'&&Math.max(exportWidth,exportHeight)>1920){const factor=1920/Math.max(exportWidth,exportHeight);exportWidth=Math.round(exportWidth*factor/2)*2;exportHeight=Math.round(exportHeight*factor/2)*2}exportUI()});
$('#export-options').addEventListener('change',e=>{const el=e.target;if(el.id==='proof-span')exportMeta();if(el.id==='video-fps'){exportFps=Number(el.value);exportMeta()}if(el.id==='export-resolution'&&el.value!=='custom'){const [w,h]=el.value.split(',').map(Number);$('#export-width').value=w;$('#export-height').value=h;updateExportSize(w,h)}if(['export-width','export-height'].includes(el.id)){const w=+$('#export-width').value,h=+$('#export-height').value;if(w>=64&&h>=64&&w<=4096&&h<=4096){$('#export-resolution').value='custom';updateExportSize(w,h)}}if(el.id==='loop-method'){loopMethod=el.value;exportMeta()}if(el.id==='video-target'){videoTarget=el.value;exportMeta();}if(el.id==='video-target'&&el.value==='iphone'){updateExportSize(1080,1920);$('#export-width').value=1080;$('#export-height').value=1920;$('#export-resolution').value='1080,1920';$('#video-notes').innerHTML='<strong>iPhone · video verticale di 3 secondi</strong><br>Salva il video, convertilo in Live Photo con un’app come intoLive, poi selezionalo in Impostazioni → Sfondo → Aggiungi un nuovo sfondo → Live Photo.<br>L’animazione si attiva sulla schermata di blocco nei dispositivi e nelle versioni iOS compatibili; non viene riprodotta in loop sulla Home.'}});
const finishPresetKeys=[...Object.keys(FINISH_DEFAULTS).filter(key=>key!=='finishCompare'),...Object.keys(PHOTO_NEUTRAL),'finishOrder','imageGraph'];
async function importFinishPreset(input){
 const file=input.files[0];if(!file)return;
 try{
  if(file.size>MAX_PRESET_BYTES)throw Error('Scegli un preset filtri JSON di meno di 16 MB.');
  const {prismaFilters,filters}=JSON.parse(await file.text());
  if(prismaFilters!==1||!filters||Array.isArray(filters)||typeof filters!=='object')throw Error('Scegli un preset creato con Salva filtri.');
  const params=Object.fromEntries(finishPresetKeys.filter(key=>Object.hasOwn(filters,key)).map(key=>[key,filters[key]]));
  if(!Object.keys(params).length)throw Error('Il preset non contiene filtri.');
  if(params.finishFeedbackLumen>0&&!Object.hasOwn(params,'finishPrintLife'))params.finishPrintLife=0;
  const tracks=Object.fromEntries(Object.keys(state.motions).filter(key=>key.startsWith('finish')&&Object.hasOwn(filters.motions||{},key)).map(key=>[key,filters.motions[key]]));
  const values=normalizeCreation({...state,...params,imageGraph:params.imageGraph,motions:{...state.motions,...tracks}});
  remember();for(const key of finishPresetKeys)state[key]=values[key];for(const key of Object.keys(tracks))state.motions[key]=values.motions[key];
  state.finishCompare=false;renderer?.resetLiveDynamics();mark();renderControls();toast('Preset filtri applicato');
 }catch(error){toast(error instanceof SyntaxError?'Il file non è un preset filtri JSON.':error.message);}
 finally{input.value='';}
}
function save(blob,name,lifetime=60000){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),lifetime)}
let readyVideo=null;
function offerReadyVideo(blob,name,release){
 const previous=readyVideo;if(previous)setTimeout(()=>{URL.revokeObjectURL(previous.url);void previous.release();},60000);
 const url=URL.createObjectURL(blob);readyVideo={url,release};let box=$('#ready-video');if(!box){box=document.createElement('div');box.id='ready-video';box.className='export-note';$('#export-message').after(box);}
 const a=document.createElement('a');a.id='ready-video-download';a.className='primary';a.href=url;a.download=name;a.textContent=`Scarica MP4 pronto · ${(blob.size/1048576).toFixed(1)} MB`;
 const note=document.createElement('p');note.className='help';note.textContent='Ultimo video completato: '+name+'. Il pulsante resta disponibile finché questa pagina rimane aperta. Se il download automatico non parte, premi qui.';box.replaceChildren(a,note);a.click();
}
window.addEventListener('pagehide',e=>{if(!e.persisted&&readyVideo){URL.revokeObjectURL(readyVideo.url);void readyVideo.release();readyVideo=null;}});
function busyUI(value){busy=value;$('#download').disabled=value;$('#export-close').disabled=value;$('#export-cancel').hidden=!value;$('#export-progress').hidden=!value;$$('#export-options input,#export-options select,#export-options button,[data-export]').forEach(el=>el.disabled=value)}
let lastVideoProgress=-Infinity;
function progress(fraction,msg){if(fraction>0&&fraction<.99&&msg.startsWith('Creo il loop')){const t=performance.now();if(t-lastVideoProgress<90)return;lastVideoProgress=t;}$('#progress-fill').style.width=`${fraction*100}%`;$('#progress-text').textContent=msg}
const waitPaint=()=>globalThis.scheduler?.yield?globalThis.scheduler.yield():new Promise(resolve=>{
 const channel=new MessageChannel();channel.port1.onmessage=()=>{channel.port1.close();channel.port2.close();resolve();};channel.port2.postMessage(null);
});
async function prepareExportFeedback(snapshot,fps,total,phase=0){
 const warmup=Math.min(feedbackWarmupFrames(snapshot,fps,total),Math.max(1,Math.round(fps*3)));
 for(let remaining=warmup;remaining>0&&!cancelled;remaining--){
  const previousPhase=(phase+Math.PI*2*(1-(remaining%total)/total))%(Math.PI*2);
  progress(0,`Preparo la persistenza · ${warmup-remaining+1} / ${warmup}`);
  const complete=await exportRenderer.drawAccumulated(snapshot,previousPhase,exportWidth,exportHeight,{samples:snapshot.renderVersion>=2?2:1,cancelled:()=>cancelled,feedbackDeltaSeconds:1/fps});
  if(!complete&&!cancelled)throw Error('Preparazione delle impronte interrotta.');
 }
}
$('#export-options').addEventListener('click',e=>{if(e.target.closest('#proof-run')&&!busy)return download({proof:true,seconds:+$('#proof-span').value});if(e.target.closest('#export-finishing')&&!busy){$('#export-dialog').close();showTab('photo');}});
$('#export-cancel').onclick=()=>{cancelled=true;videoSession?.abort();$('#export-cancel').disabled=true;$('#progress-text').textContent='Interruzione in corso…'};
$('#export-dialog').addEventListener('cancel',e=>{if(busy){e.preventDefault();cancelled=true;videoSession?.abort()}});
async function download(job){if(busy)return;let rendererFailed=false,seam=null;const releaseScreen=keepScreenAwake();const snapshot=structuredClone(job?.scene||state),capturePhase=phase,capturePhysics=renderer?.dynamicsFrame,resumePlaying=playing;setPlaying(false);previewRevision++;cancelled=false;$('#export-cancel').disabled=false;$('#export-message').textContent='';
 try{if(exportType!=='wallpaper'){exportWidth=+$('#export-width').value;exportHeight=+$('#export-height').value;if(!Number.isInteger(exportWidth)||!Number.isInteger(exportHeight)||exportWidth<64||exportHeight<64||exportWidth>4096||exportHeight>4096)throw new Error('Scegli dimensioni intere tra 64 e 4096 pixel.');if(exportType==='video'){exportWidth+=exportWidth%2;exportHeight+=exportHeight%2;}updateExportSize(exportWidth,exportHeight)}
 busyUI(true);progress(0,'Preparo la tua creazione…');await awaitIdleStop();await primingExport;await thumbnailQueue;await waitPaint();if(exportType!=='wallpaper'&&renderer&&!renderer.gl.isContextLost())await renderer.waitForGpu({cancelled:()=>cancelled});if(cancelled)return;
 if(exportType==='wallpaper'){
  const {createWallpaper}=await import('./wallpaper-export.js?v=8ebd98b0900c');
  const file=await createWallpaper(snapshot);
  if(cancelled)return;
  save(file,uniqueDownloadName('prisma-wallpaper','html'));toast('Wallpaper HTML scaricato');return;
 }
 if(!exportRenderer||exportRenderer.gl.isContextLost()){exportRenderer?.dispose();exportRenderer=new Renderer(document.createElement('canvas'));}const output=exportRenderer.canvas;if(exportWidth>exportRenderer.maxSize||exportHeight>exportRenderer.maxSize)throw new Error(`Questo dispositivo supporta al massimo ${exportRenderer.maxSize} pixel per lato.`);
 if(exportType==='image'){
  const format=$('#file-format').value;
  if(format==='jpeg'&&snapshot.bgMode==='transparent')snapshot.bgMode='solid';
  if(luminousPrintEnabled(snapshot)&&hasMotion(snapshot))await prepareExportFeedback(snapshot,30,Math.max(1,Math.round(snapshot.duration/snapshot.speed*30)),capturePhase);
  if(cancelled)return;
  const complete=await exportRenderer.drawAccumulated(snapshot,capturePhase,exportWidth,exportHeight,{samples:16,dynamicsFrame:capturePhysics,feedbackDeltaSeconds:1/30,cancelled:()=>cancelled,onStage:stage=>{if(stage==='preparing')progress(0,'Preparo il rendering dell’immagine…');else if(stage==='preparing-slow')progress(0,'Preparazione ancora in corso · puoi annullare in qualsiasi momento');},progress:f=>progress(f*.8,`Rifinisco l’immagine · ${Math.round(f*100)}%`)});
  if(cancelled)return;
  if(!complete)throw Error('Rendering dell’immagine interrotto.');
  progress(.8,'Preparo il file alla risoluzione scelta…');await waitPaint();if(cancelled)return;const mime=`image/${format}`;const blob=await new Promise(r=>output.toBlob(r,mime,.95));if(cancelled)return;if(!blob)throw new Error('Memoria insufficiente: prova una risoluzione più piccola.');if(blob.type!==mime)throw new Error('Il browser non supporta questo formato. Scegli PNG.');save(blob,uniqueDownloadName(`prisma-${snapshot.seed}-${exportWidth}x${exportHeight}`,format==='jpeg'?'jpg':format));toast('Immagine scaricata');
 }
 else{
  if(!hasMotion(snapshot))throw new Error('Attiva un movimento oppure un’animazione nei Filtri.');
  if(snapshot.bgMode==='transparent')snapshot.bgMode='solid';
  const plan=videoLoop(snapshot);Object.assign(snapshot,plan.state);
  const duration=plan.seconds,total=Math.round(duration*exportFps);
  if(!Number.isFinite(duration)||duration<=0||!Number.isSafeInteger(total)||total<1)throw new Error('Durata o velocità del movimento non valida. Controlla i due valori nel pannello Moto.');
  if(duration>3600)throw new Error('Il video supera un’ora. Riduci la durata o aumenta la velocità nel pannello Moto.');
  const proof=job?.proof?{width:exportWidth,height:exportHeight,fps:exportFps,total,...proofSize(exportWidth,exportHeight,total,exportFps,job.seconds)}:null;
  const targetFrames=proof?.frames??total;
  if(proof)videoSession=await makeProof(proof);
  else{videoSession=new VideoExportSession();await videoSession.init({width:exportWidth,height:exportHeight,fps:exportFps,totalFrames:total})}
  await prepareExportFeedback(snapshot,exportFps,total);
  const start=performance.now();let recentStart=start,recentFrame=0,frameMs=0,lastProgress=-Infinity;
  const timeLabel=seconds=>seconds>=3600?`${Math.ceil(seconds/3600)} h`:seconds>=60?`${Math.ceil(seconds/60)} min`:`${Math.ceil(seconds)} s`;
  for(let n=0;n<targetFrames;n++){
   if(cancelled)break;
   const remaining=frameMs>0?` · circa ${timeLabel(frameMs*(targetFrames-n)/1000)} restanti`:'';
   const now=performance.now();
   if(now-lastProgress>=100){lastProgress=now;progress(n/targetFrames,`Creo il loop · ${(n+1).toLocaleString('it-IT')} / ${targetFrames.toLocaleString('it-IT')} fotogrammi · ${Math.round(n/targetFrames*100)}%${remaining}`);await waitPaint();}
   const complete=await exportRenderer.drawAccumulated(snapshot,n/total*Math.PI*2,exportWidth,exportHeight,{samples:snapshot.renderVersion>=2?2:1,feedbackDeltaSeconds:1/exportFps,frameInterval:1/exportFps,cancelled:()=>cancelled,onStage:stage=>{if(n===0&&stage==='preparing')progress(0,'Preparo il rendering del video…');else if(stage==='preparing-slow')progress(n/targetFrames,'Preparazione ancora in corso · puoi annullare in qualsiasi momento');},progress:f=>progress((n+f)/targetFrames,`Creo il loop · ${(n+1).toLocaleString('it-IT')} / ${targetFrames.toLocaleString('it-IT')} fotogrammi · ${Math.round((n+f)/targetFrames*100)}%${remaining}`)});
   if(cancelled)break;
   if(!complete)throw Error('Rendering del video interrotto.');
   if(plan.smooth){
    const join=seamFrame(n,total,exportFps,plan.status);
    if(n===0){
     seam=new VeilTransition(exportRenderer.gl);
     if(!join.moving)seam.capture(0,exportWidth,exportHeight);
    }
    if(join.amount>0&&join.moving){
     seam.capture(0,exportWidth,exportHeight);
     const ready=await exportRenderer.drawAccumulated(snapshot,join.phase,exportWidth,exportHeight,{
      samples:snapshot.renderVersion>=2?2:1,frameInterval:1/exportFps,cancelled:()=>cancelled
     });
     if(cancelled)break;
     if(!ready)throw Error('Raccordo del movimento interrotto.');
     seam.draw(exportWidth,exportHeight,join.amount);
    }else if(join.amount>0)seam.draw(exportWidth,exportHeight,1-join.amount);
   }
   await videoSession.frameFrom(output,n,()=>exportRenderer.pixels());
   if(n===0){recentStart=performance.now();recentFrame=1;}
   else if((n+1-recentFrame)>=8){const now=performance.now(),average=(now-recentStart)/(n+1-recentFrame);frameMs=frameMs?frameMs*.6+average*.4:average;recentStart=now;recentFrame=n+1;}
  }
  if(cancelled){toast('Esportazione interrotta');return;}
  if(proof){
   progress(1,'Carico l’anteprima…');
   if(cancelled)return;
   let saveProof=false;proofPlaying=true;
   try{saveProof=await viewProof(videoSession,proof,()=>cancelled)}finally{proofPlaying=false}
   if(!saveProof){$('#export-message').textContent='Anteprima chiusa.';return}
   // Reuse every original RGBA sample, including the end-of-loop transition.
   const prepared=videoSession;
   try{
    videoSession=new VideoExportSession();
    await videoSession.init({width:exportWidth,height:exportHeight,fps:exportFps,totalFrames:targetFrames});
    let last=-Infinity;
    for(let i=0;i<targetFrames;i++){
     if(cancelled)return;
     if(performance.now()-last>100){
      last=performance.now();progress(i/targetFrames,'Codifica MP4 · '+(i+1)+' / '+targetFrames);
     }
     const bytes=await prepared.read(i);
     if(cancelled)return;
     await videoSession.frame(bytes);
    }
   }finally{await prepared.dispose()}
   if(cancelled)return;

  }
  progress(.99,'Finalizzo il video MP4…');const result=await videoSession.finish();
  if(job?.scene){
   try{
    const file=await job.dir.getFileHandle(job.file,{create:true}),out=await file.createWritable();
    await result.blob.stream().pipeTo(out);job.done=true;
   }finally{await result.release()}
  }else offerReadyVideo(result.blob,uniqueDownloadName('prisma-'+(targetFrames<total?'estratto':'loop')+'-'+exportWidth+'x'+exportHeight,'mp4'),result.release);toast('Video MP4 pronto');
 }

 $('#export-message').textContent=exportType==='video'?'Video pronto. Se il browser non avvia il download, premi “Scarica MP4 pronto”.':'Il file è pronto. Lo trovi nei download del browser.';
 }catch(error){if(cancelled||error.name==='AbortError'){toast('Esportazione interrotta');$('#export-message').textContent='Esportazione interrotta. La creazione è conservata.';}else{rendererFailed=true;$('#export-message').textContent=error.message||'L’esportazione non è riuscita. Prova una risoluzione inferiore.';console.error(error)}}finally{releaseScreen();if(cancelled)$('#export-message').textContent='Esportazione interrotta. La creazione è conservata.';await videoSession?.dispose();videoSession=null;seam?.dispose();if(exportRenderer){try{if(!rendererFailed&&!exportRenderer.gl.isContextLost())await exportRenderer.waitForGpu();if(rendererFailed||!exportRenderer.releaseSurface()){exportRenderer.dispose();exportRenderer=null;}}catch{exportRenderer.dispose();exportRenderer=null;}}busyUI(false);if(resumePlaying)setPlaying(true);dirty=true}
}$('#download').onclick=()=>download();
{
 const list=[],panel=document.createElement('details'),summary=document.createElement('summary'),buttons=document.createElement('div'),load=document.createElement('input'),entries=document.createElement('ol');
 panel.id='mp4-batch';panel.hidden=true;load.type='file';load.accept='.json';load.hidden=true;buttons.className='ultra-queue';
 panel.append(summary,buttons,load,entries);$('#export-options').after(panel);
 function refresh(){
  summary.textContent='Coda MP4 · '+list.length;
  entries.replaceChildren(...list.map((scene,i)=>{
   const li=document.createElement('li'),remove=document.createElement('button');
   li.textContent=scene.ultra?.enabled?scene.ultra.name:(scene.materialName||'Scena');
   remove.textContent='Rimuovi';remove.className='quiet';remove.onclick=()=>{if(!busy){list.splice(i,1);refresh()}};
   li.append(remove);return li
  }));
 }
 function action(title,fn){const b=document.createElement('button');b.textContent=title;b.className='outline';b.onclick=async()=>{if(!busy)try{await fn()}catch(error){if(error.name!=='AbortError')$('#export-message').textContent=error.message}};buttons.append(b)}
 action('Accoda scena',()=>{if(list.length<32)list.push(structuredClone(state));refresh()});
 action('Salva coda',()=>save(new Blob([JSON.stringify({prismaBatch:1,scenes:list})],{type:'application/json'}),'prisma-coda.json'));
 action('Apri coda',()=>load.click());
 load.onchange=async()=>{try{const file=load.files[0];if(!file)return;
  if(file.size>50000000)throw Error();const v=JSON.parse(await file.text());
  if(v.prismaBatch!==1||!Array.isArray(v.scenes)||v.scenes.length>32)throw Error();
  const next=v.scenes.map(s=>normalizeCreation(s));list.splice(0,list.length,...next);refresh()
 }catch{$('#export-message').textContent='Coda non valida'}finally{load.value=''}};
 action('Esporta in cartella',async()=>{
  if(!list.length)throw Error('Accoda almeno una scena');
  if(!window.showDirectoryPicker)throw Error('Apri Prisma in Chrome per scegliere la cartella');
  const dir=await window.showDirectoryPicker({mode:'readwrite'}),prefix='prisma-'+crypto.randomUUID().slice(0,8);
  const items=list.slice();
  for(const [i,scene] of items.entries()){
   const job={scene,file:prefix+'-'+String(i+1).padStart(2,'0')+'.mp4',dir};
   summary.textContent='Video '+(i+1)+' / '+items.length;
   await download(job);if(!job.done){refresh();return}
  }
  refresh();$('#export-message').textContent=items.length+' MP4 salvati in '+dir.name
 });refresh()
}
// The current workspace is local. Saved presets can also sync with the private library.
let saveTimer,thumbnailRenderer,variants=[],variantGeneration=0,variantStrength=null,thumbnailQueue=Promise.resolve();
window.addEventListener('prisma-music-change',()=>{clearTimeout(persistCurrent.musicTimer);persistCurrent.musicTimer=setTimeout(persistCurrent,180);});
function persistCurrent(){try{localStorage.setItem('prisma-current-v2',JSON.stringify({...projectSnapshot(),assistantPrompt:$('#creation-description').value}));workflowTools?.saved();}catch{workflowTools?.saveFailed();}}
function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(persistCurrent,500);}
window.addEventListener('pagehide',()=>{clearTimeout(saveTimer);persistCurrent();});
function adopt(next,title='Creazione',snapshot={},poster){
 openedItem=snapshot.id&&snapshot.thumbnail?structuredClone(snapshot):null;
 openedPerformance=openedItem?.openIn==='playground'?openedItem:null;
 restoreMusic(snapshot.pcMusic);
 workflowTools?.closeEditor();
 switchAssistantHistory(readAssistantHistory(snapshot.assistantHistory),snapshot.assistantPrompt||'');
 integrateStructure(next);
 renderer?.resetLiveDynamics();state=next;activePreset=-1;phase=snapshot.phase??0;ratio=snapshot.ratio??ratio;setPlaying(false);mark(false);beginScenePreview(poster||(/^data:image\/(?:png|webp|jpeg);base64,/.test(snapshot.thumbnail)?snapshot.thumbnail:null),title);randomAnchor=structuredClone(state);$$('.preset').forEach(p=>p.classList.remove('active'));$('#seed').value=state.seed;$('#art-name').textContent=title;syncAspect();fitBoard();renderControls();syncMasterStates();syncTransport();
}
function applyTextPlan(plan){
 const result=applyDescriptionPlan(state,plan);
 if(result.changed){remember(undefined,'Assistente · '+(result.notes[0]||'Modifica'));state=result.state;syncMasterStates();mark();renderControls();$('#seed').value=state.seed;}
 if(plan.operations.some(o=>o.type==='motionPreset'||(o.type==='motionTrack'&&o.values?.enabled===true)||(o.type==='motionStyle'&&hasMotion(state))))setPlaying(true);
 if(plan.operations.some(o=>o.type==='stopMotion'))setPlaying(false);
 return result;
}
function applyTextDescription(text){
 const plan=interpretDescription(text,state),result=applyTextPlan(plan);const status=$('#description-status');
 status.textContent=result.changed?'Modificati: '+result.notes.join(' · '):plan.operations.length?'Questi valori sono già impostati.':'Non ho riconosciuto un comando. Prova gli esempi o scrivi un parametro, come “Trasparenza 80%”.';
 if(plan.unrecognized.length)status.textContent+=' Non riconosciuto: '+plan.unrecognized.join('; ')+'.';
 status.dataset.kind=plan.unrecognized.length?'partial':'success';return {changed:result.changed,updated:result.notes,unrecognized:plan.unrecognized};
}
function importProject(snapshot){
 remember();adopt(snapshot.state,snapshot.name,snapshot);
 if(Object.hasOwn(snapshot,'assistantPrompt')){
  $('#creation-description').value=snapshot.assistantPrompt;
  $('#assistant-section').open=true;
 }
 persistCurrent();
}
function recordAssistantTurn(entry,sceneChanged,previousPlayback){
 assistantHistory.push(entry);
 const playbackChanged=typeof previousPlayback==='boolean'&&playing!==previousPlayback;
 if(playbackChanged&&!sceneChanged)remember(undefined,'Assistente · Riproduzione');
 if(sceneChanged||playbackChanged){
  const step=history.at(-1);step.assistantEntry=entry;
  if(playbackChanged)step.playback=previousPlayback;
  historyButtons();
 }
 persistCurrent();
}
const assistantOptions={getState:()=>state,applyPlan:applyTextPlan,quickCommand:applyTextDescription,setPlaying,getPlaying:()=>playing,getSnapshot:projectSnapshot,getHistory:()=>assistantHistory,recordTurn:recordAssistantTurn};
let assistantModule;
function loadAssistant(){return assistantModule??=import('./assistant-client.js?v=8ebd98b0900c').then(m=>{refreshAssistant=m.mountCreativeAssistant(assistantOptions);}).catch(()=>{assistantModule=null;$('#description-status').textContent='Assistente non disponibile. Chiudi e riapri per riprovare.';});}
// Block normal form navigation even when Enter is pressed before the lazy
// assistant module finishes loading on the first opening of the panel.
async function submitWhenAssistantReady(event){
 event.preventDefault();
 const form=event.currentTarget;
 await loadAssistant();
 if(form.onsubmit!==submitWhenAssistantReady)form.requestSubmit();
}
$('#description-form').onsubmit=submitWhenAssistantReady;
$('#assistant-section').addEventListener('toggle',()=>{if($('#assistant-section').open)void loadAssistant();});
$('#creation-description').addEventListener('change',scheduleSave);
$('#creation-description').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('#description-form').requestSubmit();}};
$('#description-undo').onclick=()=>{undo();$('#description-status').textContent='Ultima modifica annullata.';};
$('.description-examples').onclick=e=>{const b=e.target.closest('[data-description]');if(!b)return;$('#creation-description').value=b.dataset.description;$('#creation-description').focus();};
function interiorPosition(){
 const center=[state.positionX,state.positionY,0];if(fieldAt(state,center)<0)return center;
 for(const radius of [.35,.65,.85])for(let j=0;j<24;j++){const a=j/24*Math.PI*2,p=[center[0]+Math.cos(a)*radius*state.stretchX*state.scale,center[1]+Math.sin(a)*radius*state.stretchY*state.scale,0];if(fieldAt(state,p)<0)return p;}
 return center;
}
function addInsideLight(){
 if(state.lights.length>=MAX_LIGHTS){toast('Puoi usare fino a otto luci.');return;}
 remember();upgrade(state);const id=nextSceneItemId(state,'lights'),[x,y,z]=interiorPosition(),l={...newLight(id),type:'orb',x,y,z,size:.12,length:.12,power:3,color:'#fff0de',visible:true};state.lights.push(l);selectedLightId=id;mark();renderControls();setMode('light');toast('Luce interna · trascina il punto, scorri per la profondità');
}
function doSurprise(){doRandom();}

let variantCover;
function coverPreview(){
 if(variantCover||!previewHasFrame||!renderer||renderer.gl.isContextLost())return;
 const src=idleCanvas.hidden?canvas:idleCanvas;
 const cover=document.createElement('canvas');cover.width=src.width;cover.height=src.height;
 cover.getContext('2d').drawImage(src,0,0);
 cover.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
 idleCanvas.after(cover);variantCover=cover;
}
function thumbnail(s,atPhase=0,atRatio=ratio,cancelled=()=>false,maxSize=160,variant=false){
 s={...s,finishCompare:false};
 const job=thumbnailQueue.then(async()=>{let restore;thumbnailWork++;previewRevision++;refined=false;
 try{await awaitIdleStop();if(cancelled()||busy)return null;if(renderer&&!renderer.gl.isContextLost()&&!await renderer.waitForGpu({cancelled}))return null;if(cancelled())return null;
  const reuse=variant&&variantCover&&!s.finishFeedback&&(!s.ultra?.enabled||s.ultra.mix>0&&renderer.ultra?.frame);
  if(!reuse&&(!thumbnailRenderer||thumbnailRenderer.gl.isContextLost())){thumbnailRenderer?.dispose({loseContext:false});thumbnailRenderer=new Renderer(document.createElement('canvas'));}
  const width=atRatio>=1?maxSize:Math.round(maxSize*atRatio),height=atRatio>=1?Math.round(maxSize/atRatio):maxSize;
  const target=reuse?renderer:thumbnailRenderer;
  // Evaluate the rule for a short window in the contact sheet only.
  const quick=variant&&s.ultra?.enabled;
  if(quick&&reuse)restore=target.borrowForGallery();
  if(quick)s={...s,pCount:Math.min(65536,s.pCount),ultra:{...s.ultra,res:128,rtx:false,freeze:12,warm:18,freezeReturn:0}};
  const options={preview:true,quality:'fast',cancelled,cooperative:!reuse,dynamicsFrame:variant?renderer?.dynamicsFrame:null,trackTiming:false};
  if(!await target.prepareAsync(s,atPhase,options)||cancelled())return null;
  if(s.ultra?.enabled){if(!await target.drawAccumulated(s,atPhase,width,height,{...options,samples:1}))return null;}
  else if(!target.draw(s,atPhase,width,height,options))return null;
  if(!await target.waitForGpu(options)||cancelled())return null;
  return target.canvas.toDataURL('image/webp',.88);
 }finally{restore?.();try{if(thumbnailRenderer&&!thumbnailRenderer.gl.isContextLost())await thumbnailRenderer.waitForGpu();}catch{}thumbnailWork--;}
 });thumbnailQueue=job.catch(()=>{});return job;
}
async function showVariants(){
 if(!$('#variants-dialog').open){playingBeforeVariants=playing;coverPreview();}
 const generation=++variantGeneration,captured=structuredClone(state),capturedPhase=phase,capturedRatio=ratio,capturedHistory=structuredClone(assistantHistory);variants=[];$('#variants-grid').replaceChildren();$('#variants-status').textContent=captured.ultra?.enabled?'Studio delle regole · anteprime a 30 passi…':'Creo le varianti…';$('#similar-again').disabled=true;if(!$('#variants-dialog').open)$('#variants-dialog').showModal();
 variantStrength=$('#similar-intensity').valueAsNumber;
 const seed=crypto.getRandomValues(new Uint32Array(1))[0],options=captured.ultra?.enabled?Array.from({length:9},()=>({...structuredClone(captured),ultra:mutate(captured.ultra,variantStrength/100)})):usesParticleSurface(captured)?Array.from({length:8},(_,i)=>varyParticles(captured,seed+i,variantStrength/100)):similar(captured,seed,8,variantStrength/100);
 if(['bioTree','bioSmoke','bioCoral','bioFan','bioWater','bioLenia','bioSwarm'].some(k=>captured[k])){
  // Hold topology constant so all cards reuse the same baked field and anchors.
  for(const [i,v] of options.entries()){
   v.seed=captured.seed;
   // Do not turn a closed shader branch on/off just to make a thumbnail.
   for(const k of ['deform','twist','asymmetry','coat','iridescence','transparency','metal']){
    if(!captured[k]||!v[k])v[k]=captured[k];
   }
   if(!captured.ultra?.enabled){
    if(!locks.shape&&variantStrength>0&&i%2===1){
     v.bioSites=clampValue('bioSites',Math.round(captured.bioSites+Math.ceil((i+1)*variantStrength/100)));
     v.bioAttach=1;
    }
    v.bioTurn=clampValue('bioTurn',captured.bioTurn+(i-3.5)*variantStrength*.39);
    v.bioScale=clampValue('bioScale',captured.bioScale*(1+(i%3-1)*variantStrength*.005));
   }
  }
 }
 $('#variants-grid').classList.toggle('ultra-nine',options.length===9);
 $('#similar-again').textContent='Altre varianti';
 try{for(let i=0;i<options.length;i++){
  if(generation!==variantGeneration||!$('#variants-dialog').open)break;const s=options[i];for(const [group,keys] of Object.entries(GROUPS))if(locks[group])for(const key of keys)s[key]=structuredClone(captured[key]);
  for(const key of captured.controlLocks||[])if(Object.hasOwn(captured,key))s[key]=structuredClone(captured[key]);if(locks.shape)s.seed=captured.seed;const url=await thumbnail(s,capturedPhase,capturedRatio,()=>generation!==variantGeneration||!$('#variants-dialog').open,s.ultra?.enabled?192:160,true);if(!url||generation!==variantGeneration||!$('#variants-dialog').open)break;const button=document.createElement('button');button.className='creation-card';button.dataset.variant=String(i);const img=document.createElement('img');img.src=url;img.alt=`Variante ${i+1}`;const label=document.createElement('span');label.textContent=`Variante ${i+1}`;button.append(img,label);$('#variants-grid').append(button);variants.push({state:s,phase:capturedPhase,ratio:capturedRatio,assistantHistory:capturedHistory});$('#variants-status').textContent=`${i+1} / ${options.length} · ${s.ultra?.enabled?'Anteprime a 30 passi':'Scegli una variante'}`;await waitPaint();
 }}catch(error){if(generation===variantGeneration)$('#variants-status').textContent=error.message;}finally{if(generation===variantGeneration)$('#similar-again').disabled=false;}
}
$('#similar').onclick=showVariants;$('#similar-again').onclick=showVariants;
bindPercentReadout('similar-intensity');
$('#similar-intensity').onchange=e=>{if(e.target.valueAsNumber!==variantStrength)showVariants();};
$('#variants-dialog').addEventListener('close',()=>{variantGeneration++;const current=renderer;void thumbnailQueue.then(()=>current?.closeGallery());if(variantCover){variantCover.remove();variantCover=null;reportResolution();refineAfter=performance.now()+2200;dirty=true;refined=false;lastEdit=performance.now();}if(playingBeforeVariants)setPlaying(true)});
$('#variants-grid').onclick=e=>{const b=e.target.closest('[data-variant]');if(!b)return;const v=variants[+b.dataset.variant];if(!v)return;remember();adopt(structuredClone(v.state),'Variante',v);$('#variants-dialog').close();};
function refreshOpenGallery(){
 const dialog=$('#gallery-dialog');
 if(!dialog.open)return;
 const focused=document.activeElement;
 if(focused?.matches('#gallery-grid .favorite-name, #project-name')){
  focused.addEventListener('blur',()=>{if(dialog.open)showGallery(false);},{once:true});
 }else showGallery(false);
}
const savedLibrary=mountPresetSync({panel:$('#preset-sync'),button:$('#preset-sync-connect'),status:$('#preset-sync-status'),onChange:refreshOpenGallery});
function favorites(){return savedLibrary.list();}
$('#preset-proof').onclick=async()=>{
 const items=favorites();if(!items.length)return;
 const button=$('#preset-proof');button.disabled=true;
 try{
  const {showMusicProof}=await import('./music-proof.js?v=8ebd98b0900c');
  if($('#gallery-dialog').open)await showMusicProof(items);
 }catch{toast('Prova del ritmo non disponibile. Riapri la galleria e riprova.');}
 finally{button.disabled=false;}
};
function currentPresetName(){return cleanPresetName($('#art-name').textContent,'Creazione');}
function exportCurrentPreset(name=currentPresetName()){exportPreset({...projectSnapshot(),name:cleanPresetName(name,currentPresetName())});}
async function copyCurrentPreset(where){
 const name=where==='project'?cleanPresetName($('#project-name').value,currentPresetName()):currentPresetName(),text=JSON.stringify(presetDocument({...projectSnapshot(),name}),null,2),panel=$('#'+where+'-copy-panel'),field=$('#'+where+'-copy-text');
 try{if(!navigator.clipboard?.writeText)throw Error('Clipboard non disponibile');await navigator.clipboard.writeText(text);panel.hidden=true;toast('Preset copiato · incollalo nella chat o conservalo in un file JSON');}
 catch{field.value=text;panel.hidden=false;field.focus();field.select();toast('Copia il testo selezionato con Ctrl+C o ⌘C, poi incollalo nella chat');}
}
function exportPreset(snapshot){const document=presetDocument(snapshot);save(new Blob([JSON.stringify(document,null,2)],{type:'application/json'}),uniqueDownloadName('prisma-preset-'+document.name,'json'));toast('Preset JSON esportato · importalo nell’altro browser');}
async function storeFavorite(captured,at,aspect,title,image,transcript,openIn){
 if(!image)throw Error('Anteprima non disponibile');
 const sourceScene=previewScene;
 const id=crypto.randomUUID(),name=cleanPresetName(title).slice(0,80);
 const item={id,name,pcMusic:musicSnapshot(),state:captured,phase:at,ratio:aspect,thumbnail:image,date:new Date().toISOString()};
 if(transcript.length)item.assistantHistory=transcript;
 if(openIn)item.openIn=openIn;
 await savedLibrary.put(item);
 if(sourceScene===previewScene){
  if(openIn)openedPerformance=structuredClone(item);
  else{
   openedItem=structuredClone(item);
   $('#art-name').textContent=name;
   scheduleSave();
  }
 }
 return name;
}
async function savePerformance(performance,output,replace=false){
 const poster=document.createElement('canvas'),factor=256/Math.max(1,output.width,output.height);
 poster.width=Math.max(1,Math.round(output.width*factor));
 poster.height=Math.max(1,Math.round(output.height*factor));
 poster.getContext('2d').drawImage(output,0,0,poster.width,poster.height);
 const captured=structuredClone({...state,playground:performance});
 if(replace&&openedPerformance){
  const original=openedPerformance;
  const item={...original,pcMusic:musicSnapshot(),state:captured,phase,ratio,assistantHistory:structuredClone(assistantHistory),
   date:new Date().toISOString(),thumbnail:poster.toDataURL('image/webp',.84)};
  const saved=await savedLibrary.replaceOpened(original,item);
  if(openedPerformance===original)openedPerformance=structuredClone(saved);
  if(openedItem===original)openedItem=openedPerformance;
  return favoriteName(saved);
 }
 const title=currentPresetName().replace(/^Live · /,'').replace(/ · [a-f0-9]{6}$/i,'');
 return storeFavorite(captured,phase,ratio,'Live · '+title,poster.toDataURL('image/webp',.84),structuredClone(assistantHistory),'playground');
}
function posterFromPreview(){
 if(!previewHasFrame||waitingForScene||gpuPaused){
  if(previewPoster?.image?.src?.startsWith('data:image/'))return previewPoster.image.src;
  if(openedItem?.thumbnail&&!waitingForScene)return openedItem.thumbnail;
  const swatch=document.createElement('canvas');swatch.width=224;swatch.height=126;
  const ctx=swatch.getContext('2d');ctx.fillStyle='#22262b';ctx.fillRect(0,0,224,126);
  const colors=state.palette||[];colors.forEach((v,i)=>{ctx.fillStyle=v;ctx.fillRect(i*224/colors.length,0,Math.ceil(224/colors.length),80);});
  ctx.fillStyle='#eee';ctx.font='13px sans-serif';ctx.fillText('Preset · anteprima in attesa',18,107);
  return swatch.toDataURL('image/webp');
 }
 const source=variantCover||(idleCanvas.hidden?canvas:idleCanvas);
 const preview=document.createElement('canvas'),factor=224/Math.max(1,source.width,source.height);
 preview.width=Math.max(1,Math.round(source.width*factor));
 preview.height=Math.max(1,Math.round(source.height*factor));
 const ctx=preview.getContext('2d');ctx.drawImage(source,0,0,preview.width,preview.height);
 return preview.toDataURL('image/webp',.86);
}
function nameFavorite(){
 const dialog=document.createElement('dialog');dialog.id='save-scene';dialog.setAttribute('aria-label','Salva preset');
 dialog.innerHTML='<form method="dialog"><label>Nome del preset<input required maxlength="80" autocomplete="off"></label><footer><button value="cancel" type="button">Annulla</button><button class="primary" value="save">Salva</button></footer></form>';
 const field=dialog.querySelector('input');
 field.value=currentPresetName().replace(/ · [a-f0-9]{6}$/i,'');
 dialog.querySelector('[value=cancel]').onclick=()=>dialog.close();
 dialog.onclose=()=>{dialog.remove();if(dialog.returnValue==='save')void favorite(field.value.trim()||currentPresetName());};
 document.body.append(dialog);dialog.showModal();field.select();
}
async function favorite(title){
 const captured=structuredClone(state),at=phase,aspect=ratio,transcript=structuredClone(assistantHistory);$('#favorite').disabled=true;
 try{const name=await storeFavorite(captured,at,aspect,title,posterFromPreview(),transcript);toast('Salvata: '+name);$('#favorite').innerHTML=icon('save')+'Salvato ✓';setTimeout(()=>$('#favorite').innerHTML=icon('save')+'Salva preset',1500);}catch{toast('Non posso salvare: libera spazio nel browser o esporta il preset.');}finally{$('#favorite').disabled=false;}
}
let resetReferenceFilters;
const galleryTabs=['reference','saved','palette'];
let lastGalleryView='reference';
try{const saved=localStorage.getItem('prisma-gallery-tab');if(galleryTabs.includes(saved))lastGalleryView=saved;}catch{}
function selectGalleryView(view,{reset=false}={}){
 lastGalleryView=view;try{localStorage.setItem('prisma-gallery-tab',view);}catch{}
 const reference=view==='reference',dialog=$('#gallery-dialog');
 if(reference){
  if(!resetReferenceFilters)resetReferenceFilters=mountGalleryReferences($('#gallery-reference'));
  else if(reset)resetReferenceFilters();
 }
 if(view==='palette'){
  const fromColors=$('#controls [data-palette-browse]')===document.activeElement;
  mountPaletteBrowser($('#gallery-palette'),state.palette,index=>{
   dialog.close();paletteTools.applyPreset(index);
   if(fromColors)$('#controls [data-palette-browse]')?.focus({preventScroll:true});
  });
 }
 for(const key of galleryTabs){
  const selected=key===view,tab=$('#gallery-tab-'+key);
  tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;
  $('#gallery-'+key).hidden=!selected;
 }
 dialog.querySelector('.dialog-body').scrollTop=0;
}
function showGallery(opened=true,view){
 if(opened) savedLibrary.opened();
 $('#project-update').hidden=!openedItem;
 $('#project-update').title=openedItem?'Aggiorna '+favoriteName(openedItem):'';
 const list=favorites();$('#gallery-grid').replaceChildren();$('#gallery-empty').hidden=!!list.length;if(opened)$('#project-name').value=openedItem?favoriteName(openedItem):currentPresetName();
 $('#gallery-tab-reference .catalog-total').textContent=String(REFERENCE_PRESETS.length);
 $('#gallery-tab-palette .catalog-total').textContent=String(paletteCount);
 $('#gallery-tab-saved .catalog-total').textContent=String(list.length);
 $('#preset-proof').hidden=!list.length;
 for(const q of list){
  const name=favoriteName(q),card=document.createElement('div');card.className='gallery-card';card.dataset.date=String(new Date(q.date).getTime()||0);card.dataset.family=presetFamily(q.state);const button=document.createElement('button');button.className='creation-card';button.dataset.favoriteId=q.id;button.setAttribute('aria-label','Apri '+name);button.title='Apri '+name;const img=document.createElement('img');img.src=q.thumbnail;img.alt=name;button.append(img);
  const label=document.createElement('label');label.className='favorite-label';const caption=document.createElement('span');caption.textContent='Nome';const input=document.createElement('input');input.className='favorite-name';input.type='text';input.maxLength=90;input.value=name;input.dataset.favoriteName=q.id;input.setAttribute('aria-label','Nome della creazione '+name);label.append(caption,input);
  const time=document.createElement('time');time.className='favorite-date';time.textContent=favoriteDate(q);if(Number.isFinite(new Date(q.date).getTime()))time.dateTime=q.date;
  const exportButton=document.createElement('button');exportButton.className='quiet favorite-export';exportButton.dataset.exportFavorite=q.id;exportButton.textContent='Esporta preset';exportButton.setAttribute('aria-label','Esporta preset '+name);
  const remove=document.createElement('button');remove.className='remove-favorite';remove.dataset.removeFavorite=q.id;remove.textContent='×';remove.setAttribute('aria-label','Rimuovi '+name);
  const engineLabel=document.createElement('span');engineLabel.className='preset-engine';
  engineLabel.textContent=q.openIn==='playground'?'Playground · '+(q.state.playground?.flow?.enabled?'Flow':'Manuale'):familyName(card.dataset.family);
  card.append(button,engineLabel,label,time,exportButton,remove);$('#gallery-grid').append(card);
 }
 mountSavedPresets($('#gallery-grid'));
 if(opened)selectGalleryView(view||lastGalleryView,{reset:true});
 if(!$('#gallery-dialog').open){
  $('#gallery-dialog').showModal();
  $('#gallery-dialog .dialog-body').scrollTop=0;
 }
}
async function renameFavorite(input){
 const list=favorites(),entry=list.find(q=>q.id===input.dataset.favoriteName);if(!entry)return;const previous=favoriteName(entry),name=cleanPresetName(input.value,previous);input.value=name;if(name===previous)return;
 try{
  await savedLibrary.rename(entry.id,name);
  // Keep the other fields of the opened snapshot intact. A concurrent edit
  // must still trigger the conflict copy in replaceOpened.
  if(openedItem?.id===entry.id){
   openedItem.name=name;
   if($('#project-name').value===previous)$('#project-name').value=name;
   $('#project-update').title='Aggiorna '+name;
   $('#art-name').textContent=name;scheduleSave();
  }
  if(openedPerformance?.id===entry.id)openedPerformance.name=name;
  const card=input.closest('.gallery-card'),open=card.querySelector('[data-favorite-id]');
  open.title='Apri '+name;open.setAttribute('aria-label','Apri '+name);
  card.querySelector('img').alt=name;
  card.querySelector('[data-export-favorite]').setAttribute('aria-label','Esporta preset '+name);
  card.querySelector('[data-remove-favorite]').setAttribute('aria-label','Rimuovi '+name);
  input.setAttribute('aria-label','Nome della creazione '+name);toast('Nome salvato');
 }catch{input.value=previous;toast('Non posso salvare il nome: libera spazio nel browser.');}
}
$('#favorite').onclick=nameFavorite;$('#gallery-open').onclick=()=>showGallery(true,lastGalleryView==='palette'?'reference':lastGalleryView);
$('#gallery-reference-grid').addEventListener('click',openReference);
for(const view of galleryTabs){
 const tab=$('#gallery-tab-'+view);tab.onclick=()=>{cancelPendingRecipe();selectGalleryView(view);};
 tab.onkeydown=event=>{
  if(!['ArrowLeft','ArrowRight','End','Home'].includes(event.key))return;
  event.preventDefault();
  const next=event.key==='Home'?galleryTabs[0]:event.key==='End'?galleryTabs.at(-1):galleryTabs[(galleryTabs.indexOf(view)+(event.key==='ArrowRight'?1:-1)+galleryTabs.length)%galleryTabs.length];
  $('#gallery-tab-'+next).click();$('#gallery-tab-'+next).focus();
 };
}
$('#gallery-dialog').addEventListener('close',cancelPendingRecipe);
$('#gallery-grid').onchange=e=>{if(e.target.matches('[data-favorite-name]'))renameFavorite(e.target);};
function savedPresetMenu(event){
 const button=event.target.closest('[data-favorite-id]');if(!button)return;
 const card=button.closest('.gallery-card'),input=card.querySelector('[data-favorite-name]');
 showDesktopMenu({event,anchor:button,label:input.value,items:[
  {label:'Apri il preset',action:()=>button.click()},
  {label:'Evolvi verso il preset · aggiungi curve',action:()=>{
   const q=favorites().find(q=>q.id===button.dataset.favoriteId);
   if(q)growToward({...q,name:favoriteName(q)});
  }},
  {label:'Rinomina',action:()=>{input.focus();input.select();}},
  {label:'Esporta progetto JSON',action:()=>card.querySelector('[data-export-favorite]').click()}
 ]});
}
$('#gallery-grid').addEventListener('contextmenu',savedPresetMenu);
$('#gallery-grid').addEventListener('keydown',e=>{if(e.shiftKey&&e.key==='F10')savedPresetMenu(e);});
$('#gallery-grid').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.matches('[data-favorite-name]')){e.preventDefault();e.target.blur();}};
$('#gallery-grid').onclick=async e=>{
 const remove=e.target.closest('[data-remove-favorite]');if(remove){
  const id=remove.dataset.removeFavorite;
  try{
   await savedLibrary.remove(id);
   if(openedItem?.id===id)openedItem=null;
   if(openedPerformance?.id===id)openedPerformance=null;
   showGallery(false);
  }catch{toast('Non posso aggiornare la galleria.');}
  return;
 }
 const exportButton=e.target.closest('[data-export-favorite]');if(exportButton){const q=favorites().find(q=>q.id===exportButton.dataset.exportFavorite);if(q)exportPreset({...q,name:favoriteName(q)});return;}
 const b=e.target.closest('[data-favorite-id]');if(!b)return;const q=favorites().find(q=>q.id===b.dataset.favoriteId);if(!q)return;try{remember();adopt(normalizeCreation(q.state),favoriteName(q),q,q.thumbnail);$('#gallery-dialog').close();if(q.openIn==='playground'&&state.playground)void openPlayground();}catch{toast('Non posso aprire questa creazione.');}
};
$('#project-update').onclick=async e=>{
 const original=openedItem;if(!original)return;
 const button=e.currentTarget;button.disabled=true;
 try{
  const snapshot=structuredClone(projectSnapshot());
  const item={...original,...snapshot,name:cleanPresetName($('#project-name').value,favoriteName(original)),date:new Date().toISOString()};
  if(!item.state.playground)delete item.openIn;
  item.thumbnail=posterFromPreview();
  if(!item.thumbnail)throw Error('Anteprima non disponibile');
  const saved=await savedLibrary.replaceOpened(original,item);
  if(openedItem===original){
   openedItem=structuredClone(saved);
   if(openedPerformance===original)openedPerformance=saved.openIn==='playground'?openedItem:null;
   $('#art-name').textContent=favoriteName(saved);persistCurrent();
   showGallery(true,'saved');
  }
  toast(saved.id===original.id?'Progetto aggiornato':'Il progetto era cambiato. Ho salvato una copia separata.');
 }catch{toast('Aggiornamento non riuscito. Esporta il progetto per conservarne una copia.');}
 finally{button.disabled=false;}
};
$('#project-download').onclick=()=>exportCurrentPreset($('#project-name').value);
$('#export-preset').onclick=()=>exportCurrentPreset();
$('#project-copy').onclick=()=>copyCurrentPreset('project');
$('#export-copy-preset').onclick=()=>copyCurrentPreset('export');
$('#project-import').onclick=()=>$('#project-file').click();
$('#project-file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>MAX_PRESET_BYTES)throw Error('Scegli un preset JSON di meno di 16 MB.');
  const project=readPreset(await file.text(),cleanPresetName(file.name.replace(/\.json$/i,''),'Preset importato'));
  importProject(project);$('#gallery-dialog').close();
  if(project.openIn==='playground'&&state.playground)void openPlayground();
  toast('Preset importato · usa Salva preset per aggiungerlo alla libreria');
 }catch(error){toast(error.message||'Il file non è un preset Prisma valido.');}
 finally{e.target.value='';}
};
const guide=document.createElement('div');guide.id='wallpaper-overlay';guide.className='wallpaper-overlay';guide.hidden=true;guide.setAttribute('aria-hidden','true');guide.innerHTML='<div class="guide-notch"></div><div class="guide-clock"><span>Domenica 4 ottobre</span><strong>09:41</strong></div><div class="guide-icons">'+Array.from({length:20},()=>'<i></i>').join('')+'</div><div class="guide-dock"><i></i><i></i><i></i><i></i></div>';board.append(guide);
$('#wallpaper-guide').onchange=e=>{const mode=e.target.value;guide.hidden=mode==='none';guide.classList.toggle('home-guide',mode==='home');if(mode!=='none'){ratio=9/16;$('#aspect').value='0.5625';fitBoard();}toast(mode==='none'?'Ingombri nascosti':'Ingombri di riferimento · esclusi dai download');};

finishOrderEditor=mountFinishingOrder({getState:()=>state,remember,mark,renderControls});
finishAreas=mountFinishingAreas({board,getState:()=>state,getTab:()=>tab,remember,mark,renderControls,toast});
guideEditor=mountParticlePaths({canvas,board,getState:()=>state,getMode:()=>mode,setMode,remember,mark,renderControls,showTab,toast,undo,canUndo:()=>history.length>0});
for(const kind of ['guide','avoid'])$('#'+kind+'-tool').onclick=()=>guideEditor.activate(kind);
dynamicsOverlay=mountDynamicsOverlay({board,getState:()=>state,getTab:()=>tab});
forceEditor=mountParticleForces({canvas,board,getState:()=>state,getMode:()=>mode,setMode,remember,mark,renderControls,showTab,toast,undo,canUndo:()=>history.length>0});
for(const kind of ['attract','repel'])$('#'+kind+'-tool').onclick=()=>forceEditor.activate(kind);
const interactionModules={};
function loadInteractionPanel(id){
 if(id!=='audio'&&id!=='body')return;
 const invalidate=()=>{cancelIdlePreview();dirty=true;refined=false;};
 return interactionModules[id]??=(id==='audio'
  ?import('./audio-reactive.js?v=8ebd98b0900c').then(m=>{audioReactive=m.mountAudioReactive({getState:()=>state,remember,mark,renderControls,showTab,toast,setPlaying,invalidate});})
  :import('./body-tracking.js?v=8ebd98b0900c').then(m=>{bodyTracking=m.mountBodyTracking({board,getState:()=>state,remember,mark,renderControls,showTab,toast,invalidate});})
 ).then(()=>{if(tab===id)renderControls();}).catch(()=>{delete interactionModules[id];if(tab===id)$('#controls').textContent='Controlli non disponibili. Riapri la scheda per riprovare.';});
}
try{tab=localStorage.getItem('prisma-last-tab')||'shape';}catch{}
function searchAssets(){
 return [
  ...SIM_SECTIONS.map(s=>({label:s.title,path:s.category,keywords:'simulazione organica '+s.keywords+' '+ULTRA_PARAMS.filter(e=>e.section===s.id).map(e=>e.label).join(' '),run:()=>revealSimulation(s)})),
  ...favorites().map(q=>({group:'saved',label:favoriteName(q),path:'I miei preset',image:q.thumbnail,run:()=>{
   showGallery(true,'saved');
   $('#gallery-grid').querySelector('[data-favorite-id="'+CSS.escape(q.id)+'"]')?.click();
  }})),
  ...REFERENCE_PRESETS.map(q=>({group:'reference',label:q.name,path:'Moodboard · '+q.description,image:q.image,keywords:[q.family,...q.aliases,q.slug].join(' '),run:()=>{
   const card=document.createElement('button');card.dataset.recipeFile=q.file;
   void openReference({target:card});
  }})),
  ...searchPalettes.map((q,i)=>({group:'palette',label:q.name,path:'Palette · '+(q.referenceFamily||'Studio'),colors:q.colors,keywords:'palette colori '+q.colors.join(' '),run:()=>paletteTools.applyPreset(i)}))
 ];
}
makePresets();mountStudioLayout();mountControlSearch({assets:searchAssets,getState:()=>state,getEngine:inspectorEngine,getMarkup:panelMarkup,showTab,revealControl:entry=>workflowTools?.revealControl(entry),prepare:()=>Promise.all([loadInteractionPanel('audio'),loadInteractionPanel('body')])});renderTabs();renderControls();renderLocks();syncHandles();syncTransport();syncAspect();
$('#seed').value=state.seed;
workflowTools=mountWorkflowTools({setValue,setNested,controlMeta,mountAutomation:(el,request)=>studioDesk.mountEditor(el,request),getState:()=>state,getSpatialPose:()=>sampleFrame(routedScene(state,phase),animationPhase(state,phase)),getTab:()=>tab,getLoopPosition:loopPosition,getTimelineTurns:()=>phase/(2*Math.PI),seekLoop,syncMasterStates,showTab,renderControls,rawPanelMarkup,remember,mark,toast,history,future,undo,redo,getSnapshot:()=>structuredClone(projectSnapshot()),adopt,thumbnail,showGallery,showVariants,setPlaying,exportPreset});
studioDesk=mountDesk({getState:()=>state,showTab,motionPanel:()=>panelMarkup('motion'),createTrack:workflowTools.createTrack,openTrack:(path,label,pointAt)=>workflowTools.openTrack(path,label,pointAt),removeTrack:workflowTools.removeTrack,
 seek:seekLoop,getPosition:loopPosition,icon,remember,mark,setPlaying,
 onTrackChange:()=>{syncMasterStates();renderControls();}});
const playgroundOptions={getSnapshot:()=>structuredClone(projectSnapshot()),previewSource:()=>previewHasFrame&&!gpuPaused?(idleCanvas.hidden?canvas:idleCanvas):null,suspend:async()=>{playgroundSuspended=true;await awaitIdleStop();await renderer?.waitForGpu();},resume:()=>{playgroundSuspended=false;lastTick=0;dirty=true;lastEdit=performance.now();},save:config=>{state.playground=config;persistCurrent();},savePerformance,liveProject:()=>openedPerformance?favoriteName(openedPerformance):null,exportProject:()=>exportPreset({...projectSnapshot(),openIn:'playground'}),favorites,adopt:q=>{remember();adopt(q.state,q.name,q);},toast};
const desktopButton=document.createElement('button');
desktopButton.type='button';desktopButton.id='td-open';desktopButton.className='quiet';desktopButton.textContent='TouchDesigner';
$('#performance-open').before(desktopButton);
import {mountStudio220} from './studio220.js?v=8ebd98b0900c';
queueMicrotask(mountStudio220);
import {mountExportDesk} from './export-desk221.js?v=8ebd98b0900c';
queueMicrotask(mountExportDesk);
let lastDesktopEdit=-Infinity,desktopEditedState;
const desktopLink=mountTouchDesigner({
 performing:()=>!!playground?.active,
 picture:()=>playground?.active?document.getElementById('playground-output'):(!idleCanvas.hidden?idleCanvas:canvas),
 view(id){
  if(!playground?.active)return {state,revision:projectRevision,phase:loopPosition(),playing};
  const deck=playground.engine?.decks[id];
  return deck&&{state:deck.state,revision:deck.revision,phase:((deck.phase/(2*Math.PI))%1+1)%1,playing:deck.playing};
 },
 edit(id,changes){
  const pg=playground?.active,scene=pg?playground.engine?.decks[id]?.state:state;
  if(!scene)return;
  const edits=[...changes].filter(([channel,value])=>channelValue(scene,channel)!==value);
  if(!edits.length)return;
  const now=performance.now();
  if(!pg&&(scene!==desktopEditedState||now-lastDesktopEdit>650))remember(undefined,'TouchDesigner · modifica parametri');
  desktopEditedState=scene;lastDesktopEdit=now;
  const paths=new Set();
  for(const [channel,value] of edits)if(editChannel(scene,channel,value))paths.add(channel.entry.path);
  if(!paths.size)return;
  if(pg){playground.externalEdit(id);return;}
  syncMasterStates();mark();
  for(const path of paths){
   if(path.includes('.'))syncNested(path);else if(META[path])syncValue(path);
  }
  // Checkboxes, colour wells and conditional controls are rebuilt after a complete gesture.
  clearTimeout(desktopButton.refresh);desktopButton.refresh=setTimeout(()=>{if(scene===state)renderControls();},180);
 },
 transport(id,position,run){
  if(playground?.active){playground.externalTransport(id,position,run);return;}
  if(Math.abs(loopPosition()-position)>.00001)seekLoop(position);
  if(playing!==run)setPlaying(run);
 }
});
playgroundOptions.openTouchDesigner=desktopLink.open;
let guideModule,workspaceGuide;
async function openGuide(mode){
 try{
  guideModule??=import('./guided-workspace.js?v=8ebd98b0900c');
  const {mountGuidedWorkspace}=await guideModule;
  workspaceGuide??=mountGuidedWorkspace({
   state:()=>state,snapshot:()=>structuredClone({...projectSnapshot(),playing,assistantPrompt:$('#creation-description').value}),
   adopt:q=>{remember(undefined,'Guida · scena iniziale');adopt(q.state,q.name,q);},
   remember:label=>remember(undefined,'Guida · '+label),update:()=>mark(),
   sync:()=>{syncMasterStates();renderControls();},panel:showTab,play:setPlaying,playing:()=>playing,
   live:()=>playground?.active?playground:null,exitLive:()=>{if(playground?.active)playground.close();},
   enterLive:async()=>{if(!playground?.active)await openPlayground();return playground?.active?playground:null;},desktop:desktopLink,
   exportProject:()=>{if(playground?.active)playgroundOptions.save(playground.getSnapshot());exportCurrentPreset();}
  });
  workspaceGuide.open(mode);
 }catch(err){guideModule=null;toast('Guida non disponibile. Riprova.');console.error(err);}
}
const guideButton=document.createElement('button');
guideButton.type='button';guideButton.id='guide-open';guideButton.className='quiet';guideButton.textContent='Guida pratica';
guideButton.onclick=()=>void openGuide();desktopButton.before(guideButton);
window.addEventListener('prisma-guide-open',e=>void openGuide(e.detail?.mode));
// Fetch the desk only when the editor has a first frame or a performer
// heads for Flow. The import is shared, but allocates no mixer or GPU context.
const flowEntry=$('#single-flow-open');
function loadFlowDesk(){
 if(!playgroundModule)playgroundModule=import('./playground.js?v=8ebd98b0900c').catch(error=>{
  playgroundModule=null;throw error;
 });
 return playgroundModule;
}
function anticipateFlow(){
 if(!document.hidden&&!playgroundModule&&!navigator.connection?.saveData)void loadFlowDesk().catch(()=>{});
}
for(const event of ['pointerenter','focus'])flowEntry.addEventListener(event,anticipateFlow);
let openingFlow;
function openPlayground(source){
 if(openingFlow)return openingFlow;
 const label=flowEntry.textContent;
 flowEntry.setAttribute('aria-busy','true');flowEntry.disabled=true;
 flowEntry.textContent='Apro…';
 const delay=setTimeout(()=>{if(!playground?.active)toast('Apro Flow. Puoi continuare a modificare la scena.');},2200);
 openingFlow=(async()=>{
  try{
   const {mountPlayground}=await loadFlowDesk();
   playground??=mountPlayground(playgroundOptions);
   window.prismaPlayground=playground;
   await playground.open(source==='single'?'single':undefined);
  }catch(error){
   console.error('Flow',error);
   toast(navigator.onLine?'Flow non è disponibile. Ricarica la pagina e riprova.':'Connessione assente. Riprova quando torni online.');
  }finally{
   clearTimeout(delay);openingFlow=null;
   flowEntry.textContent=label;flowEntry.disabled=false;flowEntry.removeAttribute('aria-busy');
  }
 })();
 return openingFlow;
}
$('#playground-open').onclick=openPlayground;
window.addEventListener('prisma-ultra-frame',e=>{if(e.detail.pass===renderer?.ultra&&state.ultra?.enabled&&(renderer.ultra.pending||renderer.ultra.picker||renderer.ultra.light.revision!==renderer.ultra.lastRevision)){renderer.ultra.lastRevision=renderer.ultra.light.revision;
  if(e.detail.msg)document.querySelectorAll('#controls .simulation-section[open]').forEach(t=>t.notify?.(e.detail.msg));dirty=true;refined=false;}});
$('#single-flow-open').onclick=()=>openPlayground('stage');
window.prismaPlayground={open:openPlayground,get active(){return false;},getStatus:()=>null};
renderControls();fitBoard();
const resolution=document.createElement('output');
resolution.id='actual-resolution';resolution.setAttribute('aria-live','off');resolution.title='Risoluzione reale dell’anteprima in pixel';
$('#gesture-hint').after(resolution);
function reportResolution(){
 const src=variantCover||(idleCanvas.hidden?canvas:idleCanvas);
 resolution.textContent=src.width===300&&src.height===150&&!previewHasFrame?'Preparo l’anteprima…':src.width+' × '+src.height+' px';
}
for(const src of [canvas,idleCanvas])new MutationObserver(reportResolution).observe(src,{attributes:true,attributeFilter:['width','height','hidden']});
reportResolution();
window.prismaReady=true;void loadInteractionPanel(tab);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();suspendPreview(new Error('La grafica è stata sospesa. La creazione è conservata; puoi modificarla o scaricarla.'));});
canvas.addEventListener('webglcontextrestored',()=>{if(manualRecoveryRequested||automaticRecoveries<1){if(!manualRecoveryRequested)automaticRecoveries++;manualRecoveryRequested=false;rebuildPreview();}else renderMessage('La grafica è tornata disponibile. Riprova l’anteprima quando vuoi.',true);});
try{renderer=new Renderer(canvas);if(gpuPaused)renderMessage('La precedente anteprima si è interrotta. La creazione e i preferiti sono conservati. Riparto solo quando scegli “Riprova anteprima”.',true);else{renderSession.begin();persistCurrent();renderMessage('Preparo l’anteprima…');}}catch(error){suspendPreview(error);}
requestAnimationFrame(frame);
async function loadRecipe(file,stillCurrent=()=>true,evolve=false){
   const revision=projectRevision;
   if(!/^previews\/[a-z0-9][a-z0-9-]*\.prisma\.json$/.test(file))throw Error('Il collegamento al preset non è valido.');
   const card=REFERENCE_PRESETS.find(entry=>entry.file===file);
   const token=beginScenePreview(card?.image,card?.name);loadingRecipe=token;
   try{
   const asset=new URL(file,location.href),response=await fetch(asset,{redirect:'error',cache:'no-cache'});
   if(!response.ok)throw Error('Il preset collegato non è disponibile.');
   const q=readPreset(await response.text());
   if(revision!==projectRevision||!stillCurrent())return false;
   if(loadingRecipe!==token)return false;
   if(evolve){growToward(q);return true;}
   remember(undefined,'Apri '+q.name);adopt(q.state,q.name,q,card?.image);persistCurrent();
   return true;
   }finally{if(loadingRecipe===token){beginScenePreview();dirty=true;}}
}
async function openLinkedScene(){
 const url=new URL(location.href),file=url.searchParams.get('preset');
 const transfer=url.hash.startsWith('#prisma-assistant=');
 if(transfer){
  const receivesTransfer=['127.0.0.1','localhost','[::1]'].includes(url.hostname)
   ||document.querySelector('meta[name="prisma-director-provider"]')?.content==='online';
  if(receivesTransfer){
   try{
    const {readAssistantTransfer}=await import('./assistant-handoff.js?v=8ebd98b0900c');
    const project=await readAssistantTransfer(url.hash);
    importProject(project);
    toast('Creazione trasferita');
   }catch{toast('Trasferimento non valido. La creazione attuale è conservata.');}
   url.hash='';window.history.replaceState(null,'',url);
  }
 }
 if(file){
  try{
   await loadRecipe(file);url.searchParams.delete('preset');window.history.replaceState(null,'',url);
  }catch(error){toast(error.message);}
 }
 const performanceMode=url.searchParams.get('playground');
 if(performanceMode==='single')await openPlayground('single');
 else if(['1','flow','forward'].includes(performanceMode)){
  await openPlayground();
  if(playground?.active&&performanceMode!=='1'){
   if(url.searchParams.get('mood')==='atmosphere'){
    const {FLOW_MOODS}=await import('./flow-model.js?v=8ebd98b0900c');
    playground.setControl('flow.mood',FLOW_MOODS.findIndex(([id])=>id==='atmosphere')/(FLOW_MOODS.length-1));
   }
   if(performanceMode==='forward'){
    playground.setControl('flow.cameraMode',1);
    playground.setControl('flow.paused',0);
   }
   if(!playground.getStatus()?.flowSettings.enabled)playground.setControl('flow.enabled',1);
  }
 }else if(!file&&!transfer&&url.searchParams.get('library')==='reference'){
  showGallery(true,'reference');
  url.searchParams.delete('library');window.history.replaceState(null,'',url);
 }
}
void openLinkedScene().then(()=>{const mode=new URL(location.href).searchParams.get('guida');if(mode)void openGuide(mode);});
// Browser agents use exactly the same validated state and actions as the controls.
const modelContext=document.modelContext;if(modelContext?.registerTool){const controller=new AbortController();const tools=[{name:'read_creation',title:'Leggi la creazione',description:'Read the current shape, material, colors, lights and motion parameters.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute:()=>structuredClone(state)},{name:'configure_creation',title:'Modifica la creazione',description:'Set numeric parameters in the same editor. Applies only valid known parameters.',inputSchema:{type:'object',properties:{parameters:{type:'object',additionalProperties:{type:'number'}}},required:['parameters'],additionalProperties:false},annotations:{readOnlyHint:false},execute:input=>{if(!input||!input.parameters||Array.isArray(input.parameters)||typeof input.parameters!=='object')throw new Error('parameters must be an object');const entries=Object.entries(input.parameters);for(const [k,v] of entries)if(!META[k]||typeof v!=='number'||!Number.isFinite(v)||v<META[k][1]||v>META[k][2])throw new Error(`Invalid parameter: ${k}`);remember();if(entries.some(([k])=>GROUPS.material.includes(k)||/^(environment|film|petal|stem|colorWave|ground)/.test(k)))upgrade(state);for(const [k,v] of entries){state[k]=clampValue(k,v);syncMaterialControl(state,k);}mark();renderControls();return {updated:entries.map(([k])=>k)}}},{name:'load_creation_preset',title:'Carica un esempio',description:'Load a starting configuration for the current engine.',inputSchema:{type:'object',properties:{index:{type:'integer',minimum:0,maximum:Math.max(PRESETS.length,PARTICLE_STUDIES.length)-1}},required:['index'],additionalProperties:false},annotations:{readOnlyHint:false},execute:input=>{if(!Number.isInteger(input?.index)||input.index<0||input.index>=(state.engine==='particles'?PARTICLE_STUDIES:PRESETS).length)throw new Error('Invalid preset index');applyPreset(input.index);return{name:(state.engine==='particles'?PARTICLE_STUDIES:PRESETS)[input.index].name}}}];tools.push({name:'read_description_controls',title:'Leggi i controlli disponibili',description:'Read the actual editor parameter ranges, material presets, shapes and light types for planning a requested change.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute:()=>assistantCatalog(state)},{name:'apply_description_plan',title:'Applica una modifica alla creazione',description:'Apply an atomic validated plan using the existing shape, material, palette, light and motion controls. Unknown operations fail without changing the creation.',inputSchema:{type:'object',properties:{operations:{type:'array',maxItems:100,items:{type:'object'}}},required:['operations'],additionalProperties:false},annotations:{readOnlyHint:false},execute:input=>{const r=applyTextPlan(input);$('#description-status').textContent=r.changed?'Modificati: '+r.notes.join(' · '):'Questi valori sono già impostati.';return{changed:r.changed,updated:r.notes}}});for(const tool of tools){try{Promise.resolve(modelContext.registerTool(tool,{signal:controller.signal})).catch(()=>{})}catch{}}window.addEventListener('pagehide',()=>controller.abort(),{once:true})}
