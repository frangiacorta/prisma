import {SPATIAL_META,spatialFieldValue} from './spatial-field.js?v=64c7086cd82c';
import {spatialDeformLocal} from './spatial-deformation.js?v=64c7086cd82c';

const patterns=['Sfera','Gradiente','Rumore 3D'];
const localPoseKeys=['fieldShift','fieldTwist'];
const usesAxis=s=>s.fieldPattern>0||localPoseKeys.some(k=>s[k]||s.motions?.[k]?.enabled||
 s.parameterRoutes?.some(route=>route.enabled!==false&&route.target===k));
function strokes(s){
 const rows=s.fieldStrokes||[];
 return '<div class="sculpt-stack"><div><button type="button" data-stroke="pin" title="Conserva lo spostamento e la torsione del campo sferico. Il prossimo gesto si somma a questo.">Fissa gesto</button>'+
 (rows.length?'<button type="button" data-stroke="edit" title="Riporta il gesto più recente nel campo attivo">Riapri ultimo</button>':'')+'</div>'+
 rows.map((row,i)=>'<div><button type="button" data-stroke="toggle" data-at="'+i+'" aria-pressed="'+row.enabled+'" title="Mostra o nascondi il gesto">'+(i+1)+' · '+(row.enabled?'Attivo':'Spento')+'</button><output title="Centro X Y Z">'+[row.fieldX,row.fieldY,row.fieldZ].map(n=>n.toFixed(2)).join('  ')+'</output><button type="button" data-stroke="delete" data-at="'+i+'" aria-label="Elimina gesto '+(i+1)+'" title="Elimina gesto">×</button></div>').join('')+'</div>';
}
export function spatialFieldPanel(s,{section,slider}){
 const options=patterns.map((name,i)=>'<option value="'+i+'"'+(s.fieldPattern===i?' selected':'')+'>'+name+'</option>').join('');
 const profile='<label class="field">Profilo del campo<select data-finish-select="fieldPattern">'+options+'</select></label>';
 const rows=keys=>keys.map(key=>slider(key)).join('');
 const coordinates=rows(['fieldX','fieldY','fieldZ','fieldRadius','fieldSoftness']);
 const orientation='<div class="spatial-axis"'+(usesAxis(s)?'':' hidden')+'>'+rows(['fieldAngle','fieldTilt'])+'</div>';
 const preview='<figure class="spatial-slice"><canvas width="288" height="128" aria-label="Maschera di base sul piano XY a profondità zero. Le zone chiare hanno più influenza."></canvas><figcaption>Piano XY a Z = 0 · trascina per spostare il campo</figcaption></figure>';
 return section('Campo spaziale',profile+preview+coordinates+(s.fieldPattern===2?slider('fieldSeed'):'')+
  '<h3 class="spatial-destinations">Deformazione locale</h3>'+rows(localPoseKeys)+orientation+strokes(s)+
  '<h3 class="spatial-destinations">Materia e dettaglio</h3>'+rows(['fieldGrainSize','fieldFiberLength','fieldDensity','fieldTint']));
}

// Show the same scalar field used by the shaders on an object-space XY slice.
export function mountSpatialSlice(panel,{getState,getSpatialPose,remember,setValue}){
 const canvas=panel.querySelector('.spatial-slice canvas');
 if(!canvas)return;
 const section=canvas.closest('details'),axisControls=section.querySelector('.spatial-axis'),ctx=canvas.getContext('2d');
 const caption=canvas.closest('figure').querySelector('figcaption');
 if(!ctx)return;
 const tile=document.createElement('canvas');
 tile.width=96;tile.height=48;
 const sample=tile.getContext('2d'),image=sample.createImageData(tile.width,tile.height);
 const aspect=canvas.width/canvas.height;
 let frame=0,halfY=2,drag=null,lastDraw=0,followsTimeline=false;
 function draw(){
  frame=0;
  if(!section.open||!section.isConnected)return;
  lastDraw=performance.now();
  const base=getState();
  followsTimeline=Object.keys(SPATIAL_META).some(k=>base.motions?.[k]?.enabled)||
   base.parameterRoutes?.some(route=>route.enabled!==false&&Object.hasOwn(SPATIAL_META,route.target));
  const s=drag===null&&followsTimeline&&getSpatialPose?getSpatialPose():base,x=s.fieldX,y=s.fieldY;
  axisControls.hidden=!usesAxis(base);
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
  const pose=!!(s.fieldShift||s.fieldTwist);
  caption.textContent=pose?'Piano XY a Z = 0 · spostamenti in azzurro · trascina il centro':'Piano XY a Z = 0 · trascina per spostare il campo';
  if(pose){
   // A miniature section of the same deformation used by the renderers.
   // Flat projection alone would make a movement parallel to Z invisible.
   ctx.lineWidth=1.5;ctx.strokeStyle='#65d9e7';ctx.fillStyle='#13516b';
   for(let j=12;j<canvas.height;j+=18)for(let i=12;i<canvas.width;i+=18){
    const sampleX=halfX*(i/cx-1),sampleY=halfY*(1-j/cy);
    const q=spatialDeformLocal([sampleX,sampleY,0],s);
    const dx=(q[0]-sampleX)*cx/halfX,dy=(sampleY-q[1])*cy/halfY,dz=q[2]*cy/halfY;
    if(Math.hypot(dx,dy)>1.3){
     const ex=i+dx,ey=j+dy;
     ctx.beginPath();ctx.moveTo(i,j);ctx.lineTo(ex,ey);ctx.stroke();
     ctx.beginPath();ctx.arc(ex,ey,1.35,0,Math.PI*2);ctx.fill();
    }else if(Math.abs(dz)>1.3){
     const radius=Math.min(3,1+Math.sqrt(Math.abs(dz))*.45);
     ctx.beginPath();ctx.arc(i,j,radius,0,Math.PI*2);ctx.stroke();
     if(dz>0){ctx.beginPath();ctx.arc(i,j,1,0,Math.PI*2);ctx.fill();}
     else{ctx.beginPath();ctx.moveTo(i-1.6,j);ctx.lineTo(i+1.6,j);ctx.stroke();}
    }
   }
  }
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
 section.addEventListener('change',schedule);
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag!==null)return;
  remember(undefined,'Sposta il campo spaziale');drag=e.pointerId;canvas.setPointerCapture(drag);move(e);
 });
 canvas.addEventListener('pointermove',move);
 canvas.addEventListener('lostpointercapture',()=>{drag=null;schedule();});
 schedule();
 return ()=>{if(followsTimeline&&section.open&&section.isConnected&&performance.now()-lastDraw>=95)schedule();};
}
