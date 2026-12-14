// Replay only the current geometry at the clicked pixels, preserving the
// original viewport, gl_FragCoord, instance offsets and material discards.
// The pass exists for the duration of a click. Normal frames do no readback.
import {flowWarpInversePoint} from './flow-warp.js?v=5122460bb209';
import {solidForceMap} from './solid-forces.js?v=5122460bb209';
import {poseBasis} from './spatial-deformation.js?v=5122460bb209';
const queue=new WeakMap();
export const PICK_NAMES=['','Superficie','Granello','Filamento','Ramo','Fiore','Foglia','Membrana','Nodulo','Fibra','Volume','Velo','Scia'];
export function pickLocal(s,world,undo=true){
 const cloud=s.grainSource==='cloud'||(!s.grainSource&&s.engine==='particles');
 const basis=poseBasis(s,cloud);
 // Strokes precede the live field in the point map. Pick the deformed
 // point visible now, rather than moving the new gesture back to rest.
 const local=s.fieldStrokes?.length?{...s,fieldStrokes:null}:s;
 const [x,y,z]=undo?flowWarpInversePoint(local,solidForceMap(s,world).point):world;
 const d=[x-(s.positionX||0),y-(s.positionY||0),z];
 return d.map((_,i)=>basis.reduce((n,column,j)=>n+column[i]*d[j],0)/Math.max(.0001,s.scale||1));
}
export function requestPick(g,x,y,done){
 const prev=queue.get(g);if(prev)finishPick(g,false);
 const q={x,y,done,hits:new Map()};
 queue.set(g,q);
 q.timeout=setTimeout(()=>{if(queue.get(g)===q)finishPick(g,false)},12000);
}
export function finishPick(g,ok=true){
 const q=queue.get(g);if(!q)return;
 queue.delete(g);clearTimeout(q.timeout);
 if(q.fb){g.deleteFramebuffer(q.fb);g.deleteRenderbuffer(q.depth);g.deleteRenderbuffer(q.color);}
 const hits=ok?[...q.hits.values()].sort((a,b)=>a.distance-b.distance||b.world[2]-a.world[2]):[];
 q.done(hits);
}
export function picking(g){return queue.has(g)}
export function probe(g,draw){
 const q=queue.get(g);if(!q||!g.getExtension('EXT_color_buffer_float'))return;
 const program=g.getParameter(g.CURRENT_PROGRAM),flag=g.getUniformLocation(program,'uStudioPick');
 if(flag===null)return;
 const [vx,vy,w,h]=g.getParameter(g.VIEWPORT);
 const old=g.getParameter(g.DRAW_FRAMEBUFFER_BINDING),read=g.getParameter(g.READ_FRAMEBUFFER_BINDING),
  rb=g.getParameter(g.RENDERBUFFER_BINDING),rect=g.getParameter(g.SCISSOR_BOX),func=g.getParameter(g.DEPTH_FUNC),
  mask=g.getParameter(g.DEPTH_WRITEMASK),pack=g.getParameter(g.PIXEL_PACK_BUFFER_BINDING);
 const flags=[g.DEPTH_TEST,g.BLEND,g.SCISSOR_TEST,g.SAMPLE_ALPHA_TO_COVERAGE],states=flags.map(f=>g.isEnabled(f));
 if(!q.fb){q.fb=g.createFramebuffer();q.color=g.createRenderbuffer();q.depth=g.createRenderbuffer();}
 try{
  g.bindFramebuffer(g.FRAMEBUFFER,q.fb);
  if(w!==q.width||h!==q.height){
   for(const [buffer,type,target] of [[q.color,g.RGBA16F,g.COLOR_ATTACHMENT0],[q.depth,g.DEPTH_COMPONENT24,g.DEPTH_ATTACHMENT]]){
    g.bindRenderbuffer(g.RENDERBUFFER,buffer);g.renderbufferStorage(g.RENDERBUFFER,type,w,h);
    g.framebufferRenderbuffer(g.FRAMEBUFFER,target,g.RENDERBUFFER,buffer);
   }
   if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)return;
   q.width=w;q.height=h;
  }
  const i=Math.min(w-1,Math.max(0,Math.floor(w*q.x))),j=Math.min(h-1,Math.max(0,Math.floor(h*(1-q.y))));
  const left=Math.max(0,i-2),bottom=Math.max(0,j-2),nx=Math.min(w,i+3)-left,ny=Math.min(h,j+3)-bottom;
  g.enable(g.SCISSOR_TEST);g.scissor(left,bottom,nx,ny);g.disable(g.BLEND);g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);
  g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(true);
  g.clearBufferfv(g.COLOR,0,new Float32Array(4));g.clearBufferfv(g.DEPTH,0,new Float32Array([1]));
  g.uniform1i(flag,1);draw();g.uniform1i(flag,0);
  const a=new Float32Array(nx*ny*4);
  g.bindBuffer(g.PIXEL_PACK_BUFFER,null);g.readPixels(left,bottom,nx,ny,g.RGBA,g.FLOAT,a);
  for(let n=0;n<nx*ny;n++){
   const k=n*4,id=Math.round(a[k+3]);if(!PICK_NAMES[id])continue;
   const distance=Math.hypot(n%nx+left-i,Math.floor(n/nx)+bottom-j);
   const world=[a[k],a[k+1],a[k+2]],old=q.hits.get(id);
   if(world.every(Number.isFinite)&&(!old||distance<old.distance||distance===old.distance&&world[2]>old.world[2]))
    q.hits.set(id,{id,name:PICK_NAMES[id],distance,world});
  }
 }finally{
  g.uniform1i(flag,0);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,old);g.bindFramebuffer(g.READ_FRAMEBUFFER,read);
  g.bindRenderbuffer(g.RENDERBUFFER,rb);g.bindBuffer(g.PIXEL_PACK_BUFFER,pack);
  g.scissor(...rect);g.depthMask(mask);g.depthFunc(func);
  flags.forEach((f,i)=>g[states[i]?'enable':'disable'](f));
 }
}
