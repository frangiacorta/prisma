import {SPATIAL_META,spatialFieldValue} from './spatial-field.js?v=bef24080a737';

const patterns=['Sfera','Gradiente','Rumore 3D'];
export function spatialFieldPanel(s,{section,slider}){
 const options=patterns.map((name,i)=>'<option value="'+i+'"'+(s.fieldPattern===i?' selected':'')+'>'+name+'</option>').join('');
 const profile='<label class="field">Profilo del campo<select data-finish-select="fieldPattern">'+options+'</select></label>';
 const rows=keys=>keys.map(key=>slider(key)).join('');
 const coordinates=rows(['fieldX','fieldY','fieldZ','fieldRadius','fieldSoftness']);
 const orientation=s.fieldPattern>0?rows(['fieldAngle','fieldTilt']):'';
 const preview='<figure class="spatial-slice"><canvas width="288" height="128" aria-label="Maschera di base sul piano XY a profondità zero. Le zone chiare hanno più influenza."></canvas><figcaption>Piano XY a Z = 0 · trascina per spostare il campo</figcaption></figure>';
 return section('Campo spaziale',profile+preview+coordinates+orientation+(s.fieldPattern===2?slider('fieldSeed'):'')+
  '<h3 class="spatial-destinations">Influenza sui parametri</h3>'+rows(['fieldGrainSize','fieldFiberLength','fieldDensity','fieldTint'])+
  '<p class="help">Le zone chiare ricevono più influenza. Scegli quali proprietà variare con i quattro valori sotto la mappa. Lo zero mantiene il valore della scena.</p>');
}

// Show the same scalar field used by the shaders on an object-space XY slice.
export function mountSpatialSlice(panel,{getState,remember,setValue}){
 const canvas=panel.querySelector('.spatial-slice canvas');
 if(!canvas)return;
 const section=canvas.closest('details'),ctx=canvas.getContext('2d');
 if(!ctx)return;
 const tile=document.createElement('canvas');
 tile.width=96;tile.height=48;
 const sample=tile.getContext('2d'),image=sample.createImageData(tile.width,tile.height);
 const aspect=canvas.width/canvas.height;
 let frame=0,halfY=2,drag=null;
 function draw(){
  frame=0;
  if(!section.open||!section.isConnected)return;
  const s=getState(),x=s.fieldX,y=s.fieldY;
  if(drag===null){
   const span=Math.max(2,Math.abs(y)+s.fieldRadius*1.05,(Math.abs(x)+s.fieldRadius*1.05)/aspect);
   halfY=2**Math.ceil(Math.log2(span));
  }
  const halfX=halfY*aspect;
  const point=[0,0,0];
  for(let row=0;row<tile.height;row++){
   point[1]=(1-2*(row+.5)/tile.height)*halfY;
   for(let col=0;col<tile.width;col++){
    point[0]=(2*(col+.5)/tile.width-1)*halfX;
    const level=Math.round(17+210*spatialFieldValue(point,s)),i=4*(row*tile.width+col);
    image.data[i]=level;image.data[i+1]=level;image.data[i+2]=level;image.data[i+3]=255;
   }
  }
  sample.putImageData(image,0,0);ctx.drawImage(tile,0,0,canvas.width,canvas.height);
  const cx=canvas.width/2,cy=canvas.height/2;
  ctx.lineWidth=1;ctx.strokeStyle='rgba(134,157,167,.52)';ctx.beginPath();
  ctx.moveTo(cx,.5);ctx.lineTo(cx,canvas.height);ctx.moveTo(0,cy);ctx.lineTo(canvas.width,cy);ctx.stroke();
  const px=cx*(1+x/halfX),py=cy*(1-y/halfY);
  ctx.beginPath();ctx.arc(px,py,4,0,Math.PI*2);
  ctx.lineWidth=3;ctx.strokeStyle='#15252d';ctx.stroke();ctx.lineWidth=1.5;ctx.strokeStyle='#baf7ee';ctx.stroke();
  // Use fixed zoom steps and a scale bar so editing the radius visibly
  // changes the mask, even when its centre is at the origin.
  const bar=halfY/2,yBar=canvas.height-10;
  ctx.beginPath();ctx.moveTo(6,yBar-3);ctx.lineTo(6,yBar);ctx.lineTo(6+cx*bar/halfX,yBar);ctx.lineTo(6+cx*bar/halfX,yBar-3);
  ctx.strokeStyle='#cbd5da';ctx.lineWidth=1;ctx.stroke();
  ctx.fillStyle='#cbd5da';ctx.font='10px sans-serif';ctx.fillText(bar+' u',10+cx*bar/halfX,yBar+2);
 }
 function schedule(){if(!frame&&section.open)frame=requestAnimationFrame(draw);}
 function move(e){
  if(drag!==e.pointerId)return;
  const box=canvas.getBoundingClientRect();
  for(const [key,value] of [['fieldX',((e.clientX-box.left)*2/box.width-1)*halfY*aspect],
    ['fieldY',(1-(e.clientY-box.top)*2/box.height)*halfY]]){
   const [,low,high,step]=SPATIAL_META[key];
   const next=Number(Math.max(low,Math.min(high,Math.round(value/step)*step)).toFixed(4));
   if(next!==getState()[key])setValue(key,next);
  }
  schedule();
 }
 section.addEventListener('toggle',schedule);
 section.addEventListener('input',schedule);
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag!==null)return;
  remember(undefined,'Sposta il campo spaziale');drag=e.pointerId;canvas.setPointerCapture(drag);move(e);
 });
 canvas.addEventListener('pointermove',move);
 canvas.addEventListener('lostpointercapture',()=>{drag=null;schedule();});
 schedule();
}
