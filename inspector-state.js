import {schemaFor,syncField} from './parameter-fields.js?v=1f81210cfd04';
import {sceneEffects,formatControl} from './inspector-shelf.js?v=1f81210cfd04';
import {controlCondition,conditionActivation} from './control-help.js?v=1f81210cfd04';
import {cloudBody,grainMix} from './body-layers.js?v=1f81210cfd04';
import {syncMaterialControl} from './studio-model.js?v=1f81210cfd04';
import {hasMotionPoints} from './motion-keyframes.js?v=1f81210cfd04';
import {BOTANICAL_GROWTH_KEYS,BOTANICAL_META,botanicalSupportCount} from './botanical-model.js?v=1f81210cfd04';
// Inspector actions are explicit state edits, recorded by the app's undo history.
export const SHAPE_ZERO=['flowWarpAmount',...BOTANICAL_GROWTH_KEYS,'deform','asymmetry','twist','waves','hole','cut','roundness','taper','bendX','bendY','lobeAmount','pinch','rimRound','petalAmount','stemAmount','loopAmount','veilAmount','structWeaveCradle','structWeaveNodes','structWeaveMembrane','structShell','structFibres','structWeft','structSlices','structRadial','structLayers','structGrowth','structCurl','structFold','structBreath','structFlap','structScallop','structSpiral','structStagger','structRuffle','structTaper','filLength'];
const PARTICLE_ZERO=['pOpening','pCloudCore','pCloudHalo','pCellAmount','pClumps','pLobeDepth','pOrganic','pWarp','pNeural','pTentacle','pOuter','pBundleAmount','pFoldDepth','pInflate','pContract','pPores','pSkinOpening'];
export const MOTION_ZERO=['filWind','structWeaveFlex','pVeilFlow','pVeilBreath','dynAmount','growthFlow','filmFlow','filmSwirl','pTravel','pVortex','pReentry','pLife','pSignal','pBreath','pRandom','pJitter','pWander','pSpaceWarp','pOrbitPrecession','pOrbitDrift','pTentacleWave','pInflate','pContract','finishWarpMotion','finishGlassMotion','finishGlyphVariation'];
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
  const patch=conditionActivation(state,key);
  const emit=detail=>window.dispatchEvent(new CustomEvent('prisma-audition',{detail}));
  let prev;
  const show=e=>{
   if(id!==e.pointerId)return;
   const val=units.fromFraction(Math.min(1,Math.max(0,(e.clientX-box.left-6)/Math.max(1,box.width-12))));
   if(val===prev)return;
   prev=val;syncField(range,val);
   note.textContent='Prova · '+units.format(val)+(patch?' · requisiti temporanei':'');
   emit(s=>{
    for(const [k,v] of Object.entries(patch||{}))assign(s,k,v);
    if(s.motions?.[key])s.motions[key].enabled=false;
    assign(s,key,val);
   });
  };
  const end=e=>{
   if(e.pointerId!=null&&id!==e.pointerId||e.type==='keydown'&&e.key!=='Escape')return;
   stop.abort();note.remove();range.value=initial;
   syncField(range,range.dataset.log?units.fromFraction(+initial):+initial);
   emit(null);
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
 [['loopAmount','Anelli'],['veilAmount','Veli'],['cellMorph','Cellule'],['fractalAmount','Frattali']],
 [['structWeaveCradle','Reticolo'],['filLength','Filamenti'],['botGrowth','Botanica'],['petalAmount','Radici']],
 [['textureDepth','Rilievo'],['growthAmount','Motivi organici']],
 [['fiberPile','Peluria'],['pFiberSheen','Riflessi'],['pVeilOpacity','Veli']],
 [['exposure','Esposizione'],['temperature','Bilanciamento'],['grain','Grana']],
 [['filWind','Vento'],['petalFlow','Radici'],['cellBreath','Cellule'],['pVeilFlow','Veli']],
 [['pTravel','Orbite'],['pReentry','Ricircolo'],['pBreath','Impulsi'],['pOrganic','Correnti']],
 [['finishGlitchAmount','Glitch'],['finishGlassAmount','Vetro'],['finishWarpAmount','Distorsione'],['finishFeedbackMix','Eco']],
 [['finishCellX','Mosaico'],['finishGlyphMix','Caratteri'],['finishScanMix','Linee'],['finishEdgeMix','Contorni']]
];
const divisions={
 fieldX:'Centro e raggio',fieldShift:'Spostamento e rotazione',fieldGrainSize:'Effetto sulla materia',
 structFan:'Ventaglio',structSlices:'Sezioni',structLayers:'Strati',
 pVolumeTurbulence:'Turbolenza e fibre',pVolumeGrain:'Granulosità e fumo',
 refraction:'Rifrazione e assorbimento',translucency:'Diffusione interna',
 filmPattern:'Disegno del film',filmChroma:'Variazione di colore',pFilmVariation:'Variazione sui granelli',
 rotateX:'Rotazione',stretchX:'Proporzioni',finishGlitchAngle:'Direzione',finishGlitchCoverage:'Copertura e colore',
 structWeaveFinesse:'Microfibre',structWeaveCupSize:'Noduli e coppe',
 structWeaveBranching:'Rami',structWeaveTension:'Tensione e flessione',structWeaveSlope:'Profilo dei rami',
 structWeaveSpread:'Apertura e curvatura',structWeaveRearX:'Rami posteriori',structWeaveCup:'Coppe',
 filTaper:'Profilo e distribuzione',pTrailOpacity:'Aspetto',botBranchDirection:'Direzione dei rami',
 botFlowerDirection:'Orientamento dei fiori',botLeafDirection:'Orientamento delle foglie'
};
function organizeRows(root,entries){
 // Small silhouettes explain the shape names without introducing previews
 // or changing a form's input or hit area.
 const glyphs=[
  'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 2c-7 0-7 20 0 20M2 12c0 5 20 5 20 0',
  'M2 11a10 4 0 1 0 20 0a10 4 0 1 0-20 0M2 11v3a10 4 0 1 0 20 0v-3',
  'M12 2 21 7 21 17 12 22 3 17 3 7ZM3 7l9 5 9-5M12 12v10',
  'M12 2 22 18 10 22 2 17ZM2 17l8 5 2-20',
  'M12 2 22 10 12 22 2 10ZM2 10l10 4 10-4M12 2v20',
  'M12 2 21 7 21 17 12 22 3 17 3 7ZM3 7h18L12 22 3 7 12 2 21 17H3L12 2',
  'M12 2 18 4 22 10 20 17 15 21 9 21 4 17 2 10 6 4ZM12 6l6 5-2 6H8l-2-6ZM12 2v4M2 10l4 1M9 21l-1-4M15 21l1-4M22 10l-4 1'
 ];
 const forms=[...root.querySelectorAll('button[data-base-form]')];
 const caption=forms[0]?.closest('details')?.querySelector(':scope > summary');
 if(caption){
  const selected=()=>forms.find(b=>b.matches('.active,[aria-pressed=true]'))||forms[0];
  const sync=(button=selected())=>caption.dataset.selectedForm=button.textContent.trim();
  sync();
  for(const button of forms){
   button.title=button.textContent.trim();
   button.addEventListener('pointerenter',()=>sync(button));
   button.addEventListener('focus',()=>sync(button));
   button.addEventListener('pointerleave',()=>sync());
   button.addEventListener('blur',()=>sync());
  }
 }
 for(const button of forms){
  const path=glyphs[button.dataset.baseForm];
  if(path)button.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"><path d="'+path+'"/></svg>');
 }
 const controls=new Map(),lengths=new Map();
 for(const {key,el,host} of entries){
  controls.set(key,el);
  const section=host.closest('details');
  if(section)lengths.set(section,(lengths.get(section)||0)+1);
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
  enable.onclick=()=>{const patch=conditionActivation(state,key);if(patch)edit(s=>{for(const [k,v] of Object.entries(patch))assign(s,k,v);},'Requisito attivato');};
  if(el.type==='range')installAudition(el,host,state,key);
  rangeRows.push({host,el,key,base,reset,note,details,enable});
 }
 const flags=[...root.querySelectorAll('[data-color],[data-check],[data-path-check],[data-particle-select],[data-path-select],[data-finish-select]')].map(el=>({el,key:el.dataset.color||el.dataset.check||el.dataset.pathCheck||el.dataset.particleSelect||el.dataset.pathSelect||el.dataset.finishSelect,host:el.closest('.check,.field,.color-field')})).filter(r=>r.host&&at(baseline,r.key)!==undefined);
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
  const base=at(baseline,r.key),reset=document.createElement('button');reset.type='button';reset.className='parameter-reset';reset.hidden=true;reset.textContent='Ripristina';reset.dataset.initialDisplay=formatControl(r.key,base);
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
 const priorInfo=new Map(),badgeMap=new Map();
 let lastToggle='';
 function refresh(){
  if(supportStatus)supportStatus.hidden=(state.botAttach??1)<1||botanicalSupportCount(state,!cloudBody(state))>0;
  const conditions=new Map();
  function required(key){if(!conditions.has(key))conditions.set(key,controlCondition(state,key));return conditions.get(key);}
  for(const info of infos){
   const condition=required(info.dataset.helpKey);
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
   const changed=!equal(at(state,key),base),condition=required(key);
   const sameRequirement=!!condition&&previousRow?.condition===condition&&host.previousElementSibling===previousRow.host&&!host.dataset.parameterCluster;
   host.classList.toggle('shared-requirement',sameRequirement);
   previousRow=row;
   if(changed){changedCount++;for(const d of detailsByControl.get(key)||[])changedSections.add(d);}
   if(row.changed===changed&&row.condition===condition&&!condition)continue;
   row.changed=changed;row.condition=condition;
   host.classList.toggle('is-changed',changed);host.classList.toggle('condition-unmet',!!condition);
   if(reset.disabled===changed)reset.disabled=!changed;
   if(!reset.hidden)reset.hidden=true;
   if(note.hidden===!!condition)note.hidden=!condition;
   if(details.textContent!==condition)details.textContent=condition;
   const patch=condition&&conditionActivation(state,key,condition);
   if(enable.hidden===!!patch)enable.hidden=!patch;
   if(patch){
    const names=Object.keys(patch).map(k=>helpNames.get(k)).filter(Boolean);
    const label=key.startsWith('pTrail')?'Prepara scie':names.length===1?'Attiva '+names[0]:'Attiva requisiti';
    const title=Object.entries(patch).map(([k,v])=>(helpNames.get(k)||k)+' '+formatControl(k,v)).join(' · ');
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
