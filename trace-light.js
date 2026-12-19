import {endpoint} from './ultra.js?v=0ed022db8ea9';
const valid=['https://frangiacorta.github.io','https://prisma-regia.francesco-gioia.chatgpt.site','http://127.0.0.1:8242','http://127.0.0.1:8749'];
const failure='OptiX non risponde. Avvia Prisma RTX sul Legion.';
async function permission(){
 try{return (await navigator.permissions.query({name:'local-network-access'})).state}catch{return null}
}
// A light map is sampled by the material of each vertex. It is never drawn
// on the final framebuffer. No frame blobs or off-device requests.
export class TraceLight{
 constructor(g){this.g=g;this.abort=new AbortController()}
 update(f,d,offline){
  this.skip=false;
  if(!d.rtx){
   this.active=false;this.last=null;this.staging=null;
   if(this.light){this.g.deleteTexture(this.light);this.light=null}
   return
  }
  this.active=true;if(offline&&this.pending)return this.pending;
 }
 bind(o,p,d){
  const on=d.rtx&&this.active&&this.light;
  o.tex(p,'uTrace',on?this.light:o.seedTexture,20);
  o.u(p,'uTraceScale',.2,.2,on?.88:0);
 }
 capture(o,s,phase,f){
  const g=this.g,d=f.frame;
  const picker=f.picker;
  if(this.pending||!picker&&(this.skip||!this.active||!f.offline&&performance.now()<this.retry))return;
  const stamp=!f.offline&&!picker?JSON.stringify([f.key,f.step,phase,s.scale,s.rotateX,s.rotateY,s.rotateZ,s.positionX,s.positionY,s.deform,s.twist,s.waves,s.stretchX,s.stretchY,s.stretchZ,s.baseForm,s.pSize,s.hole,s.cut,d.back,d.lamps,d.light,d.color,d.power,d.gain,d.sky,d.bind,d.mix,d.material,d.mode,d.radius,d.hasFibres,d.length,d.emit,d.fast,d.denoise,d.bounces,d.aperture,d.focus,d.ior,d.tip]):null;
  if(stamp&&this.last===stamp&&!this.error)return;
  this.last=stamp;
  const n=Math.max(1,Math.min(d.n,f.offline?4000000:262144));
  if(!this.tf){this.tf=g.createTransformFeedback();this.buf=g.createBuffer()}
  const p=o.traceProgram;
  o.settings(p,s,phase);g.uniform1i(o.loc(p,'uPickAgent'),picker?1:0);o.tex(p,'uTraceSeeds',o.seedTexture,2);
  g.bindVertexArray(o.empty);g.bindTransformFeedback(g.TRANSFORM_FEEDBACK,this.tf);
  g.bindBuffer(g.TRANSFORM_FEEDBACK_BUFFER,this.buf);
  if(this.capacity!==n){g.bufferData(g.TRANSFORM_FEEDBACK_BUFFER,n*32,g.DYNAMIC_READ);this.capacity=n}
  g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER,0,this.buf);
  g.enable(g.RASTERIZER_DISCARD);g.beginTransformFeedback(g.POINTS);
  g.drawArrays(g.POINTS,0,n);g.endTransformFeedback();g.disable(g.RASTERIZER_DISCARD);
  g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER,0,null);g.bindTransformFeedback(g.TRANSFORM_FEEDBACK,null);
  g.bindBuffer(g.TRANSFORM_FEEDBACK_BUFFER,null);
  const fence=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);g.flush();
  if(picker){
   g.deleteSync(fence);
   const coords=new Float32Array(n*8);
   g.bindBuffer(g.COPY_READ_BUFFER,this.buf);g.getBufferSubData(g.COPY_READ_BUFFER,0,coords);g.bindBuffer(g.COPY_READ_BUFFER,null);
   f.picker=null;picker(coords);return;
  }
  this.error=null;
  this.pending=this.request(f,d,n,fence).catch(e=>{
   this.error=e;this.retry=performance.now()+4000;
   if(!this.abort.signal.aborted)f.event(e.message);
  }).finally(()=>{this.pending=null});
 }
 async request(f,d,n,fence){
  const g=this.g,signal=this.abort.signal;
  try{
   if(!valid.includes(location.origin))throw Error('Indirizzo locale non abilitato a OptiX. Usa Prisma su GitHub o Sites.');
   const status=await permission();
   if(status==='denied')throw Error('Accesso locale negato. Consenti la rete locale per usare OptiX.');
   if(status==='prompt')f.event('Chrome attende il permesso di accesso alla rete locale per OptiX.');
   while(!signal.aborted){
    const value=g.clientWaitSync(fence,0,0);
    if(value===g.WAIT_FAILED)throw Error('Impossibile leggere la geometria dalla GPU.');
    if(value!==g.TIMEOUT_EXPIRED)break;
    await new Promise(resolve=>setTimeout(resolve,2));
   }
  }finally{g.deleteSync(fence)}
  if(signal.aborted)return;
  const meta={lamps:d.lamps,mode:d.mode==='curves'||d.hasFibres?'curves':'spheres',samples:f.offline?d.samples:1};
  for(const key of ['radius','length','tip','power','light','color','bounces','denoise','fast','material','sky','emit','aperture','focus','ior','sat','value','jitter','sunExp','gain'])meta[key]=d[key];
  const header=new TextEncoder().encode(JSON.stringify(meta)),start=4+header.length;
  // A bank has only one in-flight request. Keep its live staging buffer
  // across frames, even if the serialized lighting header changes length.
  const bytes=start+n*32;
  let payload;
  if(bytes<=262144*32+4096){
   if(!this.staging||this.staging.length<bytes)this.staging=new Uint8Array(n*32+Math.max(4096,start));
   payload=this.staging.subarray(0,bytes);
  }else payload=new Uint8Array(bytes); // Never retain an export-sized transfer.
  new DataView(payload.buffer).setUint32(0,header.length,true);payload.set(header,4);
  g.bindBuffer(g.COPY_READ_BUFFER,this.buf);g.getBufferSubData(g.COPY_READ_BUFFER,0,payload,start);g.bindBuffer(g.COPY_READ_BUFFER,null);
  const timeout=AbortSignal.any([signal,AbortSignal.timeout(25000)]);
  let res;
  try{res=await fetch(endpoint+'/light',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:payload,signal:timeout})}
  catch(e){
   if(signal.aborted)return;
   if((await permission())==='denied')throw Error('Accesso alla rete locale negato in Chrome.');
   const live=await fetch(endpoint+'/health',{signal:AbortSignal.timeout(2500)}).catch(()=>null);
   if(live?.ok)throw Error('Servizio attivo. Trasferimento della geometria interrotto.');
   throw Error(failure);
  }
  if(!res.ok)throw Error(res.status===404?'Aggiorna il servizio Prisma RTX alla versione 208.':'Luce OptiX · '+await res.text());
  const raw=await res.arrayBuffer();
  if(raw.byteLength!==640*640*3)throw Error('Mappa della luce incompleta.');
  if(signal.aborted||!this.active||g.isContextLost())return;
  g.activeTexture(g.TEXTURE0+20);
  if(!this.light){
   this.light=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.light);
   g.texStorage2D(g.TEXTURE_2D,1,g.RGB8,640,640);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  }else g.bindTexture(g.TEXTURE_2D,this.light);
  g.texSubImage2D(g.TEXTURE_2D,0,0,0,640,640,g.RGB,g.UNSIGNED_BYTE,new Uint8Array(raw));
  this.revision=(this.revision||0)+1;
  f.event('Luce OptiX · '+n.toLocaleString('it-IT')+' campioni 3D');
 }
 dispose(){
  this.abort.abort();this.staging=null;
  const g=this.g;
  if(this.light)g.deleteTexture(this.light);
  if(this.tf)g.deleteTransformFeedback(this.tf);
  if(this.buf)g.deleteBuffer(this.buf);
 }
}