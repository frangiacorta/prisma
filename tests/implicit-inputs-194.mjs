import assert from 'node:assert/strict';
import {implicitSurfaceSource} from '../solid-renderer.js?v=c90d562441ee';
import {newCreation} from '../creative-model.js?v=c90d562441ee';

// An inactive operator newly optimized away should never introduce a new
// material program when turning on any of these live controls.
const state={...newCreation(),structSlices:.6,structSliceWidth:.82,iridescence:.7,coat:.58,
 fieldTint:0,lightWrap:0,filmPattern:0,cellMorph:0,surfaceTexture:0,structCoreDark:0,loopAmount:0,loopBands:0};
for(const accumulate of [true,false]){
 const source=s=>implicitSurfaceSource(s,{accumulate});
 const base=source(state);
 for(const key of ['lightWrap','structCoreDark','surfaceTexture','filmPattern','loopBands']){
  assert(source({...state,[key]:.7})===base,key+' live');
 }
 for(const key of ['loopAmount','fieldTint','cellMorph']){
  const enabled=source({...state,[key]:.7});
  const crossing=source({...state,motions:{...state.motions,[key]:{enabled:true,amplitude:.7,cycles:1,phase:0}}});
  assert(enabled!==base,key+' active');
  assert(crossing!==base,key+' animated at zero');
 }
 assert(source({...state,_grainIntersections:true})!==base,'surface coverage');
}
console.log('Live optical controls and animated zero crossings verified in both passes.');
