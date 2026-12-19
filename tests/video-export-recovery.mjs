// Node only. Exercise the real session, worker, MP4 muxer and software encoder.
// Simulate WebCodecs drivers that report support but reject a frame at flush.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {VideoExportSession} from '../video-export.js?v=8ebd98b0900c';

const studio=new URL('../',import.meta.url);
const canvas={width:64,height:64};
let liveFrames=0;
class Frame{
 constructor(source,opts){
  this.codedWidth=opts.codedWidth??source.width;
  this.codedHeight=opts.codedHeight??source.height;
  this.source=opts.format??'canvas';
  this.timestamp=opts.timestamp;
  this.duration=opts.duration;
  liveFrames++;
 }
 close(){if(!this.closed)liveFrames--;this.closed=true;}
}
class Chunk{
 constructor({timestamp,duration}){Object.assign(this,{timestamp,duration,type:'key',byteLength:5});}
 copyTo(dest){dest.set([0,0,0,1,101]);}
}
class TestWorker{
 constructor(){
  const worker=this;
  this.inputs=[];this.opens=0;this.transfers=0;this.flushes=0;
  class Encoder{
   static async isConfigSupported(config){return {supported:true,config};}
   constructor(callbacks){this.callbacks=callbacks;this.frames=[];worker.opens++;}
   configure(){}
   close(){this.frames.length=0;}
   encode(frame){
    worker.inputs.push([frame.source,frame.timestamp]);
    this.frames.push(new Chunk(frame));
    if(worker.fail==='both'||worker.fail===frame.source||worker.fail==='later'&&frame.timestamp>0)this.reject=true;
   }
   async flush(){
    worker.flushes++;
    if(worker.fail==='earlyAbort'&&worker.opens===1){
     const stale=this.frames[0];
     worker.notifyStale=()=>{
      this.callbacks.output(stale,{decoderConfig:{description:new Uint8Array([1,66,0,40])}});
      this.callbacks.error(new DOMException('Late codec error','EncodingError'));
     };
     throw new DOMException('Flush aborted before error callback','AbortError');
    }
    if(this.reject){
     this.callbacks.error(new DOMException('Unexpected frame format.','EncodingError'));
     throw new DOMException('Flush aborted','AbortError');
    }
    for(const frame of this.frames.splice(0)){
     this.callbacks.output(frame,{decoderConfig:{description:new Uint8Array([1,66,0,40])}});
    }
   }
  }
  const context=vm.createContext({console,location:{href:'https://localhost/encoder-worker.js'},navigator:{},
   Uint8Array,Blob,performance,TextDecoder,TextEncoder,setTimeout,clearTimeout,btoa,atob,URL,DOMException,
   VideoFrame:Frame,VideoEncoder:Encoder,EncodedVideoChunk:Chunk});
  context.self=context;
  // Give both muxers the same MP4 creation timestamp for byte comparison.
  vm.runInContext('Date.now=()=>1750000000000',context);
  context.importScripts=f=>vm.runInContext(readFileSync(new URL(f,studio),'utf8'),context,{filename:f});
  context.postMessage=data=>this.onmessage({data});
  context.importScripts('encoder-worker.js');
  this.context=context;
 }
 postMessage(data,transfer){
  if(data.videoFrame){
   this.transfers++;
   if(this.fail==='transfer')throw new DOMException('Cannot transfer','DataCloneError');
   data.videoFrame=new Frame(canvas,data.videoFrame);
  }else if(data.pixels)data=structuredClone(data,{transfer});
  this.context.onmessage({data});
 }
 terminate(){}
}
globalThis.VideoFrame=Frame;
globalThis.Worker=TestWorker;
const pixels=(i=0)=>new Uint8Array(canvas.width*canvas.height*4).fill(40+(i*7)%180);
async function run(fail,frames,backend,reads,opens,{raw=false,forceSoftware=false}={}){
 const session=new VideoExportSession(),worker=session.worker;
 worker.fail=fail;
 let count=0;
 try{
  await session.init({...canvas,fps:30,totalFrames:frames,memoryOnly:true,forceSoftware});
  for(let i=0;i<frames;i++){
   const reply=raw?await session.frame(pixels(i)):await session.frameFrom(canvas,i,()=>{count++;return pixels(i)});
   assert.equal(reply.frames,i+1);
   assert.equal(liveFrames,0);
   assert.equal(session.backend,backend);
  }
  const {blob,stats}=await session.finish();
  assert.equal(stats.frames,frames);
  assert.equal(stats.encodedFrames,frames);
  assert.equal(stats.backend,backend);
  assert.equal(count,reads);
  assert.equal(worker.opens,opens);
  assert.equal(await blob.slice(4,8).text(),'ftyp');
  if(backend==='software')assert.equal(stats.softwareSegments,Math.ceil(frames/30));
  if(fail==='transfer')assert.equal(worker.transfers,1);
  if(fail==='canvas'){
   assert.deepEqual(worker.inputs,[['canvas',0],...Array.from({length:frames},(_,i)=>['RGBA',Math.round(i*1e6/30)])]);
  }
  if(!fail&&!forceSoftware){
   assert.equal(count,0);
   assert(worker.flushes<frames,'The fast path must not flush on every frame');
  }
  return Buffer.from(await blob.arrayBuffer());
 }finally{session.dispose();}
}
await run(null,16,'native',0,1);
await run('canvas',11,'native',11,2);
await run('transfer',6,'native',6,1);
const fallback=await run('both',32,'software',32,2);
await run('RGBA',3,'software',0,1,{raw:true});
const direct=await run(null,32,'software',32,0,{forceSoftware:true});
assert.deepEqual(fallback,direct,'The retry must preserve every source frame in order');
await assert.rejects(run('later',10,'native',0,1),/Unexpected frame format/);
const session=new VideoExportSession(),worker=session.worker;
await session.init({...canvas,fps:30,totalFrames:1,memoryOnly:true});
const noReadback=()=>assert.fail('Unexpected pixel readback');
await session.frameFrom(canvas,0,noReadback);
await assert.rejects(session.frameFrom(canvas,1,noReadback),/più fotogrammi/);
assert.equal(worker.opens,1);
assert.equal(liveFrames,0);
session.abort();
assert.equal(session.pending.size,0);
const disk=new VideoExportSession();
await disk.init({...canvas,fps:30,totalFrames:1,memoryOnly:true});
vm.runInContext("muxer.addVideoChunk=()=>{throw new DOMException('Disk full','QuotaExceededError')}",disk.worker.context);
await assert.rejects(disk.frameFrom(canvas,0,noReadback),/Spazio temporaneo/);
assert.equal(disk.worker.opens,1);
disk.dispose();
const cancelled=new VideoExportSession();
await cancelled.init({...canvas,fps:30,totalFrames:1,memoryOnly:true});
const inFlight=cancelled.frameFrom(canvas,0,noReadback);
const releaseWorkerFrames=vm.runInContext('pending',cancelled.worker.context);
cancelled.abort();
await assert.rejects(inFlight,{name:'AbortError'});
await releaseWorkerFrames;
assert.equal(cancelled.pending.size,0);
assert.equal(liveFrames,0);

