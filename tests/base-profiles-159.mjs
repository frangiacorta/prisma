import assert from 'node:assert/strict';
import {BASE_FORMS,BASE_PLANES,baseFormField,baseProgramKey} from '../base-forms.js?v=5fb4680435c4';
import {newCreation,normalizeCreation} from '../creative-model.js?v=5fb4680435c4';
import {interpretDescription} from '../description.js?v=5fb4680435c4';
import {fieldAt,implicitGeometryKey,solidSpatialSource} from '../solid-renderer.js?v=5fb4680435c4';
import {presetDocument,readPreset} from '../preset-files.js?v=5fb4680435c4';
import {changeGrainSource} from '../body-layers.js?v=5fb4680435c4';
const signs=new Set();
for(const [kind,name] of BASE_FORMS.entries()){
 const source=normalizeCreation({...newCreation(),baseForm:kind,volume:1,scale:1,rotateX:0,rotateY:0});
 assert.equal(source.baseForm,kind);
 assert.equal(interpretDescription('Imposta forma di base '+name,source).operations[0]?.value,kind);
 assert.equal(baseProgramKey(kind)&1048576,0);
 assert.equal(implicitGeometryKey(source)&1048576,0);
 assert.equal(solidSpatialSource({...source,fieldX:9,fieldRadius:1,fieldShift:1}).fieldShift,0);
 assert.equal(readPreset(JSON.stringify(presetDocument({state:source}))).state.baseForm,kind);
 const alternate=structuredClone(source);
 changeGrainSource(alternate,'cloud');
 const reopened=readPreset(JSON.stringify(presetDocument({state:alternate}))).state;
 changeGrainSource(reopened,'body');assert.equal(reopened.baseForm,kind);
 const signature=[];
 for(const p of BASE_PLANES[kind]||[]){
  assert(Math.abs(Math.hypot(...p.slice(0,3))-1)<1e-8);
  assert(Math.abs(baseFormField(p.slice(0,3).map(x=>x*p[3]),kind))<1e-8);
 }
 for(let i=0;i<512;i++){
  const y=2*(i+.5)/512-1,r=Math.sqrt(1-y*y),a=i*2.39996323;
  const n=[r*Math.cos(a),y,r*Math.sin(a)];
  const [x,,z]=n;
  const support=kind===0?1:kind===1?Math.max(Math.hypot(x,y),Math.abs(z)/.12):
   kind===7?Math.max(Math.hypot(x,z)/.8,Math.abs(y)/.6):
   kind===8?Math.max(Math.hypot(x,z)*2+y,-y/.6):
   Math.max(...BASE_PLANES[kind].map(([a,b,c,h])=>(a*x+b*y+c*z)/h));
  const point=n.map(v=>v/support);
  assert(Math.abs(baseFormField(point,kind))<1e-8);
  if(i%16===0)assert(Math.abs(fieldAt(source,point))<1e-7,name);
  signature.push(Math.round(1000/support));
 }
 assert(!signs.has(signature.join()),name);signs.add(signature.join());
}
console.log('PASS',signs.size,'base profiles · 512 directional projections each · presets, manual source, help commands, field separation');
