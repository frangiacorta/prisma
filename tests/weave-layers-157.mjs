import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=3946676ab150';
import {implicitSurfaceSource,weaveLayerProfile} from '../solid-renderer.js?v=3946676ab150';

const start=newCreation();
const s={...start,structShell:1,structFibres:1,structWeft:1,structWeaveBranching:1,
 structWeaveTension:1,fiberPile:.5,fiberTarget:'nodes',cellMorph:0,cellPearl:0,fieldTint:0};
const fast=scene=>weaveLayerProfile(scene,{preview:true});
const source=scene=>implicitSurfaceSource(scene,{accumulate:true,layerProfile:fast(scene)});
assert.equal(fast(start),0);
// Preview and export share the exact same network layout.
assert.equal(weaveLayerProfile(s,{preview:false}),fast(s));
assert.equal(implicitSurfaceSource(s,{accumulate:true,layerProfile:weaveLayerProfile(s,{preview:false})}),source(s));
assert.ok(fast(s)>0);
assert.match(source(s),/layer<1;layer\+\+/);
assert.match(implicitSurfaceSource(s,{accumulate:true}),/layer<1;layer\+\+/);
assert.match(implicitSurfaceSource({...s,transparency:.5},{accumulate:true}),/layer<int\(min\(4\./);
assert.equal(fast({...s,structShell:.65}),0);
for(const [key,value,fragment] of [
 ['cellPearl',.2,'if(max(uCellOptics.x,uCellOptics.w)>.0001){'],
 ['cellMorph',.5,'if(max(uCellOptics.x,uCellOptics.w)>.0001){'],
 ['fieldTint',-.35,'if(uSpatialAmounts.w==0.)return pigment;'],
 ['fiberTarget','all','if(fleeceCoverage>0.){'],
 ['_grainIntersections',true,'if(uSurfaceSeeds.x<=0.)']
]){
 const raised={...s,[key]:value};
 assert.notEqual(fast(raised),fast(s),key);
 assert.ok(source(raised).includes(fragment),key);
 assert.ok(!source(s).includes(fragment),key);
 if(typeof value==='number'){
  const animated={...s,motions:{...s.motions,[key]:{enabled:true,amplitude:.3,cycles:1,mode:'wave'}}};
  assert.ok(source(animated).includes(fragment),key+' automation');
 }
}
assert.equal(fast({...s,motions:{structWeaveBranching:{enabled:true,amplitude:.3,cycles:1,mode:'wave'}}}),0);
console.log('Reticolo: tested preview, export, transitions, grain coverage, coat, nacre and animated spatial tint.');
