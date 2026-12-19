// Dry control data, sampled directly in the same envelope follower as live
// music. These patterns contain no samples and never touch audio devices.
import {FlowMusic} from './flow-music.js?v=6a42f620a142';
import {normalizeFlow} from './flow-model.js?v=6a42f620a142';
export const rhythms=[['Battito',126],['Sincopi',94],['Onda',72]];
export function rhythmFrame(index,seconds){
 const bpm=rhythms[index][1],q=seconds*bpm/60,t=q%1,b=Math.floor(q)%16;
 const hit=(p,k)=>Math.exp(-k*p),wave=(p)=>.5-.5*Math.cos(p*Math.PI*2);
 const kick=index===0?hit(t,7):index===1?hit((q+.25)%2,6)*(b%4===0?.45:1):0;
 const snare=index===2?0:hit((q+1)%2,10);
 const hat=index===0?.46*hit((q+.5)%1,17):index===1?hit((q*2+.5)%1,8):0;
 const low=index===2?.18+.66*wave(q/8):kick*.86+.11;
 const mid=index===2?.11+.76*wave(q/6):index===1?.79*wave(q*2/3):.16+.26*snare;
 const high=index===2?.4*wave(q/3):Math.max(hat,snare*.72);
 const onset=Math.max(kick,snare,hat*.78),all=Math.min(1,(low+mid+high)*.61);
 return {active:true,signal:true,epoch:1,all,peak:Math.max(low,mid,high),low,mid,high,kick,snare,hat,onset,
  bassLine:low*(1-.64*kick),drums:onset,harmonic:mid*(1-.62*snare),cymbals:hat,
  voiced:index===1?.4*wave(q/5):0,harmony:index===2?wave(q/11):0,
  brightness:high*.8+mid*.15,texture:all*high,density:.3*all+.52*wave(q/8),
  accent:onset*(b%4===0?1:.64),swing:wave(t),offbeat:hit((t+.5)%1,11),
  rise:(q%8)/8,space:(1-onset)*mid,drop:index===2?0:hit(q%8,2),
  bpm,phase:t,links:[],routes:{},rate:1};
}
export function audition(state,pattern=0,mood='organic',deck='A',settings={strength:75,links:[]}){
 const flow=normalizeFlow({enabled:true,seed:state.seed||417,mood,intensity:.65,musicAuto:true});
 const music=new FlowMusic(),d={state},dt=60/rhythms[pattern][1]/12;
 let pulse;
 // Listen before sampling, so the classifier can replace unused inputs.
 const tick=[96,99,114][pattern];
 for(let i=0;i<=tick;i++)pulse=music.sample(d,deck,rhythmFrame(pattern,i*dt),dt,flow,settings);
 return pulse;
}
