// One listener for both Flow decks. The render loop never waits for the model.
// No source names, audio or analysis results are sent over the network.
let worker,disabled=false,active=false,revision=0,source=null,answer=null,quietAt;
function stop(){
 worker?.terminate();worker=null;source=null;answer=null;revision++;quietAt=undefined;
}
export function listenForStyle(on){
 if(active===on)return;
 active=on;
 stop();disabled=false;
}
export function forgetStyle(owner){
 if(owner===source)stop();
}
export function analyzeTimbre(owner,p,voice=false){
 const patch=p?.patch;
 if(patch)delete p.patch;
 if((!active&&!voice)||disabled||!p||typeof Worker==='undefined')return;
 if(owner!==source){stop();source=owner;}
 if(p.levels[0]<=.002){
  quietAt??=p.t;
  if(p.t-quietAt>.8){answer=null;revision++;quietAt=Infinity;}
  return;
 }
 quietAt=undefined;
 if(!patch)return;
 if(!worker){
  const failed=()=>{disabled=true;stop();};
  try{
   worker=new Worker(new URL('./music-worker.js?v=37b179e67bde',import.meta.url),{type:'module'});
   const current=worker;
   worker.onerror=()=>{if(current===worker)failed();};
   worker.onmessage=({data})=>{
    if(current!==worker)return;
    if(data.unavailable){failed();return;}
    if(data.revision===revision)answer=data;
   };
  }catch{failed();return;}
 }
 worker.postMessage({revision,scope:typeof active==='string'?active:'auto',patch,t:p.t},[patch.buffer]);
}
export function styleAt(owner,packet){
 if(source===owner&&packet&&answer&&Math.abs(packet.t-answer.t)<2.6)return answer.voice;
}
