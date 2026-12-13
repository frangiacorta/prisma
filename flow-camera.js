import {activeVolumeTravel} from './volume-camera.js?v=d37efd845e7f';

// Distance is measured in scene intervals. Each new view joins the same
// advancing clock when it goes on air, independently of its animation loop.
export function passageLens(recipe){
 if(!recipe?.passage)return null;
 const u=(recipe.seed>>>0)/4294967296;
 // A sheet has no far wall. Ease the lens into its folds while it still
 // fills the frame, leaving the full crossing to volumes with a back layer.
 const grains=recipe.topology==='sheet'?.89:1.16;
 const far={smoke:1.16,cavity:1.035,fibres:1.13,grains,canopy:1.11}[recipe.passage];
 if(!far)return null;
 return {entry:.28+.12*u,limit:far,rate:1.96+.34*u};
}

export class FlowCamera{
 constructor(){
  this.distance=0;
  this.rate=0;
  this.routes=new WeakMap();
 }
 advance(dt,timing){
  if(!(dt>0))return;
  const target=1/(timing.hold+timing.transition);
  if(!this.rate)this.rate=target;
  // Integrate the smoothed velocity analytically: changing mood or tempo
  // cannot jump the camera, including on a slow rendering machine.
  const ease=-Math.expm1(-dt/.48);
  this.distance+=target*dt+(this.rate-target)*.48*ease;
  this.rate+=(target-this.rate)*ease;
 }
 enter(deck,recipe){
  if(!deck||this.routes.has(deck))return;
  let lens=passageLens(recipe);
  if(!lens){
   // Begin a live takeover at the current manual camera position.
   const entry=activeVolumeTravel(deck.state);
   lens={entry,limit:Math.max(entry,.68),rate:1.2};
  }
  this.routes.set(deck,{...lens,start:this.distance,manualOrigin:deck.state.pVolumeDolly||0});
 }
 depth(deck){
  const route=deck&&this.routes.get(deck);
  if(!route)return null;
  const age=Math.max(0,this.distance-route.start);
  // Long shader preparation keeps the outgoing layer in frame. A delayed
  // cut must never let the lens overtake the rear face and reveal empty space.
  return route.entry+(route.limit-route.entry)*-Math.expm1(-route.rate*age);
 }
}
