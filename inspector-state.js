import {controlLocation} from './parameter-directory.js?v=6b251bbf4cf8';
import {attachReadout,refreshReadouts,wallKeys} from './parameter-browser.js?v=6b251bbf4cf8';
import {mountBaseSelector} from './base-form-selector.js?v=6b251bbf4cf8';
import {schemaFor,syncField} from './parameter-fields.js?v=6b251bbf4cf8';
import {sceneEffects,formatControl} from './inspector-shelf.js?v=6b251bbf4cf8';
import {applyConditionPatch,conditionChangeTitle,conditionPlan} from './control-help.js?v=6b251bbf4cf8';
import {cloudBody,grainMix} from './body-layers.js?v=6b251bbf4cf8';
import {syncMaterialControl} from './studio-model.js?v=6b251bbf4cf8';
import {hasMotionPoints} from './motion-keyframes.js?v=6b251bbf4cf8';
import {BOTANICAL_GROWTH_KEYS,BOTANICAL_META,botanicalSupportCount} from './botanical-model.js?v=6b251bbf4cf8';
// Inspector actions are explicit state edits, recorded by the app's undo history.
import {sources} from './growth-model.js?v=6b251bbf4cf8';
export const SHAPE_ZERO=[...sources,'flowWarpAmount',...BOTANICAL_GROWTH_KEYS,'deform','asymmetry','twist','waves','hole','cut','roundness','taper','bendX','bendY','lobeAmount','pinch','rimRound','petalAmount','stemAmount','loopAmount','veilAmount','structWeaveCradle','structWeaveNodes','structWeaveMembrane','structShell','structFibres','structWeft','structSlices','structRadial','structLayers','structGrowth','structCurl','structFold','structBreath','structFlap','structScallop','structSpiral','structStagger','structRuffle','structTaper','filLength'];
const PARTICLE_ZERO=['pOpening','pCloudCore','pCloudHalo','pCellAmount','pClumps','pLobeDepth','pOrganic','pWarp','pNeural','pTentacle','pOuter','pBundleAmount','pFoldDepth','pInflate','pContract','pPores','pSkinOpening'];
export const MOTION_ZERO=['bioFlow','filWind','structWeaveFlex','pVeilFlow','pVeilBreath','dynAmount','growthFlow','filmFlow','filmSwirl','pTravel','pVortex','pReentry','pLife','pSignal','pBreath','pRandom','pJitter','pWander','pSpaceWarp','pOrbitPrecession','pOrbitDrift','pTentacleWave','pInflate','pContract','finishWarpMotion','finishGlassMotion','finishGlyphVariation'];
export function simplifyShape(state,amount=0){
 const stages=[1,2,3].filter(slot=>state['deform'+slot+'Kind']>.5).map(slot=>'deform'+slot+'Gain');
 const keys=[...SHAPE_ZERO,'cellMorph','fractalAmount',...PARTICLE_ZERO,...stages];
 for(const k of keys)if(Number.isFinite(state[k]))state[k]*=amount;
 for(const k of ['volume','stretchX','stretchY','stretchZ','pGrainSpacing','pGroupSpacing'])if(Number.isFinite(state[k]))state[k]=1+(state[k]-1)*amount;
 if(amount===0){state.pLiving=0;state.pLivingBlend=0;state.pSurfaceBind=0;}
 if(amount===0){state.pTrailCount=0;state.pLinks=0;state.pFill=1;state.pSymmetry=1;}
 for(const [k,t] of Object.entries(state.motions||{}))if(keys.includes(k)||['volume','stretchX','stretchY','stretchZ'].includes(k)){if(amount===0)t.enabled=false;else if(hasMotionPoints(t))t.points=t.points.map(point=>({...point,offset:point.offset*amount}));else if(Number.isFinite(t.amplitude))t.amplitude*=amount;}
 if(amount===0)for(const p of [...state.forcePoints||[],...state.forcePaths||[]])p.enabled=false;
 return state;
}
export function simplifyMotion(state,amount=0){
 for(const t of [...Object.values(state.motions||{}),...(state.lights||[]).flatMap(l=>[l.orbit,l.pulse]).filter(Boolean)]){
  if(amount===0)t.enabled=false;
  else if(hasMotionPoints(t))t.points=t.points.map(point=>({...point,offset:point.offset*amount}));
  else if(t.enabled&&Number.isFinite(t.amplitude)&&t.mode!=='cycle')t.amplitude*=amount;
 }
 for(const k of MOTION_ZERO)if(Number.isFinite(state[k]))state[k]*=amount;
 if(amount===0){if(state.flowWarpAmount)state.flowWarpCycles=0;state.environmentRotate=false;state.finishGlitchAnimate=false;state.finishScanAnimate=false;for(const k of ['animateRotation','animateShape','animateColor','animateLight'])state[k]=false;}
 return state;
}
const equal=(a,b)=>typeof a==='number'&&typeof b==='number'?Math.abs(a-b)<1e-7:a===b;
function at(s,path){if(path==='sceneGrains')return grainMix(s);let v=s;for(const part of path.split('.'))v=Array.isArray(v)?v.find(x=>String(x.id)===part):v?.[part];return v;}
function assign(s,path,value){const parts=path.split('.'),key=parts.pop(),parent=parts.length?at(s,parts.join('.')):s;if(parent){parent[key]=value;if(parent===s)syncMaterialControl(s,key);}}
function installAudition(range,host,state,key){
 const units=schemaFor(range);
 if(!units||units.choices||units.kind==='identifier')return;
 range.title=[range.title,units.format(units.fromFraction(0))+' … '+units.format(units.fromFraction(1)),'Maiusc + trascina per la regolazione fine','Alt + trascina per provare senza salvare'].filter(Boolean).join('\n');
 range.addEventListener('pointerdown',event=>{
  if(!event.altKey||event.button!==0||range.disabled)return;
  event.preventDefault();event.stopImmediatePropagation();
  const id=event.pointerId,box=range.getBoundingClientRect(),initial=range.value;
  const note=document.createElement('output'),stop=new AbortController(),opts={signal:stop.signal,capture:true};
  const {patch,condition,manual}=conditionPlan(state,key);
  const emit=detail=>window.dispatchEvent(new CustomEvent('prisma-audition',{detail}));
  let prev;
  const show=e=>{
   if(id!==e.pointerId)return;
   const val=units.fromFraction(Math.min(1,Math.max(0,(e.clientX-box.left-6)/Math.max(1,box.width-12))));
   if(val===prev)return;
   prev=val;syncField(range,val);
   if(manual){note.textContent=condition;return;}
   note.textContent='Prova · '+units.format(val)+(patch?' · requisiti temporanei':'');
   emit(s=>{
    if(patch)applyConditionPatch(s,patch);
    if(s.motions?.[key])s.motions[key].enabled=false;
    assign(s,key,val);
   });
  };
  const end=e=>{
   if(e.pointerId!=null&&id!==e.pointerId||e.type==='keydown'&&e.key!=='Escape')return;
   stop.abort();note.remove();range.value=initial;
   syncField(range,range.dataset.log?units.fromFraction(+initial):+initial);
   if(!manual)emit(null);
  };
  note.className='value-audition';host.append(note);
  range.setPointerCapture(id);
  window.addEventListener('pointermove',show,opts);
  for(const name of ['pointerup','pointercancel','lostpointercapture','blur','keydown'])window.addEventListener(name,end,opts);
  show(event);
 },true);
}
// A direct link points at an existing control, never at a second copy of
// the control. Missing and intentionally omitted controls get no link.
const shortcuts=[
 [['pSize','Granelli'],['pLinks','Connessioni'],['pTrailLength','Scie']],
 [['twist','Torsione'],['waves','Onde'],['hole','Foro'],['cut','Ritaglio']],
 [['loopAmount','Anelli'],['fractalAmount','Frattali']],
 [['structFan','Ventaglio'],['veilAmount','Veli']],
 [['structWeaveFinesse','Fibre'],['structWeaveTension','Tensione'],['structWeaveCupSize','Noduli']],
 [['botGrowth','Sviluppo'],['botBranchBend','Rami'],['botLeaves','Foglie'],['botFlowerSize','Fiori']],
 [['filCurl','Riccio'],['filClump','Ciuffi'],['filBranchAmount','Rami']],
 [['cellSize','Bolle'],['cellSpineLength','Spine']],
 [['gradientScale','Scala'],['gradientAngle','Direzione']],
 [['pColorScatter','Granelli'],['filColor','Fili'],['pVeilLayerColor','Veli']],
 [['textureDepth','Rilievo'],['growthAmount','Motivi organici']],
 [['fiberPile','Peluria'],['pFiberSheen','Riflessi'],['pVeilOpacity','Veli']],
 [['exposure','Esposizione'],['temperature','Bilanciamento'],['grain','Grana']],
 [['filWind','Vento'],['petalFlow','Radici'],['cellBreath','Cellule'],['pVeilFlow','Veli']],
 [['pTravel','Orbite'],['pReentry','Ricircolo'],['pBreath','Impulsi'],['pOrganic','Correnti']],
 [['finishGlitchAmount','Glitch'],['finishGlassAmount','Vetro'],['finishWarpAmount','Distorsione'],['finishFeedbackMix','Eco']],
 [['finishCellX','Mosaico'],['finishGlyphMix','Caratteri'],['finishScanMix','Linee'],['finishEdgeMix','Contorni']]
];
const divisions={fieldX:'Centro e raggio',structWeaveFinesse:'Microfibre',structWeaveCupSize:'Noduli e coppe'};
const linkedWall=new Set(wallKeys);
function organizeRows(root,entries){
 if(root.classList.contains('has-selection'))return;
 mountBaseSelector(root);
 const controls=new Map(),lengths=new Map();
 for(const {key,el,host} of entries){
  controls.set(key,el);
  const section=host.closest('details');
  if(section)lengths.set(section,(lengths.get(section)||0)+1);
 }
 // In long sections keep related rows together with the same subheading
 // as the live desk. Do not add a disclosure or repeat the parent's title.
 for(const {host,key} of entries){
  if(!host.matches('.param')||host.closest('.pr-band,[data-parameter-group]'))continue;
  const section=host.closest('details'),family=controlLocation(key);
  if(!family||!section||lengths.get(section)<7)continue;
  const previous=host.previousElementSibling,next=host.nextElementSibling;
  const sameFamily=row=>row?.matches('.param')&&controlLocation(row.querySelector('[data-param]')?.dataset.param)?.rank===family.rank;
  if(sameFamily(previous)||!sameFamily(next)||!previous||previous.matches('summary'))continue;
  if(section.querySelector(':scope > summary')?.firstChild?.textContent.trim()!==family.title)host.dataset.parameterCluster=family.title;
 }
 for(const [key,title] of Object.entries(divisions)){
  const el=controls.get(key),host=el?.closest('.param');
  if(!host||lengths.get(host.closest('details'))<(key.startsWith('structWeave')?6:7))continue;
  host.dataset.parameterCluster=title;
 }
 for(const group of shortcuts){
  const buttons=document.createElement('span');buttons.className='section-shortcuts';
  let summary;
  for(const [key,label] of group){
   const el=controls.get(key);if(!el)continue;
   const section=el.closest('details');
   if(!section||section.parentElement===root)continue;
   let top=section;
   while(top.parentElement.closest('details'))top=top.parentElement.closest('details');
   const heading=top.querySelector(':scope > summary');
   if(!heading||summary&&summary!==heading)continue;
   summary=heading;
   const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.sectionTarget=key;
   b.title='Apri '+label;
   b.onclick=e=>{
    e.stopPropagation();e.preventDefault();
    for(let d=section;d;d=d.parentElement.closest('details'))d.open=true;
    const row=el.closest('.param');
    row.classList.add('search-highlight');
    requestAnimationFrame(()=>{el.focus({preventScroll:true});row.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
    setTimeout(()=>row.classList.remove('search-highlight'),1600);
   };
   buttons.append(b);
  }
  if(summary&&buttons.childElementCount>1)summary.append(buttons);
 }
}
export function decorateInspector({root,state,baseline,tab,edit}){
 const plantHeading=root.querySelector('#shape-botanical > summary');
 const supportStatus=plantHeading&&document.createElement('p');
 if(supportStatus){
  supportStatus.className='help';supportStatus.setAttribute('role','status');
  supportStatus.textContent='La nuvola contiene zero granelli. Per far comparire i germogli, aumenta Numero di granelli oppure riduci Ancoraggio dei germogli.';
  plantHeading.after(supportStatus);
 }
 const rangeRows=[];
 for(const el of root.querySelectorAll('input[data-param],input[data-path]')){
  const key=el.dataset.param||el.dataset.path,base=at(baseline,key),host=el.closest('.param');if(!host||typeof base!=='number')continue;
  const label=host.querySelector('label')?.textContent||key;
  const reset=document.createElement('button');reset.type='button';reset.className='parameter-reset';reset.textContent='↶';reset.title=`Ripristina ${label}: ${base}`;reset.setAttribute('aria-label',reset.title);
  reset.dataset.initialDisplay=formatControl(key,base);reset.onclick=()=>edit(s=>assign(s,key,base),'Parametro ripristinato');host.querySelector('.param-line')?.append(reset);
  const note=document.createElement('small'),enable=document.createElement('button');note.className='condition-note';note.hidden=true;
  enable.type='button';enable.className='condition-action';enable.textContent='Attiva requisito';enable.hidden=true;
  const details=document.createElement('span');note.append(details,enable);host.append(note);
  enable.onclick=()=>{
   const {patch}=conditionPlan(state,key);
   if(patch)edit(s=>applyConditionPatch(s,patch),'Requisiti applicati · puoi annullare');
  };
  if(el.type==='range')installAudition(el,host,state,key);
  rangeRows.push({host,el,key,base,reset,note,details,enable});
 }
 const flags=[...root.querySelectorAll('[data-color],[data-check],[data-path-check],[data-particle-select],[data-path-select],[data-finish-select]')].map(el=>({el,key:el.dataset.color||el.dataset.check||el.dataset.pathCheck||el.dataset.particleSelect||el.dataset.pathSelect||el.dataset.finishSelect,host:el.closest('.check,.field,.color-field')})).filter(r=>r.host&&at(baseline,r.key)!==undefined);
 const formGrid=root.querySelector('.base-form-grid:has([data-base-form])');
 if(formGrid)flags.push({key:'baseForm',host:formGrid,el:formGrid.querySelector('[aria-pressed=true]')||formGrid.firstElementChild});
 const toolbar=document.createElement('div');toolbar.className='inspector-overview';
 root.classList.remove('only-changed');
 const visibility=document.createElement('div');visibility.className='section-visibility';
 const view=document.createElement('details');view.className='control-display-menu';
 const viewTitle=document.createElement('summary');viewTitle.textContent='Vista';viewTitle.title='Visualizzazione delle sezioni e dei valori modificati';view.append(viewTitle,visibility);
 const toggle=document.createElement('button');toggle.type='button';toggle.id='controls-changed';toggle.className='quiet';toggle.setAttribute('aria-pressed','false');
 toggle.onclick=()=>{const on=root.classList.toggle('only-changed');toggle.setAttribute('aria-pressed',String(on));view.open=false;refresh();if(on)for(const d of sections)for(const item of [d,...d.querySelectorAll('details')])if(item.classList.contains('has-changes'))item.open=true;};
 visibility.append(toggle);toolbar.append(view);
 const sections=[...root.querySelectorAll(':scope > details')];
 const jumpBar=document.createElement('nav');jumpBar.className='section-jumps';jumpBar.setAttribute('aria-label','Sezioni della scheda');
 const sectionRail=document.getElementById('inspector-section-rail');sectionRail.replaceChildren();
 const anchorTop=()=>jumpBar.offsetHeight?jumpBar.getBoundingClientRect().bottom:
  getComputedStyle(toolbar).position==='sticky'?toolbar.getBoundingClientRect().bottom:root.getBoundingClientRect().top;
 const jumps=sections.map(section=>{
  const summary=section.querySelector(':scope > summary');
  if(!summary)return null;
  const jump=document.createElement('button');jump.type='button';
  jump.textContent=[...summary.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()||summary.textContent;
  const desktopJump=jump.cloneNode(true);
  const go=()=>{
   section.open=true;
   root.scrollTo({top:root.scrollTop+section.getBoundingClientRect().top-anchorTop()-5,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
  desktopJump.onclick=jump.onclick=go;jumpBar.append(jump);sectionRail.append(desktopJump);
  return {jump,desktopJump,section,summary};
 }).filter(Boolean);
 sectionRail.hidden=jumps.length<=2;
 function currentSection(){
  const top=anchorTop()+14;
  const current=jumps.findLastIndex(r=>r.summary.getBoundingClientRect().top<=top);
  jumps.forEach(({jump,desktopJump},i)=>{
   const value=i===Math.max(current,0)?'location':'false';
   jump.setAttribute('aria-current',value);desktopJump.setAttribute('aria-current',value);
  });
 }
 root.onscroll=jumps.length>2?currentSection:null;
 visibility.addEventListener('click',e=>{if(e.target.closest('button'))view.open=false;});
 const omittedList=document.createElement('div');omittedList.className='omitted-changes';toolbar.append(omittedList);
 const firstLayer=tab==='shape'&&matchMedia('(max-width:700px)').matches?root.querySelector('[data-param=sceneGrains]')?.closest('details'):null;
 if(firstLayer)firstLayer.after(toolbar,jumpBar);
 else if(jumps.length>2)root.prepend(toolbar,jumpBar);
 else root.prepend(toolbar);
 const detailNodes=sections.flatMap(section=>[section,...section.querySelectorAll('details')]);
 const detailsByControl=new Map();
 for(const input of root.querySelectorAll('[data-param],[data-path],[data-check],[data-particle-select],[data-path-check],[data-animate-path]')){
  const key=input.dataset.param||input.dataset.path||input.dataset.check||input.dataset.particleSelect||input.dataset.pathCheck||input.dataset.animatePath;
  const owners=detailsByControl.get(key)||[];
  for(let d=input.closest('details');d;d=d.parentElement.closest('details'))if(!owners.includes(d))owners.push(d);
  detailsByControl.set(key,owners);
 }
 const infos=[...root.querySelectorAll('[data-help-key]')];
 const helpNames=new Map(infos.map(info=>[info.dataset.helpKey,info.dataset.helpLabel]));
 for(const r of flags){
  const base=at(baseline,r.key),reset=document.createElement('button');reset.type='button';reset.className='parameter-reset';reset.hidden=true;reset.textContent='Ripristina';reset.dataset.initialDisplay=formatControl(r.key,base);reset.dataset.resetKey=r.key;
  reset.onclick=()=>edit(s=>assign(s,r.key,base),'Parametro ripristinato');
  r.reset=reset;(r.host.closest('.control-with-help')||r.host.parentElement).append(reset);
 }
 const sectionResets=[];
 for(const d of sections){
  const rows=rangeRows.filter(r=>d.contains(r.el)),checks=flags.filter(r=>d.contains(r.el));
  if(!rows.length&&!checks.length||d.matches('.example-library')||d.querySelector(':scope > .section-reset'))continue;
  const button=document.createElement('button');button.type='button';button.className='quiet section-defaults';button.textContent='Ripristina valori della sezione';button.onclick=()=>edit(s=>{for(const r of rows)assign(s,r.key,r.base);for(const r of checks)assign(s,r.key,at(baseline,r.key));},'Valori della sezione ripristinati · puoi annullare');d.append(button);sectionResets.push({d,button});
 }
 const empty=document.createElement('p');empty.className='help changed-empty';empty.textContent='Nessun parametro modificato rispetto ai valori iniziali.';root.append(empty);
 for(const [key,name] of [['volume','Proporzioni'],['pSizeRatio','Diametro per gruppo e nodi']]){
  const row=root.querySelector('[data-param="'+key+'"]')?.closest('.param');
  const group=row?.closest('#shape-proportions,.pr-band');
  const head=group?.querySelector(':scope > summary,:scope > .pr-band-heading');
  if(head)attachReadout(head,name,state);
 }
 const readouts=root.querySelectorAll('[data-combined]');
 const priorInfo=new Map(),badgeMap=new Map();
 let lastToggle='';
 function refresh(){
  refreshReadouts(readouts,state);
  if(supportStatus)supportStatus.hidden=(state.botAttach??1)<1||botanicalSupportCount(state,!cloudBody(state))>0;
  const conditions=new Map();
  function required(key){if(!conditions.has(key))conditions.set(key,conditionPlan(state,key));return conditions.get(key);}
  for(const info of infos){
   const {condition}=required(info.dataset.helpKey);
   if(priorInfo.get(info)===condition&&priorInfo.has(info))continue;
   priorInfo.set(info,condition);
   if((info.dataset.helpCondition||'')!==condition)info.dataset.helpCondition=condition;
   info.classList.toggle('condition-unmet',!!condition);
   const desc=document.getElementById(info.getAttribute('aria-describedby')),text=[info.dataset.helpText,condition].filter(Boolean).join(' ');
   if(desc&&desc.textContent!==text)desc.textContent=text;
  }
  const changedSections=new Set();
  let changedCount=0,previousRow;
  for(const row of rangeRows){
   const {host,key,base,reset,note,details,enable}=row;
   const current=at(state,key),changed=!equal(current,base),{condition,patch}=required(key);
   // syncMaterialControl recomputes the two complementary wall controls.
   // Reflect that result in place, without a second edit or a second snap.
   if(linkedWall.has(key)&&row.wallValue!==current){
    syncField(row.el,current);syncField(host.querySelector('input.number'),current);
    row.wallValue=current;
   }
   const signature=patch&&JSON.stringify(patch);
   const sameRequirement=!!condition&&previousRow?.condition===condition&&previousRow.signature===signature&&host.previousElementSibling===previousRow.host&&!host.dataset.parameterCluster;
   host.classList.toggle('shared-requirement',sameRequirement);
   previousRow=row;
   if(changed){changedCount++;for(const d of detailsByControl.get(key)||[])changedSections.add(d);}
   if(row.changed===changed&&row.condition===condition&&row.signature===signature)continue;
   row.changed=changed;row.condition=condition;row.signature=signature;
   host.classList.toggle('is-changed',changed);host.classList.toggle('condition-unmet',!!condition);
   if(reset.disabled===changed)reset.disabled=!changed;
   if(!reset.hidden)reset.hidden=true;
   if(note.hidden===!!condition)note.hidden=!condition;
   if(details.textContent!==condition)details.textContent=condition;
   if(enable.hidden===!!patch)enable.hidden=!patch;
   if(patch){
    const changes=Object.entries(patch).map(([k,v])=>conditionChangeTitle(k,v,helpNames.get(k)));
    const label=changes.length===1?changes[0]||'Attiva requisito':'Applica '+changes.length+' modifiche';
    const title=changes.filter(Boolean).join(' · ');
    enable.setAttribute('aria-label',title||label);
    if(enable.textContent!==label)enable.textContent=label;
    if(enable.title!==title)enable.title=title;
   }
  }
  for(const r of flags){
   const changed=!equal(at(state,r.key),at(baseline,r.key));
   if(changed){changedCount++;for(let d=r.host.closest('details');d;d=d.parentElement.closest('details'))changedSections.add(d);}
   if(r.changed===changed)continue;r.changed=changed;
   r.reset.disabled=!changed;r.host.classList.toggle('is-changed',changed);
  }
  const effects=sceneEffects(state),counts=new Map();
  for(const effect of effects)for(const d of detailsByControl.get(effect.key)||[])counts.set(d,(counts.get(d)||0)+1);
  for(const d of detailNodes){
   d.classList.toggle('has-changes',changedSections.has(d));
   const on=counts.get(d)||0;
   if(badgeMap.get(d)===on)continue;
   badgeMap.set(d,on);
   let badge=d.querySelector(':scope > summary > .effect-status');
   if(!badge&&on){badge=document.createElement('span');badge.className='effect-status';d.querySelector(':scope > summary')?.append(badge);}
   if(badge){badge.hidden=!on;badge.dataset.on=String(on>0);const label=on===1?'1 attivo':on+' attivi';if(badge.textContent!==label)badge.textContent=label;}
  }
  const omitted=(root.omittedControls||[]).filter(r=>!equal(at(state,r.key),at(baseline,r.key)));
  omittedList.replaceChildren();
  if(root.classList.contains('only-changed'))for(const r of omitted){const b=document.createElement('button');b.type='button';b.dataset.revealOmitted=r.key;b.textContent=r.label;omittedList.append(b);}
  omittedList.hidden=!omittedList.childElementCount;
  for(const {jump,desktopJump,section,summary} of jumps){
   const isOn=!!summary.querySelector('.effect-status[data-on=true]')||summary.querySelector('[data-layer-toggle]')?.checked;
   for(const button of [jump,desktopJump]){
    button.classList.toggle('section-on',!!isOn);
    const name=button.textContent+(isOn?' · Attivo':'');
    if(button.getAttribute('aria-label')!==name)button.setAttribute('aria-label',name);
   }
  }
  const n=changedCount+omitted.length,filtered=root.classList.contains('only-changed');
  const toggleLabel=filtered?'Mostra tutti i valori':'Solo valori modificati ('+n+')';
  if(toggleLabel!==lastToggle){
   toggle.textContent=lastToggle=toggleLabel;toggle.title='Confronta i valori di questa sezione con la scena iniziale';
  }
  empty.hidden=n>0||!filtered;
  for(const r of sectionResets)if(r.button.disabled===changedSections.has(r.d))r.button.disabled=!r.button.disabled;
  root.refreshParameterShelf?.(effects);
 }
 organizeRows(root,rangeRows);
 refresh();if(jumps.length>2)currentSection();return {refresh};
}
