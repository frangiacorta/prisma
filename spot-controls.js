import {shiftForDistance} from './spatial-deformation.js?v=3946676ab150';
import {pickLocal} from './scene-pick.js?v=3946676ab150';
import {screenToForce} from './particle-forces.js?v=3946676ab150';
import {parameterUnits} from './parameter-units.js?v=3946676ab150';

const make=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function meter(canvas,x,y){
 const c=make('canvas');c.width=c.height=19;
 const g=c.getContext('2d',{willReadFrequently:true});
 const size=Math.max(9,Math.ceil(canvas.height*.029));
 g.drawImage(canvas,Math.max(0,Math.min(canvas.width-size,x*canvas.width-size/2)),Math.max(0,Math.min(canvas.height-size,y*canvas.height-size/2)),size,size,0,0,19,19);
 const data=g.getImageData(0,0,19,19).data,avg=[0,0,0];
 let mean=0,squares=0;
 for(let i=0;i<data.length;i+=4){
  const value=(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])/255;
  mean+=value/361;squares+=value*value/361;
  for(let k=0;k<3;k++)avg[k]+=data[i+k]/361;
 }
 const hex='#'+avg.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('');
 return {hex,mean,contrast:Math.sqrt(Math.max(0,squares-mean*mean))};
}
export function spotControls(canvas,x,y,api){
 document.querySelector('#prisma-spot')?.remove();
 const s=api.state,rect=api.art.getBoundingClientRect(),at=meter(canvas,x,y);
 const panel=make('dialog');panel.id='prisma-spot';panel.snapshot=s;panel.setAttribute('aria-label','Regola dalla scena');
 const head=make('header'),swatch=make('i'),close=make('button','×');
 close.title='Chiudi';close.onclick=()=>panel.close();panel.onclose=()=>panel.remove();
 swatch.style.background=at.hex;
 head.append(swatch,make('strong',at.hex.toUpperCase()),make('span','Luma '+Math.round(100*at.mean)+'%'),close);
 panel.append(head);
 const refreshers=new Map();let offset;
 head.onpointerdown=e=>{
  if(e.target===close)return;
  head.setPointerCapture(e.pointerId);offset=[e.clientX-panel.offsetLeft,e.clientY-panel.offsetTop];
 };
 head.onpointermove=e=>{if(head.hasPointerCapture(e.pointerId))place(e.clientX-offset[0],e.clientY-offset[1]);};
 function place(left,top){
  panel.style.left=Math.max(5,Math.min(innerWidth-panel.offsetWidth-5,left))+'px';
  panel.style.top=Math.max(5,Math.min(innerHeight-panel.offsetHeight-5,top))+'px';
 }
 function group(title,keys){
  const section=make('section');section.append(make('h4',title));
  for(const key of keys.filter(Boolean)){
   const meta=api.meta(key);
   if(!meta||!Number.isFinite(api.value(key)))continue;
   const unit=parameterUnits(key,meta),line=make('div'),label=make('button',meta[0]),bar=make('input'),read=make('output');
   bar.type='range';bar.min=0;bar.max=10000;bar.step=1;bar.dataset.spot=key;bar.setAttribute('aria-label',meta[0]);
   label.title='Apri il controllo e le automazioni';
   label.onclick=()=>{panel.close();api.open(key,meta[0]);};
   function refresh(){const f=unit.toFraction(api.value(key));bar.value=Math.round(f*10000);bar.style.setProperty('--pos',f*100+'%');read.textContent=unit.format(api.value(key));}
   let first=true;
   bar.oninput=()=>{api.set(key,unit.fromFraction(+bar.value/10000),first);first=false;refresh();};
   bar.onchange=()=>first=true;
   refreshers.set(key,refresh);refresh();line.append(label,read,bar);section.append(line);
  }
  panel.append(section);
 }
 const volume=s.pVolumeContinuity>.001;
 group(at.mean<.16?'Ombre':at.mean>.78?'Alte luci':'Luce e superficie',
  [at.mean>.78?'highlights':'exposure',volume?'pVolumeBounce':'roughness',at.contrast>.1?'contrast':volume?'pVolumeShadow':'iridescence']);
 group('Scena intera',[
  ...(volume?['pVolumeDensity','pVolumeSkin','pVolumeLattice','pVolumeDroplets']:[]),
  ...(s.botGrowth?['botFlowerSize']:[]),...(s.structWeave?['structDensity']:[]),
  ...(s.filLength?['filLength','filWidth']:[]),...(s.sceneGrains?['pSize','pOpacity']:[]),
  !volume?'shellRing':null,'pVolumeContinuity','sceneGrains'
 ].slice(0,6));
 const info=make('section'),target=make('select'),coordinates=make('output');
 info.className='spot-hit';target.setAttribute('aria-label','Elemento sotto il cursore');
 const hint=make('p','Cerco la profondità…');info.append(target,coordinates,hint);head.after(info);
 const local=make('button','Centra il campo qui'),add=make('button','+ Palette');
 add.disabled=!api.canAdd||s.palette.includes(at.hex);add.onclick=()=>{api.add(at.hex);add.disabled=true;};
 const actions=make('footer');actions.append(local,add);panel.append(actions);
 const stack=make('div'),pin=make('button','Fissa gesto');
 stack.className='sculpt-stack';pin.type='button';
 pin.title='Mantieni questa deformazione e libera il campo per il prossimo gesto.';
 pin.onclick=()=>{if(api.sculptAction('pin'))panel.close();};
 stack.append(pin);
 if(s.fieldStrokes?.length){
  const edit=make('button','Riapri ultimo');
  edit.onclick=()=>{if(api.sculptAction('edit'))panel.close();};
  stack.append(edit);
 }
 info.append(stack);
 local.disabled=true;
 let hits=[],frame=s,anchored=false,active=null,lastDrag,tracking=false;

 function center(){
  if(!panel.isConnected||!active)return;
  const [a,b,c]=pickLocal(frame,active.world);
  api.set('fieldX',a,!anchored);api.set('fieldY',b);api.set('fieldZ',c);
  if(!anchored&&s.fieldRadius===1.5&&!s.fieldShift&&!s.fieldTwist)api.set('fieldRadius',.48);
  api.set('fieldPattern',0);
  anchored=true;local.disabled=true;local.textContent='Campo centrato';
  if(!panel.querySelector('[data-spot=fieldRadius]')){
   const keys=['fieldRadius','fieldSoftness','fieldShift','fieldTwist','fieldTint'];
   if(s.filLength)keys.push('fieldFiberLength');
   if(volume)keys.push('fieldDensity');
   if(s.sceneGrains)keys.push('fieldGrainSize');
   group('Campo locale',keys);
   info.after(panel.lastElementChild);
  }
  refreshers.forEach(f=>f());place(panel.offsetLeft,panel.offsetTop);
 }
 local.onclick=center;
 function choose(){
  active=hits[target.selectedIndex];if(!active)return;
  const point=pickLocal(frame,active.world);
  coordinates.textContent=point.map((v,i)=>'XYZ'[i]+' '+v.toFixed(3)).join('   ');
  local.disabled=false;local.textContent='Centra il campo qui';
  hint.textContent=active.id===0?'Sfondo · posizionamento sul piano Z = 0':'Alt + trascina sulla scena per deformare qui.';
  if(anchored)center();
 }
 target.onchange=choose;
 function pull(){
  if(!lastDrag||!active||!panel.isConnected)return;
  const [dx,dy]=lastDrag;
  if(!tracking){center();tracking=true;}
  const z=active.world[2],aspect=rect.width/rect.height;
  const o=screenToForce(x,y,aspect,z,frame),p=screenToForce(x+dx,y+dy,aspect,z,frame);
  const a=pickLocal(frame,active.world,false);
  const b=pickLocal(frame,[active.world[0]+p.x-o.x,active.world[1]+p.y-o.y,z],false);
  const [u,v,w]=a.map((n,i)=>b[i]-n);
  api.set('fieldAngle',Math.atan2(v,u)*180/Math.PI);
  api.set('fieldTilt',Math.atan2(w,Math.hypot(u,v))*180/Math.PI);
  const shift=shiftForDistance(Math.hypot(u,v,w),s.fieldRadius,s.fieldSoftness);
  api.set('fieldShift',shift);
  hint.textContent=shift>=1?'Limite del campo. Aumenta il raggio per spostare di più.':'Alt + trascina sulla scena per deformare qui.';
  refreshers.forEach(f=>f());
 }
 let ended=false;
 function showPanel(){
  panel.show();
  const px=rect.left+x*rect.width;place(px+panel.offsetWidth+20>innerWidth?px-panel.offsetWidth-16:px+16,rect.top+y*rect.height-58);
 }
 document.body.append(panel);
 if(api.gesture){
  const first=api.gesture;
  function drag(e){
   if(e.pointerId!==first.pointerId)return;
   const dx=e.clientX-first.clientX,dy=e.clientY-first.clientY;
   if(!lastDrag&&Math.hypot(dx,dy)<4)return;
   lastDrag=[dx/rect.width,dy/rect.height];pull();
  }
  function stop(e){
   if(e.pointerId!==first.pointerId)return;
   if(e.type==='pointerup')drag(e);
   ended=true;
   if(e.type==='pointercancel'||lastDrag&&active)panel.remove();
   else if(!lastDrag&&panel.isConnected)showPanel();
   api.art.removeEventListener('pointermove',drag);
   api.art.removeEventListener('pointerup',stop);api.art.removeEventListener('pointercancel',stop);
  }
  api.art.addEventListener('pointermove',drag);api.art.addEventListener('pointerup',stop);api.art.addEventListener('pointercancel',stop);
  api.art.setPointerCapture(first.pointerId);
 }else showPanel();
 api.pick((found,pose)=>{
  if(!panel.isConnected)return;
  frame=pose;hits=found;
  if(!hits.length){
   const p=screenToForce(x,y,rect.width/rect.height,0,s);
   hits=[{id:0,name:'Piano della scena',world:[p.x,p.y,0]}];
  }
  for(const h of hits)target.append(make('option',h.name));
  target.disabled=hits.length===1;
  choose();pull();if(ended&&lastDrag)panel.remove();else if(panel.open)place(panel.offsetLeft,panel.offsetTop);
 });
}