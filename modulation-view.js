import {animationPhase} from './animation-clock.js?v=69a7898a0337';
import {META} from './model.js?v=69a7898a0337';
import {motionParameterRange, motionPointOffset, motionPointValue, pointCycles, pointTurns} from './motion-keyframes.js?v=69a7898a0337';
import {motionClock, motionWave, sampleFrame} from './solid-renderer.js?v=69a7898a0337';
import {italianNumber,parameterUnits} from './parameter-units.js?v=69a7898a0337';
import {bindDesktopMenu} from './desktop-menu.js?v=69a7898a0337';
import {ULTRA_PARAMS} from './ultra.js?v=69a7898a0337';
import {routeValue} from './parameter-routing.js?v=69a7898a0337';

const TAU=Math.PI*2;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const fmt=value=>italianNumber(value,3);
const stepCounts=[4,8,16,32];
const ns='http://www.w3.org/2000/svg';
function element(kind,cls='',label=''){
 const node=document.createElement(kind);
 if(cls)node.className=cls;
 if(label)node.textContent=label;
 if(kind==='button')node.type='button';
 return node;
}
function svgElement(kind,attributes){
 const node=document.createElementNS(ns,kind);
 for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);
 return node;
}
function chartAxis(box,frame,legend){
 const chart=element('div','mod-chart'),axis=element('div','mod-y-axis');
 const max=element('span','mod-ymax'),min=element('span','mod-ymin');
 const base=element('p','mod-base'),zero=element('span','mod-yzero');
 zero.hidden=true;axis.append(max,zero,min);chart.append(axis,frame,legend);box.append(base,chart);
 function markZero(units,lo,hi){
  const y=100*hi/(hi-lo);
  zero.hidden=!units.bipolar||y<17||y>83;
  if(!zero.hidden){zero.style.top=y+'%';zero.textContent=units.format(0);}
 }
 return {max,min,base,markZero};
}
export function trackSampler(state,path){
 const [group,id,field]=path.split('.');
 const light=group==='lights'?state.lights?.find(item=>String(item.id)===id):null;
 // A Fluoddity key is addressed as ultra.motions.<control> and always has points.
 const colony=group==='ultra'&&id==='motions'?ULTRA_PARAMS.find(entry=>entry.ultra.at(-1)===field):null;
 const key=light||colony?field:id,original=light?light[key]:colony?state.ultra?.motions?.[key]:state.motions?.[key];
 if(!original||!(light||colony||META[key]))return null;
 const track=original.enabled?original:{...original,enabled:true};
 const base=light?(key==='pulse'?light.power:0):colony?routeValue(state,colony):state[key]??0;
 const range=colony?[colony.name,colony.min,colony.max,colony.step]:motionParameterRange(key,META);
 if(colony&&!(track.points?.length>1&&Number.isFinite(base)))return null;
 // Use only this channel. Sampling long presets must not evaluate their other
 // tracks, surface dynamics or project data to draw a tiny line.
 const source={duration:state.duration,speed:state.speed,keepMotionSpeed:state.keepMotionSpeed,
  motionPeriod:state.motionPeriod,perfectLoop:state.perfectLoop,motion:state.motion,engine:state.engine,
  petalCollision:state.petalCollision,motions:light?{}:{[key]:track},[key]:base};
 const valueAt=fraction=>{
  const phase=animationPhase(source,fraction*TAU);
  if(colony)return motionPointValue(key,base,motionPointOffset(track.points,pointTurns(track,source,phase/TAU)),range);
  if(!light)return sampleFrame(source,phase)[key];
  if(key==='pulse')return track.mode==='points'&&track.points?.length>1?motionPointValue(key,base,motionPointOffset(track.points,pointTurns(track,source,phase/TAU)),range):Math.max(0,base*(1+motionWave(track,phase,source)*track.amplitude*(source.motion??.3)/.3));
  if(track.mode==='points'&&track.points?.length>1)return motionPointOffset(track.points,pointTurns(track,source,phase/TAU),true);
  if(track.mode==='cycle')return motionClock(track,phase,source)*360/TAU;
  return motionWave(track,phase,source)*track.amplitude*(source.motion??.3)/.3;
 };
 // Insert true corners into timeline miniatures. Even a very short held step
 // should have a vertical edge instead of the slope of a sampled polyline.
 const times=[];
 if(track.mode==='points'&&track.points?.length>1){
  const cycles=pointCycles(track,state);
  if(cycles*track.points.length<=1024){
   for(let repeat=0;repeat<Math.ceil(cycles);repeat++){
    for(let i=0;i<track.points.length;i++){
     const t=(repeat+track.points[i].at)/cycles;
     if(t<=0||t>=1)continue;
     times.push(t);
     if(track.points[(i+track.points.length-1)%track.points.length].shape==='hold')times.push(t-1e-8);
    }
   }
  }
 }
 return {valueAt,base,range,label:range[0],times,bipolar:parameterUnits(key,range).bipolar};
}

