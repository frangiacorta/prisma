import {makeMusicNet} from './music-net.js?v=718f362643c8';
import {TimbreWindow} from './music-timbre.js?v=718f362643c8';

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
  windowed=new TimbreWindow(data.scope);
 }
 latest=data;
 const infer=await load;
 if(data!==latest)return;
 if(!infer){self.postMessage({unavailable:true});return;}
 const s=infer(data.patch);
 const result=windowed.push(s,data.patch,data.t);
 if(!result)return;
 const {id,family,confidence,tempo,lock,energy,vocal,age,clock,transition}=result;
 const anchor=Number.isFinite(age)?data.t-age:undefined;
 self.postMessage({revision,t:data.t,voice:{scope:data.scope,id,family,confidence,tempo,lock,energy,vocal,anchor,clock,transition}});
};
