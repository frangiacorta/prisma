import {shellKeys,shellVectors} from './phrase-shell.js?v=69a7898a0337';
import {normalizeCreation} from './creative-model.js?v=69a7898a0337';
import {presetDocument,uniqueDownloadName} from './preset-files.js?v=69a7898a0337';

// Store parameter samples only. No microphone, rendered frames or media
// buffers enter this history. A new deck starts a new compatible take.
function values(s,keys){
 const sample={};
 for(const k of keys)if(Number.isFinite(s[k]))sample[k]=s[k];
 const profile=shellVectors(s).flat();
 shellKeys.forEach((k,i)=>sample[k]=profile[i]);
 return sample;
}
export class LiveTake {
 frames=[];
 sample(time,deck){
  if(!deck?.lastScene)return;
  if(this.deck!==deck||time<this.frames.at(-1)?.time){
   this.frames=[];this.deck=deck;this.keys=Object.keys(deck.lastScene.motions||{});
  }
  if(this.frames.length&&time-this.frames.at(-1).time<.249)return;
  this.frames.push({time,data:values(deck.lastScene,this.keys)});
  while(this.frames.length>120||time-this.frames[0].time>30)this.frames.shift();
 }
 get seconds(){return this.frames.length>1?this.frames.at(-1).time-this.frames[0].time:0;}
 project(deck,ratio,history=false){
  if(!deck?.lastScene)throw Error('Attendi il primo fotogramma.');
  if(history&&(deck!==this.deck||this.seconds<2))throw Error('Servono almeno due secondi sullo stesso banco.');
  const raw=deck.lastScene;
  const s=normalizeCreation({...raw,...values(raw,[]),playground:null});
  let lines=0;
  if(history){
   const start=this.frames[0].time,length=this.seconds;
   s.duration=Math.max(2,Math.min(30,Math.round(length+.25)));
   s.keepMotionSpeed=false;s.motionPeriod=0;s.speed=1;
   for(const [key,track] of Object.entries(s.motions)){
    const base=s[key];
    if(!Number.isFinite(base)||s.controlLocks?.includes(key))continue;
    let changed=false;
    const points=[];
    for(const frame of this.frames){
     const x=frame.data[key];if(!Number.isFinite(x))continue;
     changed||=Math.abs(x-base)>1e-5;
     points.push({at:(frame.time-start)/(length+.25),offset:x-base,shape:'linear'});
    }
    if(!changed||points.length<2)continue;
    s.motions[key]={...track,enabled:true,mode:'points',clock:'loop',cycles:1,phase:0,direction:1,points};
    lines++;
   }
   if(!lines)throw Error('Nessuna variazione registrata. Muovi un controllo animabile.');
  }
  const name=(deck.name||'Prisma')+(history?' · '+s.duration+' s':' · Live');
  return {doc:presetDocument({name,ratio,state:s,phase:history?0:deck.lastPhase}),lines};
 }
 save(deck,ratio,history){
  const {doc,lines}=this.project(deck,ratio,history);
  const a=document.createElement('a');
  a.download=uniqueDownloadName(doc.name,'json');
  const url=URL.createObjectURL(new Blob([JSON.stringify(doc)],{type:'application/json'}));
  a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);
  return history?lines+' automazioni salvate':'Scena salvata';
 }
}