// Keep the first frame reserved during the two-message retry. A rejected
// concurrent call must not consume the next timestamp or detach its buffer.
const ordered=new VideoExportSession(),codec=ordered.worker;
codec.fail='earlyAbort';
await ordered.init({...canvas,fps:60,totalFrames:3,memoryOnly:true});
const first=ordered.frameFrom(canvas,0,()=>pixels(0)),next=pixels(1);
const expectBusy=promise=>assert.rejects(promise,{name:'InvalidStateError'});
await Promise.all([
 expectBusy(ordered.frame(next)),expectBusy(ordered.frameFrom(canvas,1,noReadback)),
 expectBusy(ordered.finish()),expectBusy(ordered.init({...canvas,fps:60,totalFrames:3})),
 first
]);
assert.equal(next.byteLength,canvas.width*canvas.height*4);
assert.equal(codec.opens,2);
assert.equal(liveFrames,0);
codec.notifyStale();
await expectBusy(ordered.frameFrom(canvas,0,noReadback));
await expectBusy(ordered.frameFrom(canvas,2,noReadback));
await ordered.frame(next);
await ordered.frameFrom(canvas,2,()=>pixels(2));
assert.deepEqual(codec.inputs,[['canvas',0],['RGBA',0],['RGBA',16667],['RGBA',33333]]);
const orderedResult=await ordered.finish();
assert.equal(orderedResult.stats.encodedFrames,3);
assert.equal(orderedResult.stats.backend,'native');
await expectBusy(ordered.frameFrom(canvas,3,noReadback));
ordered.dispose();

