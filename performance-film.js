import {META} from './model.js?v=efbe35b14b66';
import {shellKeys} from './phrase-shell.js?v=efbe35b14b66';
import {VideoExportSession} from './video-export.js?v=efbe35b14b66';

// Presentation time and scene time may diverge during a long GPU stall.
// Retain the original mixer time at the recorded poses, including old sets.
export const mixerTime=row=>{
 const f=row.take.frames[row.i];
 return f.output?.clock??(row.take.start+f.at);
};
const lerp=(a,b,u)=>a+(b-a)*u;
const mixKeys=['mix','master','bSignal','bDesaturation','musicHue','musicZoom','musicLight','impact','flash'];
const continuous=new Set([...shellKeys,'flowCameraDepth','flowCameraOrigin','_flowWarpPhase','_volumeDolly',
 ...Object.keys(META).filter(k=>META[k]?.[3]<1||/^rotate[XYZ]$/.test(k))]);
function blend(a,b,keys,u){
 const target={...a};
 for(const k of keys){
  const x=a[k],y=b[k];
  if(x===y||!Number.isFinite(x)||!Number.isFinite(y))continue;
  const delta=y-x;
  target[k]=/^rotate[XYZ]$/.test(k)&&Math.abs(delta)>180?x+u*(delta-360*Math.round(delta/360)):lerp(x,y,u);
 }
 return target;
}
const rgb=/^#[0-9a-f]{6}$/i;
function pigment(a,b,u){
 if(!rgb.test(a)||!rgb.test(b))return a;
 return '#'+[1,3,5].map(i=>Math.round(lerp(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),u)).toString(16).padStart(2,'0')).join('');
}
function pose(a,b,u){
 const x=a.state,y=b.state;
 if(x.seed!==y.seed||x.baseForm!==y.baseForm||x.pFamily!==y.pFamily||x.grainSource!==y.grainSource)return a;
 const state=blend(x,y,continuous,u);
 if(x.palette?.length&&x.palette.length===y.palette?.length)
  state.palette=x.palette.map((c,i)=>pigment(c,y.palette[i],u));
 if(x.lights?.length===y.lights?.length&&x.lights)state.lights=x.lights.map((lamp,i)=>{
  const next=y.lights[i];
  if(lamp.id!==next.id||lamp.type!==next.type)return lamp;
  return {...blend(lamp,next,['x','y','z','power','softness','length','size','roll'],u),color:pigment(lamp.color,next.color,u)};
 });
 const turn=b.phase-a.phase;
 return {...a,state,phase:a.phase+u*(turn-2*Math.PI*Math.round(turn/(2*Math.PI)))};
}
// Only bridge short intervals between compatible poses. A cut, feedback
// history, a cached physical lattice or a flash must stay as performed.
export function between(left,right,t){
 const gap=right.time-left.time;
 if(gap<=0||gap>1.5||t<=left.time||t>=right.time||
    left.take.temporal(left.i)||right.take.temporal(right.i))return null;
 const a=left.take.frames[left.i],b=right.take.frames[right.i];
 if(a.mix.freeze||b.mix.freeze||a.mix.blackout||b.mix.blackout||a.mix.flash||b.mix.flash||a.mix.transition!==b.mix.transition||
    a.mix.flowMixStyle?.id!==b.mix.flowMixStyle?.id||Math.abs(a.mix.mix-b.mix.mix)>.35)return null;
 const u=(t-left.time)/gap;
 const states=new Map();
 const frame={...a,output:{...a.output,clock:lerp(mixerTime(left),mixerTime(right),u)},
  mix:blend(a.mix,b.mix,mixKeys,u),fx:blend(a.fx,b.fx,continuous,u)};
 for(const id of ['A','B']){
  const x=a[id],y=b[id];
  if(x?.id!==y?.id)return null;
  if(!x)continue;
  if(x.image?.grid||y.image?.grid||x.image?.samples||y.image?.samples)return null;
  if(x.image&&x.image.n===y.image?.n)continue;
  const side={...x,image:x.image?{...x.image,n:-1-t}:undefined};
  frame[id]=side;
  states.set(side,()=>pose(left.take.state(x),right.take.state(y),u));
 }
 return {time:t,i:0,take:{frames:[frame],state:side=>states.has(side)?states.get(side)():left.take.state(side)}};
}
// The mixer can publish one old texture again when the GPU wakes.
// Look through that short queue to the next *presented* pose. Never
// advance the other deck, a manually frozen image or an intentional hold.
async function delayedPose(left,right,index,at,count){
 const a=left.take.frames[left.i],b=right.take.frames[right.i];
 if(right.time-left.time<.06||right.time-left.time>1.4||a.mix.mix!==b.mix.mix||
    (a.mix.mix!==0&&a.mix.mix!==1)||b.mix.freeze||b.mix.flash||b.mix.blackout||
    right.take.temporal(right.i))return null;
 const id=a.mix.mix===0?'A':'B',side=a[id];
 if(!side?.image||!side.playing||b[id]?.id!==side.id||b[id]?.image?.n!==side.image.n)return null;
 for(let i=index+2;i<count&&i<=index+9;i++){
  const row=await at(i),f=row.take.frames[row.i];
  if(row.time-right.time>.095||f.mix.mix!==a.mix.mix||f.mix.freeze||f.mix.flash||f.mix.blackout||
     row.take.temporal(row.i)||f[id]?.id!==side.id||!f[id].playing||!f[id].image)return null;
  if(f[id].image.n!==side.image.n)return row;
 }
 return null;
}
export function filmSize(output,ratio){
 const height=output?.h??720,width=output?.w??Math.round(height*ratio);
 const scale=Math.min(1,4096/Math.max(width,height));
 const even=v=>Math.max(64,2*Math.round(v*scale/2));
 return {width:even(width),height:even(height)};
}
// Replay time-dependent frames chronologically. Never decimate feedback.
export async function renderFilm({at,count,duration,ratio,fps,smooth,canvas,paint,echo,progress,cancelled,writer}){
 const totalFrames=Math.max(1,Math.ceil(duration*fps-1e-6));
 const check=()=>{if(cancelled())throw new DOMException('Esportazione annullata','AbortError');};
 const first=await at(0);
 const size=filmSize(first.take.frames[first.i].output,ratio);
 await writer.init({...size,fps,totalFrames});
 let index=0,left=first,right=count>1?await at(1):null,holds=0,rebuilt=0;
 const stage=document.createElement('canvas');
 Object.assign(stage,size);
 const ctx=stage.getContext('2d',{alpha:false});
 await paint(left,cancelled,echo?await echo():null);
 let wake=performance.now(),intermediate=false,bridge=null;
 for(let n=0;n<totalFrames;n++){
  check();
  const t=Math.min(duration,n/fps);
  while(right&&right.time<=t+1e-7){
   check();
   left=right;index++;
   right=index+1<count?await at(index+1):null;
   // At 30 fps several input samples can fall between output instants.
   // Preserve the full history and the frame just before it begins.
   if(right&&right.time<=t+1e-7&&!left.take.temporal(left.i)&&!right.take.temporal(right.i))continue;
   await paint(left,cancelled,null);
   intermediate=false;
  }
  if(bridge&&t>=bridge.to.time-1e-7)bridge=null;
  if(smooth&&right&&!bridge&&t>left.time&&right.time-left.time>=.06){
   const to=await delayedPose(left,right,index,at,count);
   if(to)bridge={from:left,to};
  }
  const interpolated=bridge?between(bridge.from,bridge.to,t):
    smooth&&right&&right.time-left.time>1/fps+.0001?between(left,right,t):null;
  if(interpolated){
   await paint(interpolated,cancelled,null);rebuilt++;intermediate=true;
  }else if(intermediate){
   await paint(left,cancelled,null);intermediate=false;
  }else if(t-left.time>=1/fps)holds++;
  check();
  const native=canvas.width===size.width&&canvas.height===size.height;
  if(!native||writer.backend!=='native')ctx.drawImage(canvas,0,0,size.width,size.height);
  await writer.frameFrom(native?canvas:stage,n,()=>{
   if(native&&writer.backend==='native')ctx.drawImage(canvas,0,0,size.width,size.height);
   const p=ctx.getImageData(0,0,size.width,size.height);
   return new Uint8Array(p.data.buffer);
  });
  if(performance.now()-wake>100){
   progress(n+1,totalFrames);wake=performance.now();
   await new Promise(resolve=>setTimeout(resolve,0));
  }
 }
 check();
 return {...await writer.finish(),...size,rebuilt,holds,totalFrames};
}
export const filmWriter=()=>new VideoExportSession();
