// One in-flight raw frame, cancellable requests and temporary-file lifecycle.
export async function removeVideoTemporaryFile(name){
 if(!name||!navigator.storage?.getDirectory)return;
 for(const delay of [0,80,250,1000]){
  if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
  try{const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('prisma-video-exports');await dir.removeEntry(name);return;}catch(e){if(e.name==='NotFoundError')return;}
 }
}
export class VideoExportSession{
 constructor(){
  this.worker=new Worker(new URL('./encoder-worker.js?v=0ed022db8ea9',import.meta.url));this.pending=new Map();this.nextId=0;this.storageName=`video-${crypto.randomUUID()}.mp4`;this.finished=false;
  this.worker.onmessage=({data})=>{const entry=this.pending.get(data.id);if(!entry)return;clearTimeout(entry.timer);this.pending.delete(data.id);if(data.error)entry.reject(new Error(data.error));else entry.resolve(data);};
  this.worker.onerror=e=>this.fail(new Error(e.message||'La codifica del video si è interrotta.'));
  this.worker.onmessageerror=()=>this.fail(new Error('Il browser non riesce a trasferire il video.'));
 }
 request(message,transfer=[]){
  if(!this.worker)return Promise.reject(new DOMException('Esportazione interrotta','AbortError'));
  const id=++this.nextId;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>this.fail(new Error('La codifica non risponde. L’esportazione è stata interrotta; puoi riprovare.')),120000);this.pending.set(id,{resolve,reject,timer});try{this.worker.postMessage({...message,id},transfer)}catch(e){clearTimeout(timer);this.pending.delete(id);reject(e)}});
 }
 // The first frame can take two requests. Reserve its position through both,
 // rejecting overlap before a second buffer is detached or a canvas is read.
 async #exclusive(operation){
  if(!this.worker)throw new DOMException('Esportazione interrotta','AbortError');
  if(this.finished||this.busy)throw new DOMException('Attendi la risposta del codificatore prima di continuare.','InvalidStateError');
  this.busy=true;
  try{return await operation();}finally{this.busy=false;}
 }
 init(options){return this.#exclusive(async()=>{
  if(this.fps)throw new DOMException('Esportazione già avviata.','InvalidStateError');
  const result=await this.request({type:'init',...options,protocol:2,storageName:this.storageName});
  this.backend=result.stats?.backend;this.fps=options.fps;this.frames=0;this.pixelsOnly=false;return result;
 });}
 frame(pixels){return this.frameFrom(null,this.frames,()=>pixels);}
 frameFrom(canvas,index,readPixels){return this.#exclusive(async()=>{
  if(!this.fps||index!==this.frames)throw new DOMException('Fotogramma fuori sequenza.','InvalidStateError');
  let result;
  if(canvas&&this.backend==='native'&&!this.pixelsOnly&&typeof VideoFrame!=='undefined'){
   result=await this.#transfer(canvas,index);
   if(!result||result.needsPixels)this.pixelsOnly=true;
  }
  if(!result||result.needsPixels){
   if(!this.worker)throw new DOMException('Esportazione interrotta','AbortError');
   const pixels=readPixels();
   result=await this.request({type:'frame',pixels},[pixels.buffer]);
  }
  if(result.backend)this.backend=result.backend;
  this.frames++;
  return result;
 });}
 async #transfer(canvas,index){
  const timestamp=Math.round(index*1e6/this.fps),duration=Math.round((index+1)*1e6/this.fps)-timestamp;
  let videoFrame;
  try{videoFrame=new VideoFrame(canvas,{timestamp,duration,alpha:'discard'});}catch{return null;}
  try{
   return await this.request({type:'frame',videoFrame,allowPixelFallback:true},[videoFrame]);
  }catch(error){
   // A transfer failure leaves the worker untouched. All other errors (including
   // cancellation and disk failures) must propagate without rendering again.
   if(error.name!=='DataCloneError')throw error;
   return null;
  }finally{videoFrame.close();}
 }
 finish(){return this.#exclusive(async()=>{
  const result=await this.request({type:'finish'});this.finished=true;
  const storageName=result.storageName;return {...result,release:()=>removeVideoTemporaryFile(storageName)};
 });}
 fail(error){for(const entry of this.pending.values()){clearTimeout(entry.timer);entry.reject(error);}this.pending.clear();this.worker?.terminate();this.worker=null;if(!this.finished)void removeVideoTemporaryFile(this.storageName);}
 abort(){this.fail(new DOMException('Esportazione interrotta','AbortError'));}
 dispose(){this.fail(new DOMException('Esportazione terminata','AbortError'));}
}