// Cancellation can occur after the worker requests pixels but before the
// renderer resumes. No canvas reads or stale requests should follow.
const abortRetry=new VideoExportSession(),retryWorker=abortRetry.worker;
retryWorker.fail='canvas';
await abortRetry.init({...canvas,fps:30,totalFrames:1,memoryOnly:true});
retryWorker.context.postMessage=data=>{
 retryWorker.onmessage({data});
 if(data.needsPixels)abortRetry.abort();
};
await assert.rejects(abortRetry.frameFrom(canvas,0,noReadback),{name:'AbortError'});
assert.equal(abortRetry.pending.size,0);
assert.equal(liveFrames,0);

// Model partial OPFS writes and file locks, including both abandoned versions
// of the destination before a software retry. No files are put on disk.
const files=new Map();
let opens=0,closes=0,removals=0;
const opfs={
 async getDirectory(){return this;},
 async getDirectoryHandle(){return this;},
 async *entries(){},
 async getFileHandle(name){
  assert(!files.has(name));
  const bytes=new Uint8Array(1024*1024);
  const file={closed:false,length:0};
  files.set(name,file);opens++;
  return {
   async getFile(){assert(file.closed);return new Blob([bytes.subarray(0,file.length)],{type:'video/mp4'});},
   async createSyncAccessHandle(){
    return {
     truncate(n){assert(!file.closed);file.length=n;},
     write(data,{at}){assert(!file.closed);const n=Math.min(300,data.length);bytes.set(data.subarray(0,n),at);return n;},
     flush(){assert(!file.closed);},
     close(){assert(!file.closed);file.closed=true;closes++;}
    };
   }
  };
 },
 async removeEntry(name){assert(files.get(name)?.closed);files.delete(name);removals++;}
};
Object.defineProperty(navigator,'storage',{value:opfs,configurable:true});
for(const fps of [30,60])for(const count of [1,fps,fps+1,2*fps+9]){
 let expected;
 for(const forceSoftware of [true,false]){
  const trial=new VideoExportSession();
  trial.worker.context.navigator.storage=opfs;
  trial.worker.fail='both';
  await trial.init({...canvas,fps,totalFrames:count,forceSoftware});
  for(let i=0;i<count;i++)await trial.frameFrom(canvas,i,()=>pixels(i));
  const result=await trial.finish();
  assert.equal(result.stats.storage,'disk');
  assert.equal(result.stats.encodedFrames,count);
  trial.dispose();
  assert.equal(files.size,1,'MP4 removed before download');
  const bytes=Buffer.from(await result.blob.arrayBuffer());
  if(!expected)expected=bytes;else assert.deepEqual(bytes,expected);
  await result.release();
  assert.equal(files.size,0);
  assert.equal(liveFrames,0);
 }
}
delete navigator.storage;
assert.equal(opens,32);
assert.equal(opens,closes);assert.equal(opens,removals);
console.log('OK · Native MP4, canvas retry, transfer failure, identical software H.264, frame ordering, stale callbacks, quota, cancellation, 32 OPFS handles closed');
