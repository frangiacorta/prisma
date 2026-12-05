import assert from 'node:assert/strict';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {imageGraphRecipe} from '../image-graph.js';
import {PlaygroundEngine} from '../playground-engine.js';
import {defaultPlayground,normalizePlayground,parameterCatalog,readParameter} from '../playground-model.js';
import {normalizeFlow} from '../flow-model.js';
import {flowScene} from '../playground-flow.js';
import {routedScene} from '../renderer.js';

const s=newCreation();
s.imageGraph=imageGraphRecipe('lens');
s.parameterRoutes=[{source:'fieldX',target:'fieldRadius',depth:.1,delayMs:375,enabled:true}];
s.fieldDensity=.5;s.fieldTint=.3;
const def={name:'Campo',state:s,ratio:1,phase:0},config=defaultPlayground(def);
const paths=['fieldX','signal:fieldX:fieldRadius:delayMs','imageGraph.node.detail.zoom'];
config.macros[0].value=0;
config.macros[0].routes=paths.map((path,i)=>({deck:'A',path,min:[-1,200,1][i],max:[1,1200,3][i]}));
const memory=structuredClone(s);
const engine=Object.assign(Object.create(PlaygroundEngine.prototype),{config});
const deck={state:s,catalog:parameterCatalog(s)};
for(const name of paths)assert.ok(deck.catalog.some(e=>e.path===name));
const mod=engine.modulatedDeck('A',deck,{'macro:0':.8});
assert.ok(Math.abs(readParameter(mod,paths[0])-.6)<1e-10);
assert.equal(readParameter(mod,paths[1]),1000);
assert.equal(readParameter(mod,paths[2]),2.6);
assert.deepEqual(s,memory);
const saved=normalizePlayground(JSON.parse(JSON.stringify(config)));
assert.deepEqual(saved.macros[0].routes.map(row=>row.path),paths);
const reordered={...s,parameterRoutes:[{source:'metal',target:'gloss',depth:.2,enabled:true},...s.parameterRoutes]};
assert.equal(readParameter(reordered,paths[1]),375);

const patterns=new Set(),recipes=new Set();let fields=0,delays=0;
for(let step=0;step<32;step++){
 const opts=normalizeFlow({seed:410,step,variety:1,intensity:.73}),a=flowScene(opts,1).state;
 if(!a.fieldTint)continue;
 const b=normalizeCreation(a),again=flowScene(opts,1).state;
 const selected=x=>[x.fieldPattern,x.fieldX,x.fieldY,x.fieldZ,x.fieldAngle,x.fieldRadius,x.fieldTint,x.fieldSeed,x.parameterRoutes];
 assert.deepEqual(selected(a),selected(again));assert.deepEqual(selected(a),selected(b));
 patterns.add(a.fieldPattern);recipes.add(JSON.stringify(selected(a)));fields++;
 if(a.parameterRoutes.some(row=>row.delayMs)){
  delays++;
  assert.ok(Math.abs(routedScene(a,0).fieldRadius-routedScene(a,2*Math.PI).fieldRadius)<1e-9);
 }
}
assert.equal(patterns.size,3);assert.equal(recipes.size,fields);assert.ok(delays>3&&fields>=12);
console.log({scenes:32,fields,delays,patterns:patterns.size});