export function tracePath(sampler,{width,height,samples=96,min,max}){
 // The right edge is the instant before wrap. The first point of the next
 // loop is implicit; drawing it would add a false return on a rotation.
 const regular=Array.from({length:samples+1},(_,i)=>Math.min(i/samples,1-1e-8));
 const times=sampler.times?.length?[...new Set([...regular,...sampler.times])].sort((a,b)=>a-b):regular;
 const values=times.map(sampler.valueAt);
 const reference=sampler.bipolar?0:sampler.base;
 const lo=Math.min(reference,sampler.base,...values),hi=Math.max(reference,sampler.base,...values);
 const pad=Math.max((hi-lo)*.085,(sampler.range[2]-sampler.range[1])*.016,.00001);
 min??=sampler.bipolar&&lo===0&&hi>0?0:Math.max(lo-pad,Math.min(lo,sampler.range[1]));
 max??=sampler.bipolar&&hi===0&&lo<0?0:Math.min(hi+pad,Math.max(hi,sampler.range[2]));
 const d=values.map((v,i)=>(i?'L':'M')+(times[i]*width).toFixed(2)+' '+(height*(1-(v-min)/(max-min))).toFixed(2)).join(' ');
 return {d,min,max};
}

export function sequenceLength(track){
 if(track.mode!=='points'||track.clock!=='loop'||!stepCounts.includes(track.points?.length))return 0;
 const n=track.points.length;
 return track.points.every((p,i)=>p.shape==='hold'&&Math.abs(p.at-i/n)<.000001)?n:0;
}
export function sequencePoints(state,path,count){
 if(!stepCounts.includes(count))throw new RangeError('Numero di passi non valido');
 const sampler=trackSampler(state,path),key=path.split('.').at(-1);
 return Array.from({length:count},(_,i)=>{
  const at=i/count,value=sampler.valueAt(at);
  const offset=motionPointValue(key,sampler.base,value-sampler.base,sampler.range)-sampler.base;
  return {at,offset,shape:'hold'};
 });
}

export function oscillatorView(path,api){
 const key=path.split('.').at(-1);
 const box=element('section','mod-oscillator'),heading=element('div','mod-heading');
 const current=element('output','mod-readout'),name=element('strong');
 const graph=svgElement('svg',{viewBox:'0 0 360 110',preserveAspectRatio:'none','aria-hidden':'true'});
 const baseline=svgElement('line',{class:'mod-baseline',x1:0,x2:360});
 const zero=svgElement('line',{class:'mod-zero',x1:0,x2:360});
 const curve=svgElement('path',{class:'mod-wave'});
 const cursor=svgElement('line',{class:'mod-position',y1:0,y2:110});
 for(let i=1;i<8;i++)graph.append(svgElement('line',{class:'mod-grid',x1:45*i,x2:45*i,y1:0,y2:110}));
 graph.append(zero,baseline,curve,cursor);
 const frame=element('div','mod-frame'),legend=element('div','mod-legend');
 const start=element('span'),end=element('span');
 const seek=element('input','mod-seek');
 seek.type='range';seek.min=0;seek.max=10000;seek.step=1;seek.setAttribute('aria-label','Scorri la forma d’onda');
 seek.oninput=()=>{api.setPlaying(false);api.seekLoop(Number(seek.value)/10000);};
 seek.onchange=e=>e.stopPropagation();
 heading.append(name,current);legend.append(start,end);frame.append(graph,seek);box.append(heading);
 const axis=chartAxis(box,frame,legend);
 const shapes=element('div','mod-shapes');
 let sampler,graphData,seconds,units;
 function playhead(){
  const f=api.getLoopPosition(),x=f*360;
  cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);
  current.textContent=fmt(f*seconds)+' s · '+units.format(sampler.valueAt(api.getTimelineTurns()));
  seek.setAttribute('aria-valuetext',fmt(f*seconds)+' s');
  if(document.activeElement!==seek)seek.value=Math.round(f*10000);
 }
 function refresh(){
  const s=api.getState();sampler=trackSampler(s,path);units=parameterUnits(key,sampler.range);
  const track=path.startsWith('motions.')?s.motions[path.split('.')[1]]:s.lights.find(l=>String(l.id)===path.split('.')[1])[path.split('.')[2]];
  seconds=s.duration/s.speed;name.textContent=track.mode==='cycle'?'Scorrimento continuo':'Oscillatore LFO';
  const drawing={width:360,height:110,samples:256};
  graphData=tracePath(sampler,drawing);
  curve.setAttribute('d',graphData.d);
  axis.max.textContent=units.format(graphData.max);
  axis.min.textContent=units.format(graphData.min);
  axis.markZero(units,graphData.min,graphData.max);
  axis.base.textContent='Valore base · '+units.format(sampler.base);
  const y=value=>110*(1-(value-graphData.min)/(graphData.max-graphData.min));
  baseline.setAttribute('y1',y(sampler.base));baseline.setAttribute('y2',y(sampler.base));
  zero.setAttribute('y1',y(0));zero.setAttribute('y2',y(0));
  zero.style.display=sampler.base!==0&&graphData.min<0&&graphData.max>0?'':'none';
  start.textContent='0 s';end.textContent=fmt(seconds)+' s';
  for(const b of shapes.children)b.setAttribute('aria-pressed',String(track.curve===b.value));
  playhead();
 }
 const state=api.getState(),parts=path.split('.'),target=parts[0]==='motions'?state.motions[parts[1]]:state.lights.find(l=>String(l.id)===parts[1])[parts[2]];
 if(target.mode!=='cycle'){
  for(const [curve,label] of [['sine','Seno'],['triangle','Triangolo'],['soft','Morbida']]){
   const b=element('button','mod-shape'),wave=svgElement('svg',{viewBox:'0 0 40 14','aria-hidden':'true'});
   const contour=Array.from({length:41},(_,i)=>(i?'L':'M')+i+' '+(7-6*motionWave({curve,cycles:1},i/40*TAU,state)).toFixed(2)).join(' ');
   wave.append(svgElement('path',{d:contour}));b.append(wave,element('span','',label));
   b.value=curve;b.onclick=()=>{
    if(target.curve===curve)return;
    api.remember(undefined,'Forma dell’oscillatore');target.curve=curve;api.mark();refresh();
   };
   shapes.append(b);
  }
  box.append(shapes);
 }
 bindDesktopMenu(frame,(source,event)=>{
  const rect=frame.getBoundingClientRect();
  const mouse=event.type==='contextmenu'&&(event.clientX||event.clientY);
  const at=mouse?clamp((event.clientX-rect.left)/rect.width,0,1):api.getLoopPosition();
  const items=[{label:'Porta la testina a '+fmt(at*seconds)+' s',action:()=>{api.setPlaying(false);api.seekLoop(at);}}];
  for(const button of shapes.children)items.push({label:'Forma d’onda · '+button.textContent,disabled:button.value===target.curve,action:()=>button.click()});
  if(api.removeTrack)items.push({label:'Elimina traccia',separatorBefore:true,action:api.removeTrack});
  items.push({label:'Annulla ultima modifica',shortcut:'Ctrl+Z',disabled:!api.history.length,action:()=>api.undo()});
  return {anchor:seek,label:'Oscillatore',items};
 });
 refresh();return {box,playhead,refresh,dispose(){}};
}

