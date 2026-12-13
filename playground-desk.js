import {journeyAt} from './flow-journey.js?v=bc5108ad1e9b';
import {clamp,ease} from './playground-model.js?v=bc5108ad1e9b';
import {flowTiming,flowTransition} from './flow-model.js?v=bc5108ad1e9b';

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

export function mountPerformanceDesk({shell,header,stage,status,consolePanel,panels,blackout,screenMenu}){
 shell.classList.add('pg-desk');
 let mode='manual',view='mix',selectedChannel='A';const remembered={...Object.fromEntries(Object.entries(views).map(([m,v])=>[m,v[0]]))};
 const monitor=make('section','pg-monitor');monitor.setAttribute('aria-label','Monitor di uscita');
 const head=make('header','pg-monitor-head'),caption=make('strong','','Uscita video'),spec=make('span','pg-monitor-spec'),clock=make('time','pg-clock','0:00');
 const transport=make('span','pg-beat-clock'),tempo=make('span','pg-tempo'),beats=Array.from({length:4},()=>make('i'));
 const lamps=make('span','pg-beat-lamps');lamps.setAttribute('aria-hidden','true');lamps.append(...beats);transport.append(tempo,lamps);
 head.append(caption,spec,transport,clock,blackout,screenMenu);const channelStrip=make('div','pg-channels'),channels={};
 for(const id of ['A','B']){
  const card=makeButton('pg-channel','',()=>{selectedChannel=id;choose('scenes',id);panels.scenes.querySelector('[data-pg-deck="'+id+'"]')?.focus({preventScroll:true});});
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
   n.card.disabled=mode!=='manual';
  }
  const c=engine.mixer.canvas;const dimensions=c.width+' × '+c.height,elapsed=mmss(engine.clock),bpm=Math.round(engine.liveBpm||engine.config.bpm)+' BPM'+(engine.audioLevels?.test?' · TEST':engine.musicBpm?engine.localPulse?' · LOC':' · PC':engine.config.externalClock?' · EXT':' · INT');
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

// Both monitors use the renderer's easing and transition length. Flow adds
// the on-air hold at the start; the manual mixer displays the ramp by itself.
export function createMixScore(manual=false){
 const box=make('figure','pg-flow-score'),cap=make('figcaption'),heading=make('strong','','Passaggio A / B'),duration=make('span');
 cap.append(heading,duration);const frame=make('div','pg-flow-frame'),svg=document.createElementNS(NS,'svg');
 svg.setAttribute('viewBox','0 0 300 48');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
 const lines=['A','B'].map(id=>{const p=document.createElementNS(NS,'path');p.setAttribute('class','pg-flow-line-'+id);svg.append(p);return p;});
 frame.append(svg);const text=make('div','pg-flow-intervals'),holdText=make('span'),rampText=make('span');text.append(holdText,rampText);box.append(cap,frame,text);
 let last='',startDeck='A',history=[],origin;
 function traces(engine){
  const f=engine.config.flow,d=engine.decks[f.singleDeck],j=engine.flow.journey;
  if(!j)return;
  const key=['single',j.index,f.seed,f.step,f.variety].join('/');
  const tick=Math.floor(j.progress*300);
  if(origin!==d||last!==key||history.at(-1)?.tick>tick){
   history=[];origin=d;last=key;
   // Rebuild only once per passage. Show the planned rise ahead of the
   // playhead and the observed curve (including music) behind it.
   const curve=Array.from({length:101},(_,i)=>{
    const y=journeyAt(f,j.start+j.duration*i/100).energy;
    return (i?'L':'M')+i*3+' '+(45-41*y).toFixed(2);
   });
   lines[0].setAttribute('d',curve.join(''));
   frame.classList.remove('pg-no-marker');
   frame.title='Il percorso previsto e la trasformazione in corso. La musica può anticipare o attenuare il culmine.';
  }
  const point={tick,y:(45-41*j.energy).toFixed(2)};
  if(history.at(-1)?.tick===tick)history[history.length-1]=point;
  else history.push(point);
  lines[1].setAttribute('d',history.map(({tick,y},i)=>(i?'L':'M')+tick+' '+y).join(''));
  heading.textContent='Ciclo '+(j.index+1)+' · '+j.label;
  holdText.textContent='Percorso previsto';
  rampText.textContent='Dinamica '+Math.round(100*j.energy)+'%';
  text.style.gridTemplateColumns='1fr 1fr';duration.textContent=mmss(f.elapsed);
  const marker=100*j.progress+'%';
  frame.style.setProperty('--pg-hold',marker);frame.style.setProperty('--pg-marker',marker);
 }
 function update(engine){
  const c=engine.config,f=c.flow,job=engine.job,live=engine.flow.status(),ramping=manual?!!job:live.phase==='transition';
  if(!manual&&engine.flow.single){traces(engine);return;}
  const {hold,transition:planned}=manual?{hold:0,transition:job?.seconds||c.duration*(c.unit==='beats'?60/c.bpm:1)}:flowTiming(engine.flow.liveSettings||f),transition=!manual&&job?job.seconds:planned,total=hold+transition;
  if(ramping&&job)startDeck=job.to>.5?'A':'B';
  else if(live.phase!=='transition')startDeck=engine.config.mix<.5?'A':'B';
  const curve=(ramping&&job?job.curve:manual?c.curve:flowTransition(f).curve)||'smooth';
  const start=ramping&&job?job.from:startDeck==='A'?0:1,end=ramping&&job?job.to:1-start;
  const title=!manual&&job?c.flowMixStyle?.label:null;
  if(heading.textContent!==(title||'Passaggio A / B'))heading.textContent=title||'Passaggio A / B';
  const mark=[hold,transition,start,end,curve].join('|');
  if(mark!==last){
   frame.removeAttribute('title');last=mark;const split=300*hold/total;
   for(const [i,p]of lines.entries()){const y=t=>{const mix=start+(end-start)*t;return 5+38*(i===0?mix:1-mix);};let d='M0 '+y(0)+' L'+split+' '+y(0);
    for(let n=1;n<=24;n++)d+=' L'+(split+(300-split)*n/24).toFixed(2)+' '+y(ease(n/24,curve)).toFixed(2);
    p.setAttribute('d',d);}
   duration.textContent=total.toLocaleString('it',{maximumFractionDigits:1})+' s';holdText.textContent=manual?'0 s':'Scena '+startDeck+' · '+hold.toLocaleString('it',{maximumFractionDigits:1})+' s';rampText.textContent=manual?duration.textContent:'Mix · '+transition.toLocaleString('it',{maximumFractionDigits:1})+' s';
   text.style.gridTemplateColumns=manual?'1fr 1fr':hold+'fr '+transition+'fr';frame.style.setProperty('--pg-hold',100*hold/total+'%');
  }
  const t=ramping?hold+transition*(job?clamp((engine.clock-job.start)/job.seconds):1):hold*live.progress;
  frame.style.setProperty('--pg-marker',100*t/total+'%');frame.classList.toggle('pg-no-marker',manual&&!job);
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
