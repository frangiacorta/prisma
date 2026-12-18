// Recording may start halfway through an echo. Capture the *result* of
// the feedback pass visible at that instant, never earlier scene states.
// The read is queued once, on a separate pack buffer. No device input.
import {canvasColorFormat} from './playground-deck-buffer.js?v=c90d562441ee';
const invalid=()=>new Error('Memoria delle scie incompleta.');
async function capture(g,texture,w,h,floating){
 const fb=g.createFramebuffer(),buf=g.createBuffer();
 const read=g.getParameter(g.READ_FRAMEBUFFER_BINDING),pack=g.getParameter(g.PIXEL_PACK_BUFFER_BINDING);
 let fence,Type;
 try{
  g.bindFramebuffer(g.READ_FRAMEBUFFER,fb);
  g.framebufferTexture2D(g.READ_FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,texture,0);
  if(g.checkFramebufferStatus(g.READ_FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw invalid();
  const half=floating&&g.getParameter(g.IMPLEMENTATION_COLOR_READ_TYPE)===g.HALF_FLOAT;
  Type=half?Uint16Array:floating?Float32Array:Uint8Array;
  g.bindBuffer(g.PIXEL_PACK_BUFFER,buf);
  g.bufferData(g.PIXEL_PACK_BUFFER,w*h*4*Type.BYTES_PER_ELEMENT,g.STREAM_READ);
  g.readPixels(0,0,w,h,g.RGBA,half?g.HALF_FLOAT:floating?g.FLOAT:g.UNSIGNED_BYTE,0);
  fence=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!fence)throw invalid();
 }finally{
  g.bindBuffer(g.PIXEL_PACK_BUFFER,pack);
  g.bindFramebuffer(g.READ_FRAMEBUFFER,read);g.deleteFramebuffer(fb);
  if(!fence)g.deleteBuffer(buf);
 }
 return (async()=>{
  let src;
  try{
   const deadline=performance.now()+30000;
   for(;;){
    await new Promise(resolve=>setTimeout(resolve,22));
    const status=g.clientWaitSync(fence,0,0);
    if(status===g.WAIT_FAILED||g.isContextLost())throw invalid();
    if(status!==g.TIMEOUT_EXPIRED)break;
    if(performance.now()>deadline)throw invalid();
   }
   src=new Type(w*h*4);
   const prior=g.getParameter(g.PIXEL_PACK_BUFFER_BINDING);
   g.bindBuffer(g.PIXEL_PACK_BUFFER,buf);
   try{g.getBufferSubData(g.PIXEL_PACK_BUFFER,0,src);}
   finally{g.bindBuffer(g.PIXEL_PACK_BUFFER,prior);}
  }finally{g.deleteSync(fence);g.deleteBuffer(buf);}
  const raw=Type===Float32Array&&typeof Float16Array==='function'?new Float16Array(src):src;
  const data=await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
  return {w,h,bytes:raw.BYTES_PER_ELEMENT,data};
 })();
}
export function collectEcho(decks,mixer){
 const jobs=[];
 for(const id of ['A','B','mix']){
  const d=decks[id],pass=(id==='mix'?mixer.effects:d?.renderer)?.feedbackFinishing;
  if(!pass?.previous||pass.phase===undefined)continue;
  const image=d?.presentedImage||d?.lastImage;
  if(image&&(pass.width!==image.w||pass.height!==image.h))continue;
  const {gl:g,width:w,height:h}=pass;
  // The GPU may have drawn one more image than the mixer presented.
  // Its other ping-pong texture still holds the image now on air.
  const behind=!!d?.presentedImage&&d.lastImage?.n>d.presentedImage.n;
  for(const print of [false,true]){
   const tex=print?(behind?pass.printNext:pass.printPrevious):(behind?pass.next:pass.previous);
   if(!tex)continue;
   const floating=(print?pass.printFormat:canvasColorFormat(g))===g.RGBA16F;
   jobs.push(capture(g,tex,w,h,floating).then(item=>({...item,id:id+(print?'-print':'')})));
  }
 }
 return Promise.all(jobs);
}
export function echoIndex(items,file,offset){
 if(!Array.isArray(items)||items.length>6)throw invalid();
 const names=new Set(),parts=[];
 for(const row of items){
  if(!Array.isArray(row)||row.length!==5)throw invalid();
  const [id,w,h,b,size]=row;
  if(!['A','B','mix','A-print','B-print','mix-print'].includes(id)||names.has(id)||
   ![w,h,size].every(Number.isSafeInteger)||!([1,2,4].includes(b))||w<1||h<1||w>4096||h>4096||w*h>8392704||
   size<=0||size>4*w*h*b*1.01+256||offset+size>file.size)throw invalid();
  names.add(id);
  parts.push({id,w,h,b,blob:file.slice(offset,offset+size)});offset+=size;
 }
 if(offset!==file.size)throw invalid();
 let cached;
 async function load(){
  const result={};
  for(const {id,w,h,b,blob} of parts){
   const reader=blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
   const bytes=new Uint8Array(4*w*h*b);
   let pos=0;
   for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    if(pos+value.length>bytes.length){await reader.cancel();throw invalid();}
    bytes.set(value,pos);pos+=value.length;
   }
   if(pos!==bytes.length)throw invalid();
   const [key,kind]=id.split('-');
   const part=result[key]??={w,h};
   if(w!==part.w||h!==part.h)throw invalid();
   part[kind||'base']=b===2?new Uint16Array(bytes.buffer):b===4?new Float32Array(bytes.buffer):bytes;
  }
  for(const part of Object.values(result))if(!part.base)throw invalid();
  return result;
 }
 return parts.length?()=>cached??=load():null;
}
