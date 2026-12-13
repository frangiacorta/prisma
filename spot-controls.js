import {screenToForce} from './particle-forces.js?v=0083de475f92';
import {parameterUnits} from './parameter-units.js?v=0083de475f92';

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
 let offset;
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
   refresh();line.append(label,read,bar);section.append(line);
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
  !volume&&!s.sceneGrains&&!s.botGrowth&&!s.baseForm?'shellRing':null,'pVolumeContinuity','sceneGrains'
 ].slice(0,6));
 const local=make('button','Centra il campo qui'),add=make('button','+ Palette');
 add.disabled=!api.canAdd||s.palette.includes(at.hex);add.onclick=()=>{api.add(at.hex);add.disabled=true;};
 const actions=make('footer');actions.append(local,add);panel.append(actions);
 local.onclick=()=>{
  const p=screenToForce(x,y,rect.width/rect.height,0,s);
  api.set('fieldX',p.x,true);api.set('fieldY',p.y);api.set('fieldZ',0);
  local.disabled=true;local.textContent='Campo sul piano Z = 0';
  group('Solo nel campo',['fieldRadius','fieldZ','fieldTint',volume?'fieldDensity':s.sceneGrains?'fieldGrainSize':'fieldTwist']);
  place(panel.offsetLeft,panel.offsetTop);
 };
 document.body.append(panel);panel.show();
 const px=rect.left+x*rect.width;place(px+panel.offsetWidth+20>innerWidth?px-panel.offsetWidth-16:px+16,rect.top+y*rect.height-58);
}

