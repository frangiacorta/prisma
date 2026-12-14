import assert from 'node:assert/strict';
import {ArtDirection,inspectImage,contourDistance} from '../flow-vision.js?v=da6261ca9925';
import {LiveBank} from '../flow-ready.js?v=da6261ca9925';
import {normalizeFlow} from '../flow-model.js?v=da6261ca9925';
import {planAutoScene,FlowDirector} from '../playground-flow.js?v=da6261ca9925';

function picture(shape,color=[240,80,40],bg=[0,0,0]){
 const a=new Uint8Array(48*27*4);
 for(let i=0;i<48*27;i++)a.set(shape(i%48-24,Math.floor(i/48)-13)?color:bg,4*i);
 return a;
}
const disc=(x,y)=>x*x+y*y<80;
const image=picture(disc),ring=picture((x,y)=>disc(x,y)&&x*x+y*y>18);
const match=picture((x,y)=>disc(x-8,y+1),[18,48,180],[24,22,18]);
const contour=img=>inspectImage(img).contour;
assert(contourDistance(contour(match),contour(image))<.01);
assert(contourDistance(contour(ring),contour(image))>.26);
for(const im of [picture(()=>true),picture(()=>false),picture(x=>x>11),picture(disc,[7,6,9])])assert.equal(contour(im),null);
const paused=new ArtDirection();
paused.composition(1);
for(const t of [0,1.3,2.6,3.9,14])paused.accept(image,t);
assert(!paused.stuck);
const scene=normalizeFlow({enabled:true,mode:'mix',variety:1,seed:4561,step:5});
const eye=new ArtDirection(),a=planAutoScene(scene,1.77),r=a.score.recipe;
const other={...r,topology:'other'};
for(let i=0;i<5;i++){
 eye.composition(i);
 eye.accept(i===3?ring:image,i*4,i===3?other:r);
}
const current=scene.act=r.act||{energy:.55,index:3};
assert(eye.penalty(r)>1.65&&eye.penalty(other)<.1);
for(let i=0;i<2;i++)eye.accept(match,17+i,r);
assert(eye.stuck);
assert.deepEqual(eye.intervention({...scene,mode:'single',shapeDepth:0}),[]);
const visionChoice=planAutoScene(scene,1.77,[],0,null,new Set(),null,eye).score.recipe;
const key=r=>r.medium+'/'+r.topology;
assert.notEqual(key(visionChoice),key(r));
function warm(eye){
 const b=new LiveBank();
 b.slots=[r,other].map(recipe=>({source:{score:{recipe:{...recipe,mood:scene.mood,act:current}}},stamp:0,uses:0,renderer:{gl:{isContextLost:()=>false}}}));
 return b.pick(scene,[],null,eye).score.recipe.topology;
}
let changed=0;
for(let seed=10;seed<74;seed++){
 scene.seed=seed;
 const before=warm(null),after=warm(eye);
 if(before!==after)changed++;
 assert.equal(after,other.topology);
}
assert(changed>12);
eye.composition(82);eye.accept(ring,180,other);
assert(!eye.stuck);assert.equal(eye.penalty(r),0);
for(let i=0;i<120;i++){eye.composition(90+i);eye.accept(ring,200+i,r);}
assert(eye.motifs.length<=80);
console.log({cool:[key(r),key(visionChoice)],warmDecisionsChanged:changed});

for(const [enabled,intensity,aim] of [[true,.8,true],[false,.8,false],[true,0,false]]){
 const engine={config:{flow:{vision:enabled,enabled:true,intensity,seed:44},autoQuality:false},ratio:16/9,
  notify(){},closed:false,decks:{},async prepareScene(){return {renderer:{dispose(){}}}},
  async load(id,def){this.decks[id]={state:def.state};return true;}};
 const director=new FlowDirector(engine);
 let queries=0;
 director.vision.penalty=()=>{queries++;return 0;};
 await director.prime();
 assert.equal(director.bank.status,'ready');
 assert.equal(director.bank.slots.length,4);
 assert.equal(queries>0,aim);
 director.bank.close();
 queries=0;
 await director.prepare('B');
 assert(engine.decks.B);
 assert.equal(queries>0,aim);
}
console.log('Preflight, free generation, disabled analysis and zero intensity OK');