export function sequenceView(path,track,api){
 const key=path.split('.').at(-1),box=element('section','mod-sequence');
 const heading=element('div','mod-heading'),countLabel=element('label','mod-count','Passi'),count=element('select');
 count.setAttribute('aria-label','Numero di passi');
 for(const n of stepCounts){const option=element('option','',''+n);option.value=n;count.append(option);}
 countLabel.append(count);heading.append(element('strong','','Sequenza'),countLabel);
 const frame=element('div','mod-steps'),ruler=element('div','mod-legend');
 const status=element('output','mod-readout'),seconds=api.getState().duration/api.getState().speed;
 ruler.append(element('span','','0 s'),status,element('span','',fmt(seconds)+' s'));
 const sampler=trackSampler(api.getState(),path),[,min,max,step]=sampler.range,base=sampler.base;
 const units=parameterUnits(key,sampler.range);
 const edit=element('label','mod-value'),label=element('span'),input=element('input');input.type='number';input.dataset.sequenceValue='';edit.append(label,input);
 const note=element('p','help','Trascina sui passi per disegnare i valori. La linea tratteggiata indica il valore di base.');
 box.append(heading);
 const axis=chartAxis(box,frame,ruler);
 axis.min.textContent=units.format(min);axis.max.textContent=units.format(max);axis.base.textContent='Valore base · '+units.format(base);
 axis.markZero(units,min,max);
 if(units.bipolar){frame.dataset.signed='';frame.style.setProperty('--step-zero',(100*(0-min)/(max-min))+'%');}
 box.append(edit,note);
 const valueAt=i=>motionPointValue(key,base,track.points[i].offset,sampler.range);
 const snapped=units.snap;
 let selected=0,gesture=null;
 function playhead(){
  const f=api.getLoopPosition(),n=track.points.length,index=Math.min(n-1,Math.floor(f*n));
  const previous=frame.querySelector('.playing-step'),now=frame.children[index];
  if(previous!==now){previous?.classList.remove('playing-step');now?.classList.add('playing-step');}
  status.textContent=fmt(f*seconds)+' s · '+units.format(valueAt(index));
 }
 function paintCell(i){
  const cell=frame.children[i],value=valueAt(i);
  const reference=units.bipolar?0:base,pct=(value-min)/(max-min)*100,zero=(reference-min)/(max-min)*100;
  cell.style.setProperty('--step-bottom',Math.min(pct,zero)+'%');
  cell.style.setProperty('--step-height',Math.max(1,Math.abs(pct-zero))+'%');
  cell.classList.toggle('below',value<reference);
  cell.setAttribute('aria-valuenow',units.inputNumber(value));cell.setAttribute('aria-valuetext',units.format(value));
  cell.title='Passo '+(i+1)+' · '+units.format(value);
 }
 function select(i){
  selected=i;
  for(const [index,cell] of [...frame.children].entries()){cell.tabIndex=index===i?0:-1;cell.classList.toggle('selected-step',index===i);}
  label.textContent=units.field('Valore del passo '+(i+1));input.setAttribute('aria-label',label.textContent);
  input.value=units.inputNumber(valueAt(i));
 }
 function paint(){
  const n=track.points.length;frame.replaceChildren();frame.style.setProperty('--step-count',n);
  frame.style.setProperty('--step-base',(100*(base-min)/(max-min))+'%');
  for(let i=0;i<n;i++){
   const b=element('button','mod-step');b.setAttribute('role','slider');b.setAttribute('aria-label','Passo '+(i+1));
   b.setAttribute('aria-valuemin',units.number(min));b.setAttribute('aria-valuemax',units.number(max));b.setAttribute('aria-orientation','vertical');
   b.append(element('span','mod-step-bar'));frame.append(b);paintCell(i);
  }
  count.value=String(n);input.min=units.displayMin;input.max=units.displayMax;input.step=units.numberStep;select(Math.min(selected,n-1));playhead();
 }
 function write(i,value){
  track.points[i]={...track.points[i],offset:snapped(value)-base};paintCell(i);select(i);
 }
 bindDesktopMenu(frame,(target,event)=>{
  const cell=target.closest('.mod-step');if(!cell)return null;
  const i=[...frame.children].indexOf(cell),rect=frame.getBoundingClientRect();
  const exact=snapped(max-(event.clientY-rect.top)/rect.height*(max-min));
  const set=v=>{api.remember(undefined,'Valore del passo');write(i,v);api.mark();playhead();};
  const items=[{label:'Modifica valore del passo',action:()=>{select(i);input.focus();input.select();}},
   {label:'Vai all’inizio del passo',action:()=>{api.setPlaying(false);api.seekLoop(i/track.points.length);}},
   {label:'Ripristina valore base',disabled:valueAt(i)===base,action:()=>set(base)}];
  if(event.type==='contextmenu'&&(event.clientX||event.clientY))items.splice(1,0,{label:'Imposta '+units.format(exact),disabled:exact===valueAt(i),action:()=>set(exact)});
  if(api.removeTrack)items.push({label:'Elimina traccia',separatorBefore:true,action:api.removeTrack});
  items.push({label:'Annulla ultima modifica',shortcut:'Ctrl+Z',disabled:!api.history.length,action:()=>api.undo()});
  return {anchor:cell,label:'Passo '+(i+1),items};
 });
 count.onchange=e=>{
  e.stopPropagation();
  const points=sequencePoints(api.getState(),path,Number(count.value));
  api.remember(undefined,'Lunghezza della sequenza');track.points=points;api.mark();paint();
 };
 input.onchange=e=>{
  e.stopPropagation();
  if(!Number.isFinite(input.valueAsNumber)){select(selected);return;}
  api.remember(undefined,'Valore del passo');write(selected,units.raw(input.valueAsNumber));api.mark();playhead();
 };
 if(units.numberStep==='any')input.onkeydown=e=>{
  if(e.key!=='ArrowUp'&&e.key!=='ArrowDown'||!Number.isFinite(input.valueAsNumber))return;
  e.preventDefault();
  const value=units.nudge(units.raw(input.valueAsNumber),e.key==='ArrowUp'?1:-1,0);
  api.remember(undefined,'Valore del passo');write(selected,value);api.mark();playhead();
 };
 function draw(e){
  const r=frame.getBoundingClientRect(),n=track.points.length;
  const i=clamp(Math.floor((e.clientX-r.left)/r.width*n),0,n-1),value=snapped(max-(e.clientY-r.top)/r.height*(max-min));
  if(i===selected&&value===valueAt(i))return;
  write(i,value);api.mark(false);
 }
 frame.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  e.preventDefault();gesture={id:e.pointerId,before:api.getSnapshot().state,points:track.points.slice()};
  frame.setPointerCapture(e.pointerId);draw(e);
 };
 frame.onpointermove=e=>{if(gesture?.id===e.pointerId)draw(e);};
 frame.onpointerup=e=>{
  if(gesture?.id!==e.pointerId)return;
  const edited=gesture.points.some((p,i)=>p.offset!==track.points[i].offset);
  if(edited){api.remember(gesture.before,'Disegna sequenza');api.mark();}
  gesture=null;frame.releasePointerCapture(e.pointerId);frame.children[selected]?.focus({preventScroll:true});
 };
 frame.onlostpointercapture=()=>{if(gesture){track.points=gesture.points;gesture=null;api.mark(false);paint();}};
 frame.onkeydown=e=>{
  const i=[...frame.children].indexOf(e.target);if(i<0)return;
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End',' ','Enter'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   select(clamp(i+(e.key==='ArrowRight'?1:-1),0,track.points.length-1));frame.children[selected].focus();
  }else if(e.key==='Enter'||e.key===' '){select(i);input.focus();input.select();}
  else{
   const v=e.key==='Home'?min:e.key==='End'?max:valueAt(i)+(e.key==='ArrowUp'?1:-1)*step*(e.shiftKey?10:1);
   api.remember(undefined,'Valore del passo');write(i,v);api.mark();
  }
 };
 paint();return {box,playhead,dispose(){}};
}
