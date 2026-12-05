import {trackSampler,tracePath} from './modulation-view.js?v=2a014504e288';
import {isMotionAngle,MAX_MOTION_POINTS,motionPointOffset,motionPointValue,normalizeMotionPoints,pointCycles} from './motion-keyframes.js?v=2a014504e288';
import {parameterUnits,italianNumber} from './parameter-units.js?v=2a014504e288';
import {bindDesktopMenu} from './desktop-menu.js?v=2a014504e288';

const svgNS='http://www.w3.org/2000/svg';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const timePrecision=1e6;
const pointTime=time=>Math.round(time*timePrecision)/timePrecision;

export function timelineGraph(state,path,track,title,sampler,api){
 const strip=document.createElement('div');
 strip.className='rack-strip';strip.tabIndex=0;
 strip.setAttribute('role','group');strip.setAttribute('aria-label','Curva · '+title);
 const graph=document.createElementNS(svgNS,'svg'),wave=document.createElementNS(svgNS,'path');
 graph.setAttribute('viewBox','0 0 640 100');graph.setAttribute('preserveAspectRatio','none');
 graph.setAttribute('aria-hidden','true');graph.append(wave);strip.append(graph);
 const points=track.mode==='points'&&track.points?.length>1;
 const {base,range}=sampler,key=path.split('.').at(-1),angular=isMotionAngle(key);
 const cycles=points?pointCycles(track,state):1,loopSeconds=state.duration/state.speed;
 const bounds=tracePath(sampler,{width:640,height:100,samples:120});
 const verticalPad=8;
 const yFromValue=value=>verticalPad+(100-2*verticalPad)*(1-(value-bounds.min)/(bounds.max-bounds.min));
 const valueFromY=y=>bounds.min+(bounds.max-bounds.min)*(1-(y-verticalPad)/(100-2*verticalPad));
 const valueAt=point=>motionPointValue(key,base,point.offset,range);
 const units=parameterUnits(key,range);
 if(units.bipolar&&bounds.min<=0&&bounds.max>=0){
  const zero=document.createElementNS(svgNS,'line'),y=yFromValue(0);
  zero.setAttribute('class','rack-neutral');zero.setAttribute('x1','0');zero.setAttribute('x2','640');
  zero.setAttribute('y1',y);zero.setAttribute('y2',y);graph.prepend(zero);
 }
 function draw(){
  const {min,max}=bounds,padding=(max-min)*verticalPad/(100-2*verticalPad);
  const recent=trackSampler(state,path);
  wave.setAttribute('d',tracePath(recent,{width:640,height:100,samples:90,min:min-padding,max:max+padding}).d);
 }
 draw();
 function edit(label){
  api.setPlaying(false);
  api.remember(undefined,label+' · '+title);
 }
 function valueOffset(previous,value){
  const next=clamp(value,range[1],range[2]);
  // Keep the equivalent angle adjacent to the existing point when crossing
  // ±180° so the interpolation does not unexpectedly reverse direction.
  const offset=next-base;
  if(!angular||!previous)return offset;
  const continuous=offset+360*Math.round((previous.offset-offset)/360);
  return Math.abs(continuous)<=range[2]-range[1]?continuous:offset;
 }
 function normalize(pointsNext){return normalizeMotionPoints(pointsNext,range);}
 function commit(next,label){
  edit(label);track.points=normalize(next);api.mark();
 }
 function locate(event){
  const rect=strip.getBoundingClientRect();
  return {fraction:clamp((event.clientX-rect.left)/rect.width,0,.999999),y:clamp((event.clientY-rect.top)/rect.height*100,0,100)};
 }
 function atFraction(fraction){const phase=fraction*cycles;return pointTime(Math.min(.999999,phase-Math.floor(phase)));}
 function occupied(at,except){return track.points?.some(point=>point!==except&&Math.abs(point.at-at)<.000001);}
 function insert(at,offset,fraction){
  if(track.points.length>=MAX_MOTION_POINTS||occupied(at))return;
  commit([...track.points,{at,offset}],'Aggiungi punto');api.seek(fraction);
 }
 bindDesktopMenu(strip,(target,event)=>{
  const handle=target.closest('.rack-point'),point=handle&&track.points[Number(handle.dataset.point)];
  const mouse=event.type==='contextmenu'&&(event.clientX||event.clientY);
  const fraction=point?(Number(handle.dataset.repeat)+point.at)/cycles:mouse?locate(event).fraction:api.getPosition();
  const at=atFraction(fraction);
  const items=[];
  if(point){
   const head=atFraction(api.getPosition());
   items.push({label:'Modifica tempo e valore',action:()=>api.openTrack(path,title,point.at)},
    {label:'Porta la testina al punto',action:()=>api.seek(fraction)},
    {label:'Sposta il punto alla testina',disabled:occupied(head,point)||Math.abs(head-point.at)<.000001,
     action:()=>commit(track.points.map(p=>p===point?{...p,at:head}:p),'Sposta punto alla testina')},
    {label:'Elimina punto',disabled:track.points.length<=2,action:()=>commit(track.points.filter(p=>p!==point),'Elimina punto')});
  }else if(points){
   const unavailable=track.points.length>=MAX_MOTION_POINTS||occupied(at);
   items.push({label:'Inserisci punto sulla curva',disabled:unavailable,action:()=>insert(at,motionPointOffset(track.points,at,angular),fraction)});
   if(mouse){
    const offset=valueOffset(null,valueFromY(locate(event).y));
    items.push({label:'Inserisci al valore '+units.format(motionPointValue(key,base,offset,range)),disabled:unavailable,action:()=>insert(at,offset,fraction)});
   }
  }
  if(!point)items.push({label:'Porta la testina qui',action:()=>api.seek(fraction)});
  items.push(...api.trackActions());
  return {anchor:handle||strip,label:title,items};
 });
 if(!points){
  strip.ondblclick=()=>api.openTrack(path,title);
  strip.title='Doppio clic per aprire i controlli di '+title;
  return strip;
 }
 strip.classList.add('rack-strip-points');
 strip.title='Tocca per aggiungere un punto. Trascina un punto per modificarlo.';
 strip.onclick=event=>{
  if(event.target.closest('button')||track.points.length>=MAX_MOTION_POINTS)return;
  const {fraction,y}=locate(event);
  insert(atFraction(fraction),valueOffset(null,valueFromY(y)),fraction);
 };
 let drag=null,suppressSeek=false;
 function addHandle(point,index,repeat){
  const handle=document.createElement('button');
  handle.type='button';handle.className='rack-point';handle.dataset.point=String(index);
  handle.dataset.repeat=String(repeat);
  handle.classList.toggle('rack-point-repeat',repeat>0);
  function place(p){
   handle.style.left=((repeat+p.at)/cycles*100)+'%';
   handle.style.top=clamp(yFromValue(valueAt(p)),verticalPad,100-verticalPad)+'%';
   handle.title=italianNumber((repeat+p.at)/cycles*loopSeconds,2)+' s · '+units.format(valueAt(p));
   handle.setAttribute('aria-label',title+' · punto '+(index+1)+' · '+handle.title);
  }
  place(point);strip.append(handle);
  handle.onpointerdown=event=>{
   if(event.button!==0||drag)return;
   drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,old:track.points};
   api.editing(true);handle.focus({preventScroll:true});handle.setPointerCapture(event.pointerId);
   event.preventDefault();
  };
  function update(at,y){
   const next={...point,at,offset:valueOffset(point,valueFromY(y))};
   track.points=normalize(drag.old.map(p=>p===point?next:p));
   place(track.points.find(p=>p.at===next.at)||next);draw();
  }
  handle.onpointermove=event=>{
   if(drag?.id!==event.pointerId)return;
   if(!drag.changed&&Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<3)return;
   if(!drag.changed){edit('Sposta punto');drag.changed=true;}
   const {fraction,y}=locate(event);
   const lower=index?drag.old[index-1].at+.000001:0;
   const upper=index<drag.old.length-1?drag.old[index+1].at-.000001:.999999;
   update(pointTime(clamp(fraction*cycles-repeat,lower,upper)),y);api.mark(false);
  };
  handle.onlostpointercapture=event=>{
   if(drag?.id!==event.pointerId)return;
   const changed=drag.changed;drag=null;suppressSeek=changed;api.editing(false);
   if(changed)api.mark();
  };
  handle.onpointercancel=event=>{
   if(drag?.id!==event.pointerId)return;
   track.points=drag.old;drag=null;api.editing(false);api.mark(false);
  };
  handle.onclick=()=>{if(!suppressSeek)api.seek((repeat+point.at)/cycles);suppressSeek=false;};
  handle.onkeydown=event=>{
   if(event.key==='Delete'||event.key==='Backspace'){
    event.preventDefault();if(track.points.length>2)commit(track.points.filter(p=>p!==point),'Elimina punto');return;
   }
   const timeStep=(event.shiftKey?.05:.01)*cycles,valueStep=range[3]*(event.shiftKey?10:1);
   const dx={ArrowLeft:-timeStep,ArrowRight:timeStep}[event.key],dy={ArrowUp:valueStep,ArrowDown:-valueStep}[event.key];
   if(dx===undefined&&dy===undefined)return;
   event.preventDefault();
   const low=index?track.points[index-1].at+.000001:0,high=index<track.points.length-1?track.points[index+1].at-.000001:.999999;
   const next={...point,at:pointTime(clamp(point.at+(dx||0),low,high)),
    offset:valueOffset(point,valueAt(point)+(dy||0))};
   commit(track.points.map(p=>p===point?next:p),'Modifica punto');
  };
 }
 const repetitions=Math.min(Math.ceil(cycles),Math.max(1,Math.floor(160/track.points.length)));
 for(let repeat=0;repeat<repetitions;repeat++)
  track.points.forEach((point,index)=>{if((repeat+point.at)/cycles<1)addHandle(point,index,repeat);});
 return strip;
}
