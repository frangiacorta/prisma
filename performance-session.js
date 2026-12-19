import {collectEcho,echoIndex} from './performance-echo.js?v=718f362643c8';
import {openTake} from './performance-take.js?v=718f362643c8';

// Independent compressed blocks allow a cold seek without decoding the set
// from its beginning. Only rendered echo textures, never the audio track, can precede playback.
const magic='PRISMA-SET-1',bytes=new TextEncoder();
const invalid=()=>new Error('Set A/B incompleto o non valido.');
async function readBlock(blob){
 const reader=blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const decoder=new TextDecoder();let size=0,text='';
 for(;;){
  const {done,value}=await reader.read();
  if(done)break;
  size+=value.length;
  if(size>64*1024*1024){await reader.cancel();throw invalid();}
  text+=decoder.decode(value,{stream:true});
 }
 return JSON.parse(text+decoder.decode());
}
export class SessionRecorder{
 blocks=[];queue=[];pending=new Set();error=null;stopped=false;
 constructor(ratio){this.ratio=ratio;}
 prime(decks,mixer){
  if(this.start!==undefined||this.echoTask||this.stopped)return;
  try{this.echoTask=collectEcho(decks,mixer).catch(e=>{this.error=e;});}
  catch(e){this.error=e;}
 }
 push(frame){
  if(this.stopped||this.error)return;
  this.start??=frame.time;
  if(this.queue.length&&(this.queue.length>=72||frame.time-this.queue[0].time>2))this.flush();
  this.queue.push(frame);
 }
 flush(){
  if(!this.queue.length)return;
  const rows=this.queue;this.queue=[];
  const block={at:rows[0].time-this.start,count:rows.length};
  this.blocks.push(block);
  const task=this.encode(rows,block).catch(e=>{this.error=e}).finally(()=>this.pending.delete(task));
  this.pending.add(task);
 }
 async encode(rows,block){
  const start=rows[0].time,bases={};
  function compact(row){
   if(!row)return null;
   const {base,phase,diff,playing}=row;
   bases[base.id]??={name:base.name,ratio:base.ratio,state:base.state};
   return {id:base.id,phase,diff,playing,image:row.image};
  }
  const frames=rows.map(({time,A,B,...other})=>({at:time-start,A:compact(A),B:compact(B),...other}));
  const buffer=bytes.encode(JSON.stringify({prismaPerformance:1,ratio:this.ratio,start,bases,frames}));
  if(buffer.byteLength>64*1024*1024)throw Error('Il blocco del set supera 64 MB.');
  block.data=await new Response(new Blob([buffer]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
 }
 async finish(){
  this.stopped=true;this.flush();await Promise.all(this.pending);
  const echoes=(await this.echoTask)||[];
  if(this.error)throw this.error;
  if(!this.blocks.length)throw Error('Nessun fotogramma registrato.');
  const index=bytes.encode(JSON.stringify({ratio:this.ratio,echoes:echoes.map(x=>[x.id,x.w,x.h,x.bytes,x.data.size]),blocks:this.blocks.map(b=>[b.at,b.count,b.data.size])}));
  const length=new DataView(new ArrayBuffer(4));length.setUint32(0,index.length,true);
  return new Blob([magic,length,index,...this.blocks.map(b=>b.data),...echoes.map(x=>x.data)],{type:'application/octet-stream'});
 }
}

export async function openSession(file){
 const prefix=magic.length+4;
 if(file.size<prefix||await file.slice(0,magic.length).text()!==magic)throw invalid();
 const n=new DataView(await file.slice(magic.length,prefix).arrayBuffer()).getUint32(0,true);
 if(n>8*1024*1024||prefix+n>=file.size)throw invalid();
 const {ratio,blocks,echoes=[]}=JSON.parse(await file.slice(prefix,prefix+n).text());
 if(!Number.isFinite(ratio)||ratio<.1||ratio>10||!Array.isArray(blocks)||!blocks.length||blocks.length>100000)throw invalid();
 let offset=prefix+n,count=0,time=-1;
 const table=blocks.map(([at,num,size])=>{
  if(!Number.isFinite(at)||at<0||at<=time||!Number.isInteger(num)||num<1||num>72||
     !Number.isInteger(size)||size<=0||size>67108864)throw invalid();
  const part={at,num,offset,size,first:count};
  count+=num;offset+=size;time=at;return part;
 });
 if(table[0].at!==0)throw invalid();
 const echo=echoIndex(echoes,file,offset);
 const cache=new Map();
 async function load(k){
  if(cache.has(k))return cache.get(k);
  const b=table[k];
  const promise=readBlock(file.slice(b.offset,b.offset+b.size)).then(data=>{
   const take=openTake(data,true);
   if(take.ratio!==ratio||take.frames.length!==b.num||take.frames[0].at!==0||
      take.duration+b.at>=(table[k+1]?.at??Infinity))throw invalid();
   return take;
  });
  cache.set(k,promise);
  if(cache.size>3)cache.delete(cache.keys().next().value);
  return promise;
 }
 const last=await load(table.length-1);
 return {ratio,count,echo,duration:time+last.duration,async at(index){
  if(!Number.isInteger(index)||index<0||index>=count)throw invalid();
  let lo=0,hi=table.length;
  while(lo+1<hi){const mid=(lo+hi)>>1;if(table[mid].first<=index)lo=mid;else hi=mid;}
  const block=table[lo],take=await load(lo),i=index-block.first;
  if(i>=block.num-5&&lo+1<table.length)void load(lo+1).catch(()=>{});
  return {take,i,time:block.at+take.frames[i].at};
 }};
}
