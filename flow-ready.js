import {flowPalette,flowRandom,sceneSeed} from './flow-model.js?v=8c3a22f76314';
import {flowLampColors} from './flow-lighting.js?v=8c3a22f76314';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
// Keep the compiled passes, not the image. Every return changes geometry,
// motion, light and pigment within the same GPU feature set.
export function liveVariation(source,flow,energy){
 const take=structuredClone(source),s=take.state,recipe=take.score.recipe;
 const seed=sceneSeed(flow),r=i=>flowRandom(seed,i),reach=.18+.82*flow.variety;
 const drive=clamp(energy?.density??.5,0,1);
 s.seed=recipe.seed=seed;take.phase=r(3)*Math.PI*2;
 const palette=flowPalette(flow);
 if(palette.length){
  s.palette=palette.slice();take.score.autoPalette=palette.slice();
  const colors=flowLampColors(palette);
  s.lights?.forEach((lamp,i)=>{
   const a=(r(6+i)-.5)*3*reach,x=lamp.x,z=lamp.z;
   lamp.x=x*Math.cos(a)-z*Math.sin(a);lamp.z=z*Math.cos(a)+x*Math.sin(a);
   if(colors[i])lamp.color=colors[i];
   lamp.power=clamp(lamp.power*(.82+.42*r(80+i)),0,8);
  });
 }
 let i=110;
 for(const [key,lo,hi,amount] of [
  ['scale',.35,3.8,.34],['stretchX',.4,2.1,.42],['stretchY',.4,2.1,.42],['stretchZ',.4,2.1,.35],
  ['pSize',.04,48,.65],['pTrailLength',.02,3,.44],['pRadius',.2,3,.34],['pLobeDepth',.01,1,.6],
  ['twist',-2.5,2.5,.75],['deform',.01,.75,.72],['loopTube',.03,.68,.55],['loopKnot',.05,1,.82],
  ['lobeAmount',.05,.72,.72],['pVortex',-2,2,.56],['pOrganic',.1,2.5,.62],['filLength',.01,2,.52],
  ['cellSize',.08,1.3,.46],['structPetalWidth',.08,1,.4],['roughness',.02,1,.56],
  ['botStemLength',.27,1.65,.42],['botStemWidth',.3,1.7,.54],['botBranchLength',.28,1.7,.44],
  ['botStemDirection',-.72,.84,.83],['botBranchDirection',-.82,.92,.78],['botSpread',.16,1,.62],
  ['botLeaves',.12,1,.52],['botLeafSize',.3,1.9,.45],['botStemAzimuth',-180,180,.62],
  ['loopRadius',.25,1.35,.35],['loopWave',.02,.4,.75],['loopFlat',.02,1,.66],
  ['pCloudRadius',.1,2,.54],['fieldRadius',.12,2.8,.46],['fieldTwist',-120,120,.72]
 ]){
  const u=r(i++);if(!s[key]||s[key]<lo||s[key]>hi||s.controlLocks?.includes(key))continue;
  s[key]=clamp(s[key]*(1+reach*(2*u-1)*amount),lo,hi);
 }
 // Preserve the entrance axis of thin sheets on a macro pass.
 const yaw=recipe.passage==='grains'&&recipe.topology==='sheet'?56:320;
 s.rotateY=((s.rotateY+360+yaw*(r(51)-.5)*reach+180)%360)-180;
 s.rotateZ=clamp(s.rotateZ+(r(52)-.5)*115*reach,-180,180);
 s.speed=clamp(s.speed*(.78+drive*.46+r(53)*.28),.25,2);
 for(const m of Object.values(s.motions||{}))if(m?.enabled){
  m.phase=Math.floor(r(i++)*360);
  if(r(i++)>.55)m.direction=-(m.direction||1);
  if(m.mode==='wave'&&Number.isFinite(m.amplitude))m.amplitude*=.62+.72*r(i++);
 }
 return take;
}

// Each warmed slot owns its context until it is handed to one of the two decks.
// Keeping only the source and the *idle* renderer bounds memory across a long set.
export class LiveBank{
 slots=[];epoch=0;status='off';done=0;
 get active(){return this.status!=='off';}
 close(){
  this.epoch++;
  for(const slot of this.slots)slot.renderer?.dispose();
  this.slots=[];this.status='off';this.done=0;
 }
 park(d){
  const slot=d.slot;
  if(!slot||!this.slots.includes(slot)||slot.renderer||d.renderer.gl.isContextLost())return false;
  slot.renderer=d.renderer;return true;
 }
 async warm(engine,definitions){
  this.close();this.status='building';
  const epoch=this.epoch,stale=()=>epoch!==this.epoch||engine.closed||!engine.config.flow.enabled;
  for(const source of definitions){
   if(stale())return;
   let d;
   try{
    const until=performance.now()+36000;
    d=await engine.prepareScene(structuredClone(source),()=>stale()||performance.now()>=until);
    if(stale()){d?.renderer.dispose();return;}
    if(d)this.slots.push({source,renderer:d.renderer,uses:0,stamp:-1});
   }catch{if(stale())return;}
   this.done++;engine.notify('flow');
  }
  if(!stale())this.status=this.slots.length>=3?'ready':'failed';
 }
 pick(flow,recent,energy){
  const available=this.slots.filter(s=>s.renderer&&!s.renderer.gl.isContextLost());
  const seed=sceneSeed(flow);
  let best,cost=Infinity;
  for(const [i,slot] of available.entries()){
   const r=slot.source.score.recipe;
   const rank=(slot.uses?3:0)+flowRandom(seed,184+i)+(recent[0]?.medium===r.medium?.65:0)+
    (recent[0]?.topology===r.topology?2:0)+(energy?.accent>.5&&r.movement==='drift'?.5:0)+
    (slot.stamp===flow.step-2?1:0);
   if(rank<cost){best=slot;cost=rank;}
  }
  if(!best)return null;
  const scene=best.uses?liveVariation(best.source,flow,energy):structuredClone(best.source);
  best.stamp=flow.step;best.uses++;
  return {...scene,slot:best};
 }
}
