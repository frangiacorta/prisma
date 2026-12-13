import {makeMusicNet} from './music-net.js?v=4ed434c8fbe4';
import {TimbreWindow} from './music-timbre.js?v=4ed434c8fbe4';

async function asset(path){
 const r=await fetch(new URL(path,import.meta.url));
 if(!r.ok)throw Error('Analisi timbro non disponibile');
 return r.arrayBuffer();
}
let windowed=new TimbreWindow(),revision,latest;
const load=Promise.all([asset('./vendor/yamnet/kernel-v1.wasm'),asset('./vendor/yamnet/music-v1.bin')])
 .then(args=>makeMusicNet(...args)).catch(()=>null);
self.onmessage=async({data})=>{
 if(revision!==data.revision){
  revision=data.revision;
  windowed=new TimbreWindow();
 }
 latest=data;
 const infer=await load;
 if(data!==latest)return;
 if(!infer){self.postMessage({unavailable:true});return;}
 const s=infer(data.patch);
 const result=windowed.push(s,data.patch);
 if(!result)return;
 const {id,family,confidence,tempo,lock,energy}=result;
 self.postMessage({revision,t:data.t,voice:{id,family,confidence,tempo,lock,energy}});
};
