import {clamp,ease} from './playground-model.js?v=6b251bbf4cf8';

const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const makeButton=(cls,text,click)=>{const b=make('button',cls,text);b.type='button';b.onclick=click;return b;};
const NS='http://www.w3.org/2000/svg';
const glyphs={
 mix:'M2 5h16M2 14h16M7 2v6m6 3v6',
 scenes:'M2 3h7v13H2zm10 0h6v13h-6z',
 macros:'M3 16V4m7 12V4m7 12V4M1 7h4m3 5h4m3-4h4',
 fx:'m2 12 4-7 4 10 5-12 3 6',
 mod:'M1 12c3 0 3-8 6-8s2 12 6 12 3-8 6-8',
 out:'M2 4h16v10H2zm5 13h6m-3-3v3',
 flow:'M2 15h4c4 0 3-11 7-11h5M2 4h3m10 11h3',
 director:'M2 5h16v12H2zm0 0 3-3m3 3 3-3m3 3 3-3'
};
function icon(key){
 const s=document.createElementNS(NS,'svg'),p=document.createElementNS(NS,'path');
 s.setAttribute('viewBox','0 0 20 20');s.setAttribute('aria-hidden','true');p.setAttribute('d',glyphs[key]);s.append(p);return s;
}
const mmss=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const labels={mix:'Transizioni',scenes:'Scene',macros:'Macro',fx:'Effetti',mod:'Modulazione',out:'Uscita',flow:'Sequenza',director:'Regia'};
const views={manual:['mix','scenes','macros','fx','mod','out'],flow:['flow','fx','mod','out'],director:['director','fx','mod','out']};

function divider(shell){
 const grip=make('div','pg-monitor-grip');grip.tabIndex=0;grip.setAttribute('role','separator');
 grip.setAttribute('aria-label','Dimensione anteprima');const phone=matchMedia('(max-width:760px)');
 let desktop=65,mobile=28;
 try{const stored=Number(localStorage.getItem('prisma-playground-monitor-width'));if(stored>=33&&stored<=68)desktop=stored;}catch{}
 function save(){if(!phone.matches)try{localStorage.setItem('prisma-playground-monitor-width',String(desktop));}catch{}}
 function resize(value){
  const narrow=phone.matches,v=clamp(Math.round(value),narrow?17:33,narrow?60:68);
  if(narrow)mobile=v;else desktop=v;
  shell.style.setProperty(narrow?'--pg-monitor-height':'--pg-left',v+(narrow?'dvh':'%'));
  grip.setAttribute('aria-valuenow',String(v));grip.setAttribute('aria-valuemin',narrow?'17':'33');grip.setAttribute('aria-valuemax',narrow?'60':'68');
  grip.setAttribute('aria-valuetext',v+'%');grip.setAttribute('aria-orientation',narrow?'horizontal':'vertical');
 }
 phone.addEventListener('change',()=>resize(phone.matches?mobile:desktop));resize(phone.matches?mobile:desktop);
 let origin,initial;
 grip.onpointerdown=e=>{if(e.button!==0)return;grip.setPointerCapture(e.pointerId);origin=phone.matches?e.clientY:e.clientX;initial=phone.matches?mobile:desktop;};
 grip.onpointermove=e=>{if(!grip.hasPointerCapture(e.pointerId))return;const rect=shell.getBoundingClientRect();resize(initial+100*((phone.matches?e.clientY:e.clientX)-origin)/(phone.matches?rect.height:rect.width));};
 grip.onpointerup=save;grip.ondblclick=()=>{resize(phone.matches?28:56);save();};
 grip.onkeydown=e=>{const key=e.key,delta=(phone.matches?{ArrowUp:-1,ArrowDown:1}:{ArrowLeft:-1,ArrowRight:1})[key];if(!delta&&key!=='Home'&&key!=='End')return;e.preventDefault();resize(key==='Home'?0:key==='End'?100:(phone.matches?mobile:desktop)+delta*(e.shiftKey?5:1));save();};
 return grip;
}

