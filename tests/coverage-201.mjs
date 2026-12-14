import {existsSync,readdirSync,readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {readPreset} from '../preset-files.js';
import {selectionGroups} from '../scene-inspector.js';
import {journeyAt} from '../flow-journey.js';
import {normalizeFlow} from '../flow-model.js';
import {evolveScene} from '../flow-evolution.js';
import {directGesture,frameSubject,readVotes,recordVote,preferenceCost} from '../flow-preferences.js';

const dir=['../previews/','../local/prisma-online/previews/'].map(path=>new URL(path,import.meta.url)).find(v=>existsSync(v));
const scenes=readdirSync(dir).filter(v=>v.endsWith('.prisma.json'));
assert(scenes.length>=89);
const cam={history:[{ceiling:.81,fill:.18,clipped:0,contour:{cx:0,cy:0,sx:.32,sy:.98,ox:0,oy:.02}}]};
const vision=normalizeFlow({enabled:true,mode:'single',vision:true});
const pose=journeyAt(vision,13);
for(let i=0;i<24;i++)frameSubject(cam,vision,pose,.08);
assert(pose.framing.z<-.08&&pose.framing.y<0);
let count=0,min=Infinity,checked=0;
for(const file of scenes){
 const s=readPreset(readFileSync(new URL(file,dir),'utf8')).state;
 const old=JSON.stringify(s);
 for(let id=1;id<=13;id++){
  if(id===13&&!s.lights.length)continue;
  const groups=selectionGroups(s,id,s.lights[0]?.id),keys=groups.flatMap(g=>g.keys);
  assert(keys.length>1&&new Set(keys).size===keys.length,file+' '+id);
  checked++;
 }
 const f=normalizeFlow({enabled:true,mode:'single',vision:true,seed:12340+count});
 const recipe={medium:'surface',topology:'fold',movement:'drift',distance:'wide',contour:'compact',material:'shell'};
 const eye={history:[{ceiling:.83,clipped:.032,fill:.18,contrast:.3,contour:{cx:.23,cy:-.12}}]};
 const j=journeyAt(f,17);
 recordVote(f,1,recipe,j,eye.history[0]);
 assert(preferenceCost(f.votes,recipe)<preferenceCost(f.votes,{}));
 assert(preferenceCost([{...f.votes[0],sign:-1}],recipe)>0);
 assert.deepEqual(normalizeFlow(JSON.parse(JSON.stringify(f))).votes,f.votes);
 assert.equal(readVotes(Array(19).fill(f.votes[0])).length,16);
 eye.stuck=true;
 const poses=new Set(),locked={...s,controlLocks:['scale','positionX','lightBounce']};
 for(let t=1;t<=901;t+=9){
  const m=journeyAt(f,t),n=journeyAt(f,t);
  directGesture(eye,f,m,.1);
  frameSubject(eye,f,m,.1);
  assert(m.pose.some((x,i)=>x!==n.pose[i]));
  assert(m.redraw>0);
  assert(m.framing.x<0&&m.framing.y>0);
  const x=evolveScene(s,f,t,null,m);
  const a=evolveScene(locked,f,t,null,m);
  for(const k of locked.controlLocks)assert.equal(a[k],s[k],k+' '+file);
  for(const [k,v]of Object.entries(x))if(typeof v==='number')assert(Number.isFinite(v),k+' '+file);
  poses.add(JSON.stringify(Object.entries(x).filter(([k,v])=>typeof v==='number'&&v!==s[k]&&!/^(scale|position|rotate|light|glow|exposure)/.test(k))));
  count++;
 }
 min=Math.min(min,poses.size);
 assert(poses.size>=80,file+' '+poses.size);
 assert.equal(JSON.stringify(s),old);
 const neutral=journeyAt(f,31);
 frameSubject({},f,neutral,.2);
 assert(!neutral.framing);
 eye.history=[];
 frameSubject(eye,f,neutral,.02);
 assert(neutral.framing?.x<0);
 delete neutral.framing;
 frameSubject(eye,{...f,cameraMode:'forward'},neutral,.2);
 assert(!neutral.framing);
}
console.log({scenes:scenes.length,count,min,checked});