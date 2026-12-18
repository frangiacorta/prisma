import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js?v=439d312a394e';
import {normalizeFlow,FLOW_DEPTHS} from '../flow-model.js?v=439d312a394e';
import {FlowDirector} from '../playground-flow.js?v=439d312a394e';
import {defaultPlayground,normalizePlayground} from '../playground-model.js?v=439d312a394e';
import {FlowStyle} from '../flow-style.js?v=439d312a394e';
import {evolveScene} from '../flow-evolution.js?v=439d312a394e';
import {MUSIC_STYLES} from '../music-style.js?v=439d312a394e';
import {FlowMusic} from '../flow-music.js?v=439d312a394e';

const s=newCreation(),snapshot={name:'Q',state:s,phase:1.75,ratio:16/9};
const config=defaultPlayground(snapshot);
assert.equal(config.flow.mode,'mix');
const zero=Object.fromEntries(FLOW_DEPTHS.map(([key])=>[key,0]));
assert.deepEqual(evolveScene(s,{...config.flow,...zero},67),s);
for(const [key] of FLOW_DEPTHS){
 const flow=normalizeFlow({...zero,[key]:1});
 assert.notDeepEqual(evolveScene(s,flow,7),s,key);
}
Object.assign(config.flow,{mode:'single',style:'techno',singleDeck:'B'});
config.mix=.31;config.singleScene=snapshot;
const d={...snapshot,renderer:{resetLiveDynamics(){}},lastTime:0};
const e={clock:0,config,decks:{B:d},pending:{},job:{seconds:4,start:0},mixer:{variantMix:[0,0]}};
const director=new FlowDirector(e);
director.start();
assert.equal(e.job,null);
assert.equal(e.config.mix,1);
assert.equal(director.phase,'single');
director.prepareLive();
for(let i=0;i<3600;i++)director.tick(1/60);
assert(Math.abs(config.flow.elapsed-60)<.01);
assert.equal(director.bank.status,'off');
assert.equal(director.cycles,0);
assert(!director.requested&&!e.job&&!e.decks.A);
const saved=normalizePlayground(JSON.parse(JSON.stringify(config)));
assert.equal(saved.singleScene.name,'Q');
assert.equal(saved.flow.style,'techno');
assert.equal(saved.flow.singleDeck,'B');
assert.equal(saved.flow.elapsed,config.flow.elapsed);
// A restored single take must also replay the changing material layers.
const restored=new FlowDirector({config:saved});
restored.resetJourney();
assert.deepEqual(restored.renderState(saved.singleScene.state),director.renderState(s));
config.flow.paused=true;director.tick(.25);assert.equal(saved.flow.elapsed,config.flow.elapsed);
director.next();assert.equal(config.flow.elapsed,0);assert.equal(d.phase,1.75);
const profile=new FlowStyle(),music=new FlowMusic(),rows=new Set(),gestures=new Set();
for(const [id] of MUSIC_STYLES){
 if(['auto','off'].includes(id))continue;
 const f=normalizeFlow({enabled:true,style:id});
 const pulse={signal:true,active:true,epoch:1,all:.7,mid:.73,high:.35,low:.8,bpm:120,phase:.6,onset:.4,accent:.8};
 profile.reset();music.clear();
 for(let i=0;i<400;i++)profile.update(pulse,1/60,f);
 const effective=profile.settings(f);
 assert.equal(effective.musicVoice.id,id);
 const score=music.state(d,'A',effective,{links:[]});
 rows.add(score.rows.map(r=>r.source).join(','));
 gestures.add(JSON.stringify(evolveScene(s,f,13,profile.voice)._musicShell));
 profile.update(null,.01,f);assert(!profile.voice&&!profile.result);
}
assert(rows.size>=12&&gestures.size>=13);
assert.equal(normalizeFlow({style:'__proto__',mode:'fake'}).style,'auto');
console.log({routes:rows.size,motions:gestures.size,seconds:saved.flow.elapsed,groups:FLOW_DEPTHS.length});
