// Numeric controller inputs only. No audio devices, playback or GL.
import assert from 'node:assert/strict';
import {FlowMusic} from '../flow-music.js?v=bc5108ad1e9b';
import {flowScene} from '../playground-flow.js?v=bc5108ad1e9b';
import {normalizeFlow} from '../flow-model.js?v=bc5108ad1e9b';
import {musicScene,normalizeMusic} from '../pc-music.js?v=bc5108ad1e9b';
import {stepLinks} from '../music-matrix.js?v=bc5108ad1e9b';

const settings=normalizeMusic();
const config=normalizeFlow({enabled:true,mood:'organic',seed:1237,intensity:.8});
const source=flowScene(config),dt=1/30;
const contour=[.94,.37,.45,.34,.81,.39,.68,.26,.88,.53,.42,.49,.84,.29,.45,.27];
function frame(i,style='dance'){
 const t=i/15,n=Math.floor(t),phase=t-n,beat=contour[n%16],kick=beat*Math.exp(-phase*9);
 const high=Math.exp(-((phase+.5)%1)*13),swing=.5-.5*Math.cos(phase*2*Math.PI);
 const pulse={signal:true,active:true,epoch:1,phase,bpm:120,hit:n*.5,all:.34+.58*kick,
  high:.23+.63*high,mid:.38+.27*swing,low:.26+.69*kick,kick,snare:n%2?kick:0,
  hat:high,accent:kick,offbeat:high,swing,brightness:.32+.4*high,space:.68-.28*swing,
  onset:kick,density:.61,rise:(t%16)/16,drop:0,links:[]};
 if(style==='pad')Object.assign(pulse,{bpm:0,hit:-2,phase:0,all:.7,high:.35,mid:.63,low:.51,kick:0,snare:0,hat:0,
  accent:0,offbeat:0,swing:0,brightness:.33,space:.44,onset:0,density:.7,rise:0});
 return pulse;
}
function session(role='normal',energy=.61,style='dance',length=192){
 const model=new FlowMusic(),act={role,energy,motif:.43,progress:.38,direction:1};
 const recipe={...source.score.recipe,act};
 const deck={state:source.state,score:{recipe}},other={state:source.state,score:{recipe}};
 const times=[],rates=[];
 for(let i=0;i<length*15;i++){
  const p=frame(i,style);
  const a=model.sample(deck,'A',p,dt,config,settings,recipe);
  const b=model.sample(other,'B',p,dt,config,settings,recipe);
  const data={};
  a.links.forEach(({row,depth},j)=>{
   assert.equal(depth,b.links[j].depth);
   const v=depth/row.amount*100;
   assert.ok(Number.isFinite(v)&&Math.abs(v)<=1.00001);
   if(v<0)assert.ok(row.reversible&&-v<=row.reverseRoom+.00001);
   data[row.role]=v;
  });
  assert.ok(a.rate>=1&&a.rate<1.84);
  times.push(data);rates.push(a.rate);
 }
 return {times,rates,model,deck,recipe};
}
const mean=list=>list.reduce((sum,n)=>sum+n,0)/list.length;
const magnitude=frames=>mean(frames.map(data=>mean(Object.values(data).map(Math.abs))));
const maxDelta=list=>Math.max(...list.slice(1).map((v,i)=>Math.abs(v-list[i])));
const {times,rates,model,deck,recipe}=session();
const crest=session('crest',.94,'dance',48),start=session('open',.17,'dance',48);
const quiet=session('release',.18,'pad',48);
assert.equal(model.beats,191);assert.equal(model.beat,15);
assert.ok(maxDelta(rates)<.22);
const sections=Array.from({length:11},(_,n)=>times.slice((n+1)*240,(n+2)*240));
const varied=new Set(sections.map(chunk=>Object.keys(chunk[0]).map(k=>mean(chunk.map(s=>Math.abs(s[k]))).toFixed(2)).join('-')));
assert.equal(varied.size,sections.length);
const peakByRole=Object.fromEntries(Object.keys(times[0]).map(k=>[k,Math.max(...times.map(s=>Math.abs(s[k])))]));
assert.ok(Object.values(peakByRole).filter(v=>v>.16).length>=6);
assert.ok(magnitude(crest.times)>magnitude(start.times)*1.4);
assert.ok(maxDelta(quiet.rates.slice(-180))<.003);
const signal=times.at(-1),silent={active:false,signal:false,epoch:1,links:[]};
const initial=model.beats;
let tail;
for(let i=0;i<360;i++)tail=model.sample(deck,'A',{...silent},dt,config,settings,recipe);
assert.equal(model.beats,initial);assert.equal(tail.rate,1);assert.ok(!tail.active);
assert.equal(musicScene(deck.state,tail,false,'A'),deck.state);
// Isolate the response to a return even when this particular score assigns
// its last row to a crescendo instead.
model.state(deck,'A',config,settings,recipe).rows.at(-1).source='drop';
const reprise=model.sample(deck,'A',frame(0),dt,config,settings,recipe);assert.ok(model.dynamics.reentry>.68);
const reply=reprise.links.find(x=>x.row.source==='drop');
assert.ok(reply&&Math.abs(reply.depth)>.00001);
const peak=model.dynamics.impact;
for(let i=0;i<90;i++)model.sample(deck,'A',frame(0),dt,config,settings,recipe);
assert.ok(model.dynamics.impact<peak*.6,'A sustained input should not keep striking as hard as the attack');
const position=model.position;
model.sample(deck,'A',frame(30,'pad'),dt,config,settings,recipe);
assert.ok(Math.abs(position-model.position)<.2);
const floating=model.position;
model.sample(deck,'A',frame(23),dt,config,settings,recipe);
assert.ok(Math.abs(model.position-floating)<1e-8);
const key=Object.keys(signal)[0];
const manual=normalizeMusic({links:[{source:'kick',target:'rotateX',amount:-25,deck:'A'}]});
const p=frame(0);p.links=stepLinks(manual.links,p,dt*1000);
const blended=model.sample(deck,'A',p,dt,config,manual,recipe);
assert.equal(blended.links.at(-1),p.links[0]);
assert.ok(blended.links.some(x=>x.row.role===key));
const reset=model.sample(deck,'A',{...silent,epoch:2},dt,config,settings,recipe);
assert.ok(!reset.active);assert.equal(model.beats,0);assert.equal(model.dynamics.reentry,0);
assert.equal(model.sample(deck,'A',null,dt,config,settings),null);
console.log({uniqueSections:varied.size,opening:magnitude(start.times),crest:magnitude(crest.times),
 maximumRateStep:maxDelta(rates),peakByRole});
