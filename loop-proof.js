// Temporary lossless RGBA frames. Same renderer, sampling and loop seam as MP4.
// Keep only a short window on the GPU. Closing the player discards the file.
const MiB=1024**2;
export function proofSize(width,height,total,fps,seconds){
 const frames=seconds>0?Math.min(total,Math.round(seconds*fps)):total;
 const bytes=width*height*4*frames;
 return {frames,bytes,label:bytes<1024*MiB?Math.ceil(bytes/MiB)+' MiB':(bytes/1024/MiB).toFixed(2).replace('.',',')+' GiB'};
}
async function temporaryFile(size){
 if(!navigator.storage?.getDirectory)throw Error('L’anteprima richiede l’archivio temporaneo del browser. Usa Chrome su HTTPS.');
 const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('prisma-loop-proof',{create:true});
 // Clean only our own abandoned previews, never exported videos or presets.
 for await(const [name,entry] of dir.entries()){
  if(entry.kind==='file'&&/^preview-\d+-[a-f0-9-]+\.rgba$/.test(name)&&Date.now()-Number(name.split('-')[1])>86400000){
   await dir.removeEntry(name).catch(()=>{});
  }
 }
 const {quota,usage}=await navigator.storage.estimate();
 if(quota&&size>quota-usage-16*MiB)throw Error('Spazio insufficiente per l’anteprima. Scegli un intervallo più breve.');
 const name='preview-'+Date.now()+'-'+crypto.randomUUID()+'.rgba';
 const file=await dir.getFileHandle(name,{create:true}),remove=()=>dir.removeEntry(name).catch(()=>{});
 try{return {file,remove,writer:await file.createWritable()}}catch(e){await remove();throw e}
}
async function display(canvas,width,height,capacity,onError){
 const adapter=await navigator.gpu?.requestAdapter().catch(()=>null);
 const device=await adapter?.requestDevice().catch(()=>null);
 if(!device){ // Canvas fallback when WebGPU is unavailable.
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Impossibile aprire l’anteprima su questo dispositivo.');
  const frames=[];
  return {name:'Canvas',put(i,bytes){frames[i]=new ImageData(new Uint8ClampedArray(bytes),width,height)},show(i){ctx.putImageData(frames[i],0,0)},close(){frames.length=0}};
 }
 const ctx=canvas.getContext('webgpu'),format='rgba8unorm',size=[width,height];
 let texture,stopped=false;
 try{
  ctx.configure({device,format,alphaMode:'opaque',usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.COPY_SRC|GPUTextureUsage.RENDER_ATTACHMENT});
  texture=device.createTexture({size:[width,height,capacity],format,usage:GPUTextureUsage.COPY_SRC|GPUTextureUsage.COPY_DST});
  device.lost.then(()=>{if(!stopped)onError(Error('Connessione alla GPU interrotta. Riapri l’anteprima.'))});
  device.onuncapturederror=e=>{if(!stopped)onError(Error(e.error.message))};
 }catch(e){device.destroy();throw e}
 return {name:'WebGPU',device,ctx,
  put(i,bytes){device.queue.writeTexture({texture,origin:[0,0,i]},bytes,{bytesPerRow:width*4},size)},
  show(i){
   const cmd=device.createCommandEncoder();
   cmd.copyTextureToTexture({texture,origin:[0,0,i]},{texture:ctx.getCurrentTexture()},size);
   device.queue.submit([cmd.finish()]);
  },
  close(){stopped=true;texture.destroy();ctx.unconfigure();device.destroy()}
 };
}
export async function makeProof({width,height,frames,fps}){
 const frameBytes=width*height*4;
 if(!Number.isSafeInteger(frames)||frames<1||!Number.isSafeInteger(frameBytes)||frameBytes<=0)throw Error('Dimensioni anteprima non valide.');
 const store=await temporaryFile(frameBytes*frames);
 let stopping=()=>false,written=0,closed=false,output,completed=false,error;
 // A short excerpt fits on a desktop adapter. Long loops always stream.
 const limit=navigator.gpu&&navigator.deviceMemory>=8&&frames*frameBytes<=512*MiB?512:192;
 const capacity=Math.min(frames,Math.max(3,Math.min(96,Math.floor(limit*MiB/frameBytes))));
 const slots=new Int32Array(capacity).fill(-1);
 let reading=false,next=0,current=-1,file,raf=0,nextDue=0,paused=false;
 let count=0,start=0,last=0,shown=0,starves=0,longest=0;
 function check(){if(error)throw error;if(closed)throw new DOMException('Chiusa','AbortError')}
 function failed(e){if(!closed){error=e;api.onError?.(e)}}
 // One producer. A slot may be recycled only after its old frame was submitted.
 async function fill(){
  if(reading||closed||error)return;
  reading=true;
  try{
   while(!closed&&!stopping()&&next<=current+capacity){
    const frame=next%frames,index=next%capacity;
    if(slots[index]!==frame){
     const data=await file.slice(frame*frameBytes,(frame+1)*frameBytes).arrayBuffer();
     if(closed||stopping())return;
     if(data.byteLength!==frameBytes)throw Error('Lettura del fotogramma incompleta.');
     output.put(index,data);
     slots[index]=frame;
    }
    next++;
   }
  }catch(e){failed(e)}finally{reading=false}
 }
 function step(time){
  if(closed||error)return;
  raf=requestAnimationFrame(step);
  if(paused||document.hidden){last=nextDue=start=count=0;return}
  if(nextDue&&time<nextDue-2.5)return;
  if(current+1>=next){starves++;return}
  try{
   current++;output.show(current%capacity);shown++;
   if(last)longest=Math.max(longest,time-last);
   last=time;
   const interval=1000/fps;
   nextDue=(nextDue&&time-nextDue<interval?nextDue:time)+interval;
   if(!start)start=time;
   else count++;
   if(time-start>=990){api.onRate?.({fps:count*1000/(time-start),shown,starves,longest,frame:current%frames});start=time;count=0}
   fill();
  }catch(e){cancelAnimationFrame(raf);failed(e)}
 }
 const api={
  abort(){error=new DOMException('Interrotta','AbortError')},
  async frameFrom(canvas,index,pixels){
   check();
   if(index!==written||index>=frames||canvas.width!==width||canvas.height!==height)throw Error('Ordine o dimensione dei fotogrammi non coerenti.');
   const bytes=pixels();
   if(bytes.byteLength!==frameBytes)throw Error('Fotogramma incompleto.');
   await store.writer.write(bytes);check();written++;
  },
  async prepare(canvas,cancelled=()=>false){
   check();if(written!==frames)throw Error('Anteprima incompleta.');
   await store.writer.close();completed=true;file=await store.file.getFile();
   check();if(file.size!==frames*frameBytes)throw Error('File temporaneo incompleto.');
   stopping=cancelled;canvas.width=width;canvas.height=height;
   output=await display(canvas,width,height,capacity,failed);if(closed){output.close();check()}
   await fill();await output.device?.queue.onSubmittedWorkDone();check();if(cancelled())throw new DOMException('Interrotta','AbortError');return output;
  },
  stop(){
   cancelAnimationFrame(raf);raf=0;paused=true;stopping=()=>true;
   output?.close();output=null;
  },
  async read(index){
   check();
   if(!file||!Number.isInteger(index)||index<0||index>=frames)throw Error('Fotogramma non disponibile.');
   const bytes=new Uint8Array(await file.slice(index*frameBytes,(index+1)*frameBytes).arrayBuffer());
   if(bytes.byteLength!==frameBytes)throw Error('Lettura del fotogramma incompleta.');
   return bytes;
  },
  play(){check();if(!raf)raf=requestAnimationFrame(step)},
  toggle(){return paused=!paused},
  async dispose(){
   if(closed)return;
   closed=true;api.stop();file=null;
   if(!completed)await store.writer.abort().catch(()=>{});
   await store.remove();
  }
 };
 return api;
}
export async function viewProof(session,{width,height,frames,fps,total},cancelled){
 const dialog=document.createElement('dialog');
 dialog.className='loop-proof';
 dialog.innerHTML='<section><canvas aria-label="Anteprima video senza compressione"></canvas><div><button class="quiet" type="button">Pausa</button><output></output><button class="quiet" type="button">Schermo intero</button><button type="button" class="outline" data-encode></button><button class="outline" type="button">Chiudi</button></div></section>';
 const screen=dialog.firstElementChild;
 const [pause,full,encode,close]=dialog.querySelectorAll('button'),status=dialog.querySelector('output');
 document.body.append(dialog);
 try{
  const output=await session.prepare(dialog.querySelector('canvas'),cancelled);
  const label=width+' × '+height+' · '+(frames===total?'Loop':frames===fps?'Primo secondo':'Primi '+(frames/fps).toLocaleString('it-IT')+' s')+' · '+output.name;
  status.textContent=label;
  session.onRate=rate=>status.textContent=label+' · '+Math.round(rate.fps)+' fps';
  pause.onclick=()=>pause.textContent=session.toggle()?'Riproduci':'Pausa';
  full.hidden=!document.fullscreenEnabled;
  full.onclick=async()=>{try{if(document.fullscreenElement===screen)await document.exitFullscreen();else await screen.requestFullscreen()}catch{status.textContent='Schermo intero non disponibile'}};
  dialog.onfullscreenchange=()=>full.textContent=document.fullscreenElement===screen?'Riduci':'Schermo intero';
  encode.textContent=(frames===total?'Salva loop MP4':'Salva estratto MP4')+' · '+(frames/fps).toLocaleString('it-IT')+' s';
  encode.onclick=()=>dialog.close('encode');
  close.onclick=()=>dialog.close();
  dialog.onkeydown=e=>{e.stopPropagation();if(e.code==='Space'){e.preventDefault();if(!e.repeat)pause.click()}};
  await new Promise((resolve,reject)=>{
   session.onError=reject;dialog.onclose=resolve;dialog.showModal();session.play();
  });
  return dialog.returnValue==='encode';
 }finally{session.stop();dialog.remove()}
}