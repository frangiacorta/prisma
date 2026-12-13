import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';

const root=['../','../'].map(path=>new URL(path,import.meta.url))
 .find(path=>existsSync(new URL('renderer.js',path)));
const load=name=>import(new URL(name+'.js',root));
const [{flowScene},{normalizeFlow},{rescoreLiveScene},{motionPointOffset,MAX_MOTION_POINTS},
 {composeFlowCloud},{composeFlowGeometry},{liveVariation}]=await Promise.all(
 ['playground-flow','flow-model','flow-motion','motion-keyframes','flow-cloud-geometry','flow-geometry','flow-ready'].map(load));
const families=new Map(),energies=new Set(),gestures=new Set();
const settings=step=>normalizeFlow({step,seed:63911,intensity:.83,variety:.88,mood:'organic'});
const active=state=>Object.entries(state.motions).filter(([,t])=>t.enabled&&t.mode==='points');
const geometry=state=>active(state).filter(([k])=>!/^(finish|position|rotate|scale|roughness|gradientOffset|iridescence|sceneGrains|focus|exposure|field|pVolumeDolly)/.test(k));
let tracks=0;
function inspect(track){
 const {points}=track;
 assert(points.length>=2&&points.length<=MAX_MOTION_POINTS);
 assert(points.every((p,i)=>Number.isFinite(p.offset)&&p.at>=0&&p.at<1&&(!i||points[i-1].at<p.at)));
 assert.equal(motionPointOffset(points,0),motionPointOffset(points,1));
 // Probe both sides of the actual interpolation seam, not only modulo time.
 assert(Math.abs(motionPointOffset(points,1-1e-8)-motionPointOffset(points,1e-8))<.003);
 tracks++;
}
for(let step=0;step<240;step++){
 const take=flowScene(settings(step)),s=take.state,r=take.score.recipe;
 energies.add(r.act.energy);families.set(r.topology,take);
 const parts=geometry(s);
 assert(parts.length>=3,r.id+' has fewer than three local movements');
 for(const [,track] of parts)inspect(track);
 for(const lamp of s.lights)for(const t of [lamp.orbit,lamp.pulse])if(t?.enabled&&t.mode==='points')inspect(t);
 gestures.add(JSON.stringify(parts.map(([,t])=>t.points.map(p=>p.at))));
 if(r.medium==='cloud'){
  const paths=composeFlowCloud({},r).forcePaths;
  assert(paths.length>=2&&paths.length<=4);
  const guided=1-paths.reduce((p,g)=>p*(1-g.coverage/100),1);
  const target={sheet:.27,plume:.22,network:.64,orbit:.83,braid:.94}[r.topology];
  assert(Math.abs(guided-target)<.018);
  for(const g of paths){
   assert(g.points.length<=32&&g.points.every(p=>Number.isFinite(p.x+p.y)));
   assert(g.coverage>0&&g.coverage<=100&&g.adherence>0&&g.adherence<=1);
  }
 }
}
assert.equal(families.size,14);
assert.equal(gestures.size,240);
assert(energies.size>50);
for(const take of families.values()){
 const {state:s,score:{recipe:r}}=take;
 const make=r.medium==='cloud'?composeFlowCloud:composeFlowGeometry;
 // Hold the random seed, geometry budget, optics and material constant.
 const quiet={...r.act,energy:.14,accent:-.8,progress:0,direction:1};
 const peak={...r.act,energy:.97,accent:.7,progress:.66,direction:-1};
 const a=make({},{...r,act:quiet}),b=make({},{...r,act:peak});
 assert.notDeepEqual(a,b);
 for(const key of ['pCount','filCount','botBranchDepth','pLinkNodes','pTrailCount','fractalLevels'])assert.equal(a[key],b[key]);
 const before=geometry(s),locked=before[0][0];
 const score=act=>rescoreLiveScene({...structuredClone(s),controlLocks:[locked]},r,act);
 const low=score(quiet),high=score(peak);
 assert.deepEqual(high.motions[locked],s.motions[locked]);
 assert.deepEqual(active(low).map(([k])=>k),active(high).map(([k])=>k));
 assert(geometry(high).some(([key,t])=>t.points.length>low.motions[key].points.length));
 const bank=liveVariation(take,settings(178),{density:.8});
 for(const [,m] of geometry(bank.state))inspect(m);
 assert.deepEqual(liveVariation(take,settings(178),{density:.8}),bank);
}
console.log({topologies:families.size,energies:energies.size,gestures:gestures.size,tracks});