export function mountPerformanceDesk({shell,onFlowChannel,header,stage,status,consolePanel,panels,blackout,screenMenu}){
 shell.classList.add('pg-desk');
 let mode='manual',view='mix',selectedChannel='A';const remembered={...Object.fromEntries(Object.entries(views).map(([m,v])=>[m,v[0]]))};
 const monitor=make('section','pg-monitor');monitor.setAttribute('aria-label','Monitor di uscita');
 const head=make('header','pg-monitor-head'),caption=make('strong','','Uscita video'),spec=make('span','pg-monitor-spec'),clock=make('time','pg-clock','0:00');
 const transport=make('span','pg-beat-clock'),tempo=make('span','pg-tempo'),beats=Array.from({length:4},()=>make('i'));
 const lamps=make('span','pg-beat-lamps');lamps.setAttribute('aria-hidden','true');lamps.append(...beats);transport.append(tempo,lamps);
 head.append(caption,spec,transport,clock,blackout,screenMenu);const channelStrip=make('div','pg-channels'),channels={};
 for(const id of ['A','B']){
  const card=makeButton('pg-channel','',()=>{if(mode==='flow'){onFlowChannel?.(id);return;}selectedChannel=id;choose('scenes',id);panels.scenes.querySelector('[data-pg-deck="'+id+'"]')?.focus({preventScroll:true});});
  card.dataset.channel=id;card.setAttribute('aria-label','Controlli scena '+id);
  const thumb=make('canvas','pg-preview');thumb.width=320;thumb.height=180;thumb.setAttribute('aria-label','Anteprima scena '+id);
  const text=make('span','pg-channel-text'),name=make('strong','','Scena '+id),meter=make('span','pg-channel-meter'),share=make('small','','0%'),letter=make('b','pg-channel-letter',id);
  const channelState=make('span','pg-channel-state');
  meter.setAttribute('aria-hidden','true');text.append(channelState,name,meter);card.append(thumb,letter,text,share);channelStrip.append(card);channels[id]={card,thumb,name,share,channelState};
 }
 const live=make('section','pg-live-strip');live.setAttribute('aria-label','Comandi in diretta');
 const screens=make('div','pg-monitor-images'),previewB=make('figure','pg-b-monitor');
 previewB.hidden=true;
 const previewCanvas=make('canvas'),previewLegend=make('figcaption','','Anteprima B');
 previewCanvas.setAttribute('aria-label','Anteprima del banco B dopo gli effetti');
 const enlarge=makeButton('pg-screen-action','Schermo intero',()=>{
  if(document.fullscreenElement===previewB)document.exitFullscreen().catch(()=>{});
  else previewB.requestFullscreen?.().catch(()=>{});
 });
 enlarge.setAttribute('aria-label','Schermo intero per il monitor B');
 previewLegend.append(enlarge);previewB.append(previewLegend,previewCanvas);screens.append(stage,previewB);
 const foot=make('div','pg-monitor-foot'),gestures=make('span','pg-gesture-legend');foot.append(gestures,status);monitor.append(head,screens,channelStrip,live,foot);
 const wide=matchMedia('(min-width:961px)'),transports=new Map();
 function positionTransport(){
  for(const [key,{node,home}] of transports){
   if(wide.matches&&key===mode){if(node.parentElement!==live)live.append(node);}
   else if(node.previousSibling!==home&&home.parentNode)home.after(node);
  }
  live.hidden=!wide.matches||!transports.has(mode);
 }
 function dock(key,node){
  const home=document.createComment('Comandi in diretta');
  node.before(home);transports.get(key)?.node.remove();transports.set(key,{node,home});positionTransport();
 }
 wide.addEventListener('change',positionTransport);
 const nav=make('nav','pg-panel-rail');nav.setAttribute('aria-label','Pannelli Playground');nav.setAttribute('role','tablist');
 const viewport=make('div','pg-rack-viewport'),tabs={};
 for(const [key,panel] of Object.entries(panels)){
  panel.id='pg-panel-'+key;panel.classList.add('pg-rack-panel');panel.dataset.rack=key;
  if(panel.tagName==='DETAILS')panel.open=true;
  const tab=makeButton('pg-panel-tab','',()=>choose(key));tab.dataset.pgView=key;tab.setAttribute('aria-controls',panel.id);
  tab.id='pg-tab-'+key;tab.setAttribute('role','tab');
  panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',tab.id);
  tab.append(icon(key),make('span','',labels[key]));nav.append(tab);tabs[key]=tab;viewport.append(panel);
 }
 consolePanel.append(nav,viewport);header.after(monitor,divider(shell));
 const sideRail=matchMedia('(min-width:1050px)');
 const placeRail=()=>{
  nav.setAttribute('aria-orientation',sideRail.matches?'vertical':'horizontal');
  if(sideRail.matches)header.after(nav);else consolePanel.prepend(nav);
 };
 sideRail.addEventListener('change',placeRail);placeRail();
 const timeline=make('div','vj-timeline');
 timeline.hidden=true;
 channels.A.card.after(timeline);
 function mountScore(node){
  if(sideRail.matches){timeline.replaceChildren(node);timeline.hidden=false;}
  else{panels.flow.append(node);timeline.hidden=true;}
 }
 sideRail.addEventListener('change',()=>{const score=timeline.firstChild||panels.flow.querySelector('.pg-flow-score');if(score)mountScore(score);});
 nav.addEventListener('keydown',e=>{
  const index=views[mode].indexOf(e.target.dataset.pgView),count=views[mode].length;
  if(index<0)return;
  const next={ArrowDown:(index+1)%count,ArrowUp:(index-1+count)%count,ArrowRight:(index+1)%count,ArrowLeft:(index-1+count)%count,Home:0,End:count-1}[e.key];
  if(next===undefined)return;
  e.preventDefault();e.stopPropagation();
  const key=views[mode][next];choose(key);tabs[key].focus();
 });
 function choose(key,deckId){
  if(!views[mode].includes(key))return;
  const switched=view!==key;view=key;remembered[mode]=key;shell.dataset.pgView=key;
  for(const [k,panel]of Object.entries(panels)){
   const on=k===key;panel.hidden=!on;tabs[k].hidden=!views[mode].includes(k);
   tabs[k].style.order=String(views[mode].indexOf(k));tabs[k].setAttribute('aria-selected',String(on));tabs[k].tabIndex=on?0:-1;if(on&&panel.tagName==='DETAILS')panel.open=true;
  }
  if(switched)viewport.scrollTop=0;
  for(const id of ['A','B'])channels[id].card.setAttribute('aria-pressed',String(key==='scenes'&&selectedChannel===id));
  if(key==='scenes'){const node=deckId&&panels.scenes.querySelector('[data-pg-deck="'+deckId+'"]');viewport.scrollTop=node?Math.max(0,node.offsetTop-panels.scenes.offsetTop):0;}
 }
 function setMode(next,force=false){if(mode===next&&!force)return;mode=next;shell.dataset.deskMode=mode;positionTransport();choose(remembered[mode]);}
 setMode('manual',true);
 function sync(engine,next){
  setMode(next);
  const solo=mode==='flow'&&engine.flow.single;
  shell.classList.toggle('pg-single',solo);
  previewB.hidden=solo||!engine.config.previewB;
  const mix=Number.isFinite(engine.outputMix)?engine.outputMix:engine.config.mix;
  for(const [id,n] of Object.entries(channels)){
   n.card.hidden=solo&&engine.config.flow.singleDeck!==id;
   const share=Math.round((id==='A'?1-mix:mix)*100);const name=engine.decks[id]?.name||engine.config.decks[id]?.name||'Scena '+id;
   const caption=name.replace(/^Flow · /,'');if(n.name.textContent!==caption)n.name.textContent=caption;
   if(n.share.textContent!==share+'%'){n.share.textContent=share+'%';n.card.style.setProperty('--share',share+'%');}
   const state=engine.pending[id]?'Caricamento':!engine.decks[id]?'In attesa':engine.config.blackout||share===0?'Pronta':share===100?'In onda':'In mix';
   if(n.channelState.textContent!==state)n.channelState.textContent=state;
   n.card.classList.toggle('pg-on-air',!engine.config.blackout&&share>0);
   n.card.disabled=mode==='flow'?!engine.decks[id]||!onFlowChannel:mode!=='manual';
   const label=(mode==='flow'?'Effetti scena ':'Controlli scena ')+id;
   if(n.card.getAttribute('aria-label')!==label)n.card.setAttribute('aria-label',label);
  }
  const c=engine.mixer.canvas,air=engine.decks[engine.flow?.single?engine.config.flow.singleDeck:(engine.outputMix??engine.config.mix)<.5?'A':'B'];
  const size=air?.presentedImage||air?.lastImage||engine.holdSource;
  const w=size?.w||size?.width,h=size?.h||size?.height;
  const sizeText=w&&h?w+' × '+h+' px':'';
  if(status.dataset.preview!==sizeText)status.dataset.preview=sizeText;
  const dimensions=c.width+' × '+c.height,elapsed=mmss(engine.clock),bpm=Math.round(engine.liveBpm||engine.config.bpm)+' BPM'+(engine.audioLevels?.test?' · TEST':engine.musicBpm?engine.localPulse?' · LOC':' · PC':engine.config.externalClock?' · EXT':' · INT');
  const source=engine.audioLevels?.test?'Prova muta':engine.musicBpm?engine.localPulse?'Audio locale':'Audio del PC':engine.config.externalClock?'Tempo esterno':'Tempo interno del progetto';
  if(transport.title!==source)transport.title=source;
  if(tempo.textContent!==bpm)tempo.textContent=bpm;
  const beat=Math.floor(engine.beats)%4;for(const [i,lamp]of beats.entries())lamp.classList.toggle('is-lit',i===beat);
  blackout.setAttribute('aria-pressed',String(engine.config.blackout));
  if(spec.textContent!==dimensions)spec.textContent=dimensions;if(clock.textContent!==elapsed)clock.textContent=elapsed;
 }
 function showGestures(labels){const line=labels.join('  ·  ');if(gestures.textContent!==line){gestures.textContent=line;gestures.hidden=!line;stage.title=line;}}
 return {sync,choose,channels,setMode,dock,live,mountScore,showGestures,previewCanvas,view:()=>view};
}

// Flow traces what has happened. The A/B console shows the chosen easing curve.
export function createMixScore(manual=false,onReview){
 const box=make('figure','pg-flow-score'),cap=make('figcaption'),heading=make('strong','','Passaggio A / B'),duration=make('span');
 cap.append(heading,duration);const frame=make('div','pg-flow-frame'),svg=document.createElementNS(NS,'svg');
 svg.setAttribute('viewBox','0 0 300 48');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
 const lines=['A','B'].map(id=>{const p=document.createElementNS(NS,'path');p.setAttribute('class','pg-flow-line-'+id);svg.append(p);return p;});
 frame.append(svg);const text=make('div','pg-flow-intervals'),holdText=make('span'),rampText=make('span');text.append(holdText,rampText);box.append(cap,frame,text);
 let last='',startDeck='A',history=[],source,span=0,position=null;
 function marker(x){
  position=x===null?null:clamp(x);
  frame.classList.toggle('pg-no-marker',position===null||!span);
  if(position!==null)frame.style.setProperty('--pg-marker',position*100+'%');
  duration.textContent=position!==null&&span?'−'+((1-position)*span).toFixed(1).replace('.',',')+' s':span?mmss(Math.round(span)):'';
 }
 if(!manual){
  frame.classList.add('pg-history','pg-no-marker');
  frame.setAttribute('role','button');frame.tabIndex=0;
  frame.setAttribute('aria-label','Rivedi Flow fuori onda. Scegli un momento con le frecce e premi Invio.');
  frame.setAttribute('aria-haspopup','dialog');
  frame.title='Scegli un momento da rivedere fuori onda. Frecce per spostarti, Invio per aprire.';
  heading.textContent='Preparo la cronologia…';duration.setAttribute('aria-live','off');
  const point=e=>{
   const r=frame.getBoundingClientRect();
   marker((e.clientX-r.left)/Math.max(1,r.width));
  };
  const open=()=>onReview?.(span?history[0].time+span*(position??1):null);
  frame.onpointermove=point;
  frame.onpointerleave=()=>marker(null);
  frame.onblur=()=>marker(null);
  frame.onclick=e=>{if(e.detail)point(e);open();};
  frame.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();open();return;}
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   const step=(e.shiftKey?5:.25)/Math.max(.25,span);
   marker(e.key==='Home'?0:e.key==='End'?1:(position??1)+(e.key==='ArrowLeft'?-step:step));
   frame.setAttribute('aria-label','Rivedi Flow fuori onda, '+duration.textContent+'. Premi Invio.');
  };
 }
 function traces(engine){
  const f=engine.config.flow,j=engine.flow.journey,buffer=engine.performanceTake;
  const key=f.mode+'/'+f.seed,t=buffer.frames.at(-1)?.time;
  if(f!==source||key!==last||f.elapsed<history.at(-1)?.elapsed){
   source=f;last=key;history=[];span=0;marker(null);
   for(const line of lines)line.removeAttribute('d');
   frame.style.setProperty('--pg-hold','100%');
   frame.setAttribute('aria-disabled','true');heading.textContent='Preparo la cronologia…';
  }
  // Use presented sample times, including gaps and the transport pause.
  if(!j||t===undefined||history.length&&t===history.at(-1).time)return;
  const sound=engine.flow.phrasing.active&&engine.flow.autoMusic&&!!engine.flow.journeyMusic.fast;
  const gesture=clamp(.5+.32*j.pose[0]+.14*j.pose[3]-.08*j.pose[1]);
  history.push({time:t,elapsed:f.elapsed,gesture,dynamic:sound?engine.flow.phrasing.fast:j.energy});
  while(history.length>1&&history[0].time<buffer.frames[0].time)history.shift();
  span=t-history[0].time;
  const path=k=>history.map((point,i)=>(i?'L':'M')+(300*(point.time-history[0].time)/(span||1)).toFixed(1)+' '+(44-40*point[k]).toFixed(1)).join('');
  lines[0].setAttribute('d',path('gesture'));lines[1].setAttribute('d',path('dynamic'));
  frame.setAttribute('aria-disabled',String(buffer.duration<.35||!span));
  heading.textContent=buffer.duration<.35||!span?'Preparo la cronologia…':'Rivedi · scegli un momento';
  holdText.textContent='Forma';
  rampText.textContent=sound?'Dinamica musicale':'Dinamica';
  text.style.gridTemplateColumns='1fr 1fr';marker(position);
 }
 function update(engine){
  if(!manual){traces(engine);return;}
  const c=engine.config,job=engine.job;
  const total=job?.seconds||c.duration*(c.unit==='beats'?60/c.bpm:1);
  startDeck=(job?job.to>.5:c.mix<.5)?'A':'B';
  const curve=job?.curve||c.curve||'smooth';
  const start=job?job.from:startDeck==='A'?0:1,end=job?job.to:1-start;
  const mark=[total,start,end,curve].join('|');
  if(mark!==last){
   last=mark;
   for(const [i,p]of lines.entries()){
    const y=t=>{const mix=start+(end-start)*t;return 5+38*(i===0?mix:1-mix);};
    let d='M0 '+y(0);
    for(let n=1;n<=60;n++)d+=' L'+5*n+' '+y(ease(n/60,curve));
    p.setAttribute('d',d);
   }
   duration.textContent=total.toLocaleString('it',{maximumFractionDigits:1})+' s';
   holdText.textContent='0 s';rampText.textContent=duration.textContent;
   text.style.gridTemplateColumns='1fr 1fr';frame.style.setProperty('--pg-hold','0%');
  }
  frame.style.setProperty('--pg-marker',100*(job?clamp((engine.clock-job.start)/job.seconds):0)+'%');
  frame.classList.toggle('pg-no-marker',!job);
 }
 return {node:box,update};
}

export function updateKeycaps(root,bindings,nameOf){
 for(const b of root.querySelectorAll('button[data-action],button[data-performance],button[data-effect],button[data-blackout],button[data-flow-pause],button[data-pg-mode=flow]')){
  const key=b.dataset.action||b.dataset.performance||b.dataset.effect||(b.hasAttribute('data-blackout')?'blackout':b.hasAttribute('data-flow-pause')?'flow.paused':'flow.enabled');
  const input=bindings[key]?.input,caption=input?.kind==='key'?nameOf(input):'',old=b.querySelector('kbd.pg-keycap');
  if(old?.textContent===caption||!caption&&!old)continue;
  if(!caption){old.remove();continue;}
  const cap=old||make('kbd','pg-keycap');cap.textContent=caption;
  if(!old){cap.setAttribute('aria-hidden','true');b.append(cap);}
 }
}
