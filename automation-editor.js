import {
 LIGHT_ORBIT_RANGE,MAX_MOTION_POINTS,MOTION_SEGMENTS,isMotionAngle,
 motionPointOffset,motionPointValue,normalizeMotionPoints,pointCycles
} from './motion-keyframes.js?v=9eaf032be7bc';

const ns='http://www.w3.org/2000/svg';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const wrap=v=>v-Math.floor(v);
const order=(a,b)=>a.at-b.at;
const format=(v,digits=3)=>v.toLocaleString('it-IT',{maximumFractionDigits:digits});
const signed=v=>v>0?'+'+format(v):format(v);
function tag(name,attrs={},label=''){
 const e=document.createElement(name);
 if(name==='button')e.type='button';
 for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value);
 if(label)e.textContent=label;
 return e;
}
function svgTag(name,attrs={},label=''){
 const e=document.createElementNS(ns,name);
 for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value);
 if(label)e.textContent=label;
 return e;
}
function niceStep(span,count){
 const raw=span/count,unit=10**Math.floor(Math.log10(raw)),n=raw/unit;
 return (n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*unit;
}

export function automationEditor(key,track,range,api,baseValue){
 const state=api.getState(),base=baseValue??(key==='orbit'?0:(state[key]??0)),angular=isMotionAngle(key);
 range=key==='orbit'?LIGHT_ORBIT_RANGE:range;
 let viewWidth=420;
 const bounds={left:45,right:405,top:21,bottom:272,axis:301};
 const seconds=(state.duration||12)/(state.speed||1),cycles=pointCycles(track,state);
 const readingTitle=key==='orbit'?'Angolo (°)':'Valore';
 let active=track.points[0]?.at, viewBase=false, offsets=false, snap=false, drag=null, scale;
 const box=tag('div',{class:'automation'});
 const toolbar=tag('div',{class:'automation-tools'});
 const button=(label,action)=>{
  const e=tag('button',{type:'button',class:'quiet'},label);
  e.onclick=action;return e;
 };
 const toggle=(label,fn)=>button(label,({currentTarget})=>{
  const on=currentTarget.getAttribute('aria-pressed')!=='true';
  currentTarget.setAttribute('aria-pressed',String(on));fn(on);
 });
 const title=tag('strong',{},range[0]+' · '+format(seconds,2)+' s');
 const rangeToggle=toggle('Scarto dal valore base',on=>{offsets=on;paint()});
 const snapToggle=toggle('Aggancia alla griglia',on=>{snap=on});
 const expand=toggle('Ingrandisci curva',on=>{box.classList.toggle('automation-expanded',on);expand.textContent=on?'Riduci curva':'Ingrandisci curva';});
 box.onkeydown=e=>{
  if(e.key==='Escape'&&box.classList.contains('automation-expanded')){e.stopPropagation();expand.click();expand.focus();}
 };
 toolbar.append(title,expand);
 const axes=tag('div',{class:'automation-options'});
 axes.append(rangeToggle,snapToggle);
 if(Math.abs(cycles-1)>.00001){
  axes.append(toggle('Vedi ciclo base',on=>{viewBase=on;paint()}));
 }
 const plot=svgTag('svg',{class:'automation-graph',viewBox:'0 0 420 314',preserveAspectRatio:'none','aria-label':'Curva di automazione. Il tempo scorre da sinistra a destra.'});
 const grid=svgTag('g'),line=svgTag('path',{class:'automation-curve'}),keys=svgTag('g'),cursor=svgTag('line',{class:'automation-cursor',y1:bounds.top,y2:bounds.bottom});
 plot.append(grid,line,cursor,keys);
 const timeBar=tag('div',{class:'automation-transport'});
 const seek=tag('input',{type:'range',min:0,max:10000,step:1,'aria-label':'Posizione nel loop'});
 const status=tag('output',{class:'automation-time'});
 seek.oninput=()=>{api.setPlaying(false);api.seekLoop(Number(seek.value)/10000);};
 timeBar.append(seek,status);
 const selected=tag('div',{class:'automation-selected'});
 function numeric(label,min,max,step){
  const wrapper=tag('label',{class:'automation-field'},label);
  const input=tag('input',{type:'number',min,max,step,'aria-label':label});
  wrapper.append(input);selected.append(wrapper);return input;
 }
 const time=numeric('Tempo (s)',0,seconds,'any');
 const value=numeric(readingTitle,range[1],range[2],'any');
 const shapeLabel=tag('label',{class:'automation-field'},'Curva in uscita');
 const shape=tag('select',{'aria-label':'Curva in uscita'});
 for(const [kind,label] of MOTION_SEGMENTS)shape.append(tag('option',{value:kind},label));
 shapeLabel.append(shape);selected.append(shapeLabel);
 const slopeLabel=tag('label',{class:'automation-field automation-slope'},'Pendenza');
 const slope=tag('input',{type:'range',min:-100,max:100,step:1,'aria-label':'Regola pendenza'});
 slopeLabel.append(slope);selected.append(slopeLabel);
 const actions=tag('div',{class:'automation-options'});
 const add=button('Aggiungi alla testina',()=>{
  const at=wrap(api.getLoopPosition()*cycles);
  addPoint(at,offsetAt(at));
 });
 const remove=button('Elimina punto',()=>deletePoint());
 actions.append(add,remove);
 const note=tag('p',{class:'help'},'Tocca il grafico per aggiungere un punto. Trascina un punto per spostarlo. Scegli Curva o Curva a S e trascina il rombo per cambiare la pendenza.');
 const legacy=tag('p',{class:'help'},'La traccia usa il ciclo base del preset. I punti si ripetono se il video è più lungo.');
 box.append(toolbar,axes,plot,timeBar,selected,actions,note);
 if(Math.abs(cycles-1)>.00001)box.append(legacy);
 const points=()=>track.points;
 const current=()=>points().find(p=>p.at===active);
 const span=()=>viewBase?1:cycles;
 const duration=()=>viewBase?seconds/cycles:seconds;
 const offsetAt=at=>motionPointOffset(points(),at,angular);
 const fromOffset=offset=>motionPointValue(key,base,offset,range);
 const x=t=>bounds.left+(bounds.right-bounds.left)*t/span();
 const y=v=>bounds.bottom-(bounds.bottom-bounds.top)*(v-scale.low)/(scale.high-scale.low);
 const yValue=yPosition=>scale.low+(bounds.bottom-yPosition)*(scale.high-scale.low)/(bounds.bottom-bounds.top);
 const plotTime=xPosition=>clamp((xPosition-bounds.left)/(bounds.right-bounds.left)*span(),0,span());
 function position(e){
  const r=plot.getBoundingClientRect();
  return {x:(e.clientX-r.left)*viewWidth/r.width,y:(e.clientY-r.top)*314/r.height};
 }
 function ticks(){
  const values=points().map(p=>fromOffset(p.offset)).concat(base);
  const minimum=Math.min(...values),maximum=Math.max(...values);
  const pad=Math.max((range[2]-range[1])*.085,(maximum-minimum)*.16);
  const step=niceStep(maximum-minimum+2*pad,5);
  return {low:Math.floor((minimum-pad)/step)*step,high:Math.ceil((maximum+pad)/step)*step,step};
 }
 function playhead(){
  const at=api.getLoopPosition()*cycles;
  const seen=viewBase&&at>1?wrap(at):at;
  const px=x(seen);cursor.setAttribute('x1',px);cursor.setAttribute('x2',px);
  if(document.activeElement!==seek)seek.value=Math.round(api.getLoopPosition()*10000);
  const currentValue=fromOffset(offsetAt(api.getTimelineTurns()*cycles));
  status.textContent=format(api.getLoopPosition()*seconds,2)+' / '+format(seconds,2)+' s · '+format(currentValue);
 }
 function drawGrid(){
  grid.replaceChildren();
  const dt=niceStep(duration(),viewWidth<380?4:6);
  for(let t=0;t<duration()+.000001;t+=dt){
   const px=x(t/duration()*span());
   grid.append(svgTag('line',{x1:px,x2:px,y1:bounds.top,y2:bounds.bottom}));
   grid.append(svgTag('text',{x:px,y:bounds.axis},format(t,2)+' s'));
  }
  if(Math.abs(duration()/dt-Math.round(duration()/dt))>.00001){
   grid.append(svgTag('text',{x:bounds.right,y:bounds.axis},format(duration(),2)+' s'));
  }
  for(let v=scale.low;v<scale.high+.000001;v+=scale.step){
   const py=y(v);
   grid.append(svgTag('line',{x1:bounds.left,x2:bounds.right,y1:py,y2:py}));
   grid.append(svgTag('text',{x:bounds.left-7,y:py+4,'text-anchor':'end'},offsets?signed(v-base):format(v)));
  }
  grid.append(svgTag('line',{class:'automation-base',x1:bounds.left,x2:bounds.right,y1:y(base),y2:y(base)}));
 }
 function drawLine(){
  const samples=new Set(Array.from({length:321},(_,i)=>span()*i/320));
  for(let repeat=0;repeat<Math.min(18,Math.ceil(span()));repeat++){
   for(const p of points()){
    const at=p.at+repeat;
    if(at<=span()){samples.add(at);if(at>0)samples.add(at-.00000001);}
   }
  }
  let previous=null;
  line.setAttribute('d',[...samples].sort((a,b)=>a-b).map(t=>{
   const value=fromOffset(offsetAt(t)),jump=angular&&previous!==null&&Math.abs(value-previous)>180;
   const move=previous===null||jump;previous=value;
   return (move?'M':'L')+x(t).toFixed(2)+' '+y(value).toFixed(2);
  }).join(' '));
 }
 function drawKeys(){
  keys.replaceChildren();
  const list=points(),selectedPoint=current();
  if(selectedPoint&&['ease','smooth'].includes(selectedPoint.shape)){
   const index=list.indexOf(selectedPoint),next=list[(index+1)%list.length];
   const end=next.at>selectedPoint.at?next.at:next.at+1;
   const middle=(selectedPoint.at+end)*.5;
   if(middle<=span()){
    const el=svgTag('g',{class:'automation-handle',tabindex:'0',role:'slider','data-tension':'true',
     'aria-label':'Pendenza della curva','aria-valuemin':-100,'aria-valuemax':100,
     'aria-valuenow':Math.round((selectedPoint.tension||0)*100),transform:'translate('+x(middle)+' '+y(fromOffset(offsetAt(middle)))+')'});
    el.append(svgTag('rect',{x:-18,y:-16,width:36,height:32,rx:10,class:'automation-hit'}),
     svgTag('path',{d:'M0 -7L9 0 0 7 -9 0Z'}));
    keys.append(el);
   }
  }
  for(const p of list){
   if(p.at>span())continue;
   const el=svgTag('g',{class:'automation-key',tabindex:'0',role:'button',
    'data-at':p.at,'aria-pressed':String(p.at===active),'aria-label':format(p.at/cycles*seconds,2)+' secondi, '+format(fromOffset(p.offset)),
    transform:'translate('+x(p.at)+' '+y(fromOffset(p.offset))+')'});
   el.append(svgTag('circle',{r:17,class:'automation-hit'}),svgTag('circle',{r:6,class:'automation-dot'}));
   keys.append(el);
  }
 }
 function editFields(){
  const point=current();
  for(const e of [time,value,shape,remove])e.disabled=!point;
  add.disabled=points().length>=MAX_MOTION_POINTS;
  remove.disabled||=points().length<=2;
  if(!point)return;
  time.max=Number((seconds/cycles).toFixed(6));
  time.value=Number((point.at/cycles*seconds).toFixed(5));
  const origin=offsets?base:0;
  const valueLabel=offsets?'Scarto':readingTitle;
  value.parentElement.firstChild.textContent=valueLabel;
  value.setAttribute('aria-label',valueLabel);
  value.min=range[1]-origin;value.max=range[2]-origin;
  value.value=Number((fromOffset(point.offset)-origin).toFixed(5));
  shape.value=point.shape||'auto';
  slopeLabel.hidden=!['ease','smooth'].includes(shape.value);
  slope.value=Math.round((point.tension||0)*100);
 }
 function paint(){
  if(!drag)scale=ticks();
  drawGrid();drawLine();drawKeys();editFields();playhead();
 }
 function updated(patch,label){
  const next=normalizeMotionPoints(patch,range);
  if(next.length!==patch.length||next.length<2){api.toast('Scegli un tempo diverso per ogni punto.');paint();return;}
  api.remember(undefined,label);
  track.points=next;api.mark();paint();
 }
 function atTime(t){
  if(snap){const step=niceStep(duration(),5)/4;t=Math.round(t*duration()/span()/step)*step/duration()*span();}
  return Math.round(clamp(t,0,.999999)*1e6)/1e6;
 }
 function addPoint(at,offset){
  if(points().length>=MAX_MOTION_POINTS){api.toast('Hai raggiunto il limite di '+MAX_MOTION_POINTS+' punti.');return;}
  at=atTime(at);
  if(points().some(p=>p.at===at)){active=at;paint();return;}
  active=at;updated([...points(),{at,offset}],'Aggiungi punto di automazione');
 }
 function deletePoint(){
  const list=points();if(list.length<=2||!current())return;
  const next=list.filter(p=>p.at!==active);
  active=next.reduce((a,b)=>Math.abs(a.at-active)<Math.abs(b.at-active)?a:b).at;
  updated(next,'Elimina punto di automazione');
 }
 function changePoint(change,label){
  const point=current();if(!point)return;
  const next={...point,...change};
  if(next.at!==point.at&&points().some(p=>p.at===next.at)){api.toast('C’è già un punto a questo tempo.');paint();return;}
  active=next.at;updated(points().map(p=>p===point?next:p),label);
 }
 time.onchange=e=>{
  e.stopPropagation();
  if(Number.isFinite(time.valueAsNumber))changePoint({at:atTime(time.valueAsNumber/seconds*cycles)},'Tempo del punto');else paint();
 };
 value.onchange=e=>{
  e.stopPropagation();
  if(Number.isFinite(value.valueAsNumber))changePoint({offset:clamp(value.valueAsNumber+(offsets?base:0),range[1],range[2])-base},'Valore del punto');else paint();
 };
 shape.onchange=e=>{
  e.stopPropagation();
  changePoint({shape:shape.value,tension:shape.value==='ease'?.3:0},'Curva del segmento');
 };
 slope.onchange=e=>{e.stopPropagation();changePoint({tension:Number(slope.value)/100},'Pendenza della curva');};
 plot.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  const p=position(e);
  let target=e.target.closest('[data-at],[data-tension]');
  if(!target&&e.pointerType==='touch'){
   let closest=16;
   for(const el of keys.children){
    const r=el.getBoundingClientRect();
    const distance=Math.hypot(r.left+r.width/2-e.clientX,r.top+r.height/2-e.clientY);
    if(distance<closest){closest=distance;target=el;}
   }
  }
  if(p.y>bounds.bottom&&p.x>=bounds.left&&p.x<=bounds.right){api.seekLoop(plotTime(p.x)/cycles);return;}
  if(!target&&(p.x<bounds.left||p.x>bounds.right||p.y<bounds.top))return;
  e.preventDefault();
  // Save the state once per gesture so undo restores the entire edit.
  if(target?.dataset.at!==undefined)active=Number(target.dataset.at);
  const point=current();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,point,old:points(),type:target?.hasAttribute('data-tension')?'tension':target?'point':'add',before:null};
  api.setPlaying(false);plot.setPointerCapture(e.pointerId);paint();
 };
 plot.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId||drag.type==='add')return;
  if(!drag.before&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<2)return;
  drag.before??=api.getSnapshot().state;
  const p=position(e),point=drag.point;
  let next;
  if(drag.type==='tension'){
   const dy=(drag.y-e.clientY)/60;
   const successor=drag.old[(drag.old.indexOf(point)+1)%drag.old.length];
   const sign=fromOffset(successor.offset)>=fromOffset(point.offset)?-1:1;
   next={...point,tension:clamp((point.tension||0)+sign*dy,-1,1)};
  }else{
   const index=drag.old.indexOf(point),previous=drag.old[index-1],following=drag.old[index+1];
   const at=e.shiftKey?point.at:clamp(atTime(p.x<bounds.left?0:plotTime(p.x)),previous?previous.at+.000001:0,following?following.at-.000001:.999999);
   const v=e.altKey?fromOffset(point.offset):clamp(yValue(p.y),range[1],range[2]);
   next={...point,at:Number(at.toFixed(6)),offset:v-base};
  }
  active=next.at;
  track.points=drag.old.map(p=>p===point?next:p);
  api.mark(false);paint();
 };
 plot.onlostpointercapture=()=>{
  if(!drag)return;
  const gesture=drag;drag=null;
  if(gesture.before){api.remember(gesture.before,'Modifica curva di automazione');api.mark();}
  paint();
 };
 plot.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(drag.type==='add'){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>10){plot.releasePointerCapture(e.pointerId);return;}
   const p=position(e),at=wrap(Math.min(span()-.000001,plotTime(p.x)));
   addPoint(at,clamp(yValue(p.y),range[1],range[2])-base);
  }
  plot.releasePointerCapture(e.pointerId);
 };
 plot.onpointercancel=()=>{
  if(!drag)return;
  const gesture=drag;drag=null;
  track.points=gesture.old;active=gesture.point?.at;api.mark(false);paint();
 };
 plot.onkeydown=e=>{
  const target=e.target.closest('[data-at],[data-tension]');if(!target)return;
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Backspace','Delete','Enter',' '].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  const at=target.dataset.at;
  if(at!==undefined)active=Number(at);
  const p=current();if(!p)return;
  if(at===undefined){
   if(e.key.startsWith('Arrow'))changePoint({tension:clamp((p.tension||0)+(['ArrowUp','ArrowRight'].includes(e.key)?.05:-.05),-1,1)},'Pendenza della curva');
   plot.querySelector('[data-tension]')?.focus();return;
  }
  if(e.key==='Delete'||e.key==='Backspace')deletePoint();
  else if(e.key==='Enter'||e.key===' '){api.seekLoop(p.at/cycles);}
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   const dt=(e.key==='ArrowRight'?1:-1)*.1*cycles/seconds;
   changePoint({at:atTime(p.at+dt)},'Tempo del punto');
  }else{
   const step=range[3]*(e.shiftKey?10:1)*(e.key==='ArrowUp'?1:-1);
   changePoint({offset:clamp(fromOffset(p.offset)+step,range[1],range[2])-base},'Valore del punto');
  }
  paint();plot.querySelector('[data-at="'+active+'"]')?.focus();
 };
 const resize=new ResizeObserver(([entry])=>{
  const {width,height}=entry.contentRect;
  if(!width||!height)return;
  viewWidth=width/height*314;
  bounds.right=viewWidth-16;
  plot.setAttribute('viewBox','0 0 '+viewWidth+' 314');
  paint();
 });
 resize.observe(plot);paint();
 return {box,playhead,dispose:()=>resize.disconnect()};
}
