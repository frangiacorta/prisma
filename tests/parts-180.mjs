// No device, media download or system audio required.
import assert from 'node:assert/strict';
import {PulseMeter} from '../music-meter.js?v=d005e4a1d5ec';
import {FlowMusic} from '../flow-music.js?v=d005e4a1d5ec';
import {normalizeMusic,pulseFromPacket} from '../pc-music.js?v=d005e4a1d5ec';
import {newCreation} from '../creative-model.js?v=d005e4a1d5ec';
import {normalizeFlow} from '../flow-model.js?v=d005e4a1d5ec';
for(const rate of [16000,44100,48000]){
 const meter=new PulseMeter(rate),chan=new Float32Array(128);
 let hit=0,tail,packet;
 for(let j=0;j<rate*2;j+=128){
  for(let k=0;k<128;k++){
   const t=(j+k)/rate;
   chan[k]=t>1?0:.18*Math.sin(t*2*Math.PI*86)+.11*Math.sin(t*2*Math.PI*427)+
    (t>.58&&t<.613?.28*Math.cos(1.7*(j+k)**2):0);
  }
  packet=meter.block([chan])||packet;
  if(!packet)continue;
  const p=packet.parts;
  for(const x of Object.values(p))assert(Number.isFinite(x)&&x>=0&&x<=1);
  if(j/rate>.45&&j/rate<.56)assert(p.bassLine>.5&&p.harmonic>.38&&p.drums<.04);
  if(j/rate>.58&&j/rate<.66)hit=Math.max(hit,p.drums||0);
  tail=p;
 }
 assert(hit>.55);
 for(const key of ['bassLine','harmonic','drums','voiced','cymbals'])assert(tail[key]<.001);
 const off=pulseFromPacket(packet,0,500,40,null,1,false);
 assert.equal(off.voiced+off.harmonic+off.drums+off.bassLine,0);
}
const settings=normalizeMusic({links:[{source:'low',target:'waves',amount:42,deck:'both'}]});
const player=new FlowMusic(),d={state:newCreation()},flow=normalizeFlow({enabled:true,mode:'single',seed:42});
const dt=1/50;
let previous,redirects=0,drumSeen=false,bassSeen=false,maxJump=0;
for(let i=0;i<50*42;i++){
 const key=i<350?'mid':i<840?'drums':i<1390?'bassLine':'harmonic';
 const t=i*dt,signal=.51+.48*Math.cos(t*7.2);
 const p={active:true,signal:true,all:.5,density:.4,epoch:1,[key]:signal};
 const pulse=player.sample(d,'A',p,dt,flow,settings);
 const state=player.state(d,'A',flow,settings);
 assert(state.rows.every(r=>r.target!=='waves'));
 if(previous)for(let k=0;k<state.rows.length;k++){
  const row=state.rows[k],old=previous[k];
  if(row.target===old.row.target&&row.source!==old.row.source){
   redirects++;maxJump=Math.max(maxJump,Math.abs(old.value-pulse.links[k].value));
  }
 }
 if(key==='drums'&&state.rows.some(r=>r.source===key))drumSeen=true;
 if(key==='bassLine'&&state.rows.some(r=>r.source===key))bassSeen=true;
 previous=pulse.links;
}
assert(drumSeen&&bassSeen&&redirects>=2);
assert(maxJump<.16);
assert.equal(player.sample(d,'A',null,dt,flow,settings),null);
assert.equal(player.history.drums,undefined);
console.log({rates:3,redirects,maxJump});
