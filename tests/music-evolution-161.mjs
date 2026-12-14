import assert from 'node:assert/strict';
import {musicScene,musicSettings,normalizeMusic,scoreEditorPulse,musicSnapshot} from '../pc-music.js?v=1575bf1a5731';
import {newCreation} from '../creative-model.js?v=1575bf1a5731';
import {FlowMusic} from '../flow-music.js?v=1575bf1a5731';
import {normalizeFlow} from '../flow-model.js?v=1575bf1a5731';
import {flowScene} from '../playground-flow.js?v=1575bf1a5731';

const settings=normalizeMusic();
assert.equal(settings.evolution,100);
assert.equal(normalizeMusic({evolution:186}).evolution,150);
assert.equal(normalizeMusic({evolution:-1}).evolution,0);
assert.equal(normalizeMusic({evolution:0}).evolution,0);
assert.equal(normalizeMusic({quick:false}).sceneScore,false);
const flow=normalizeFlow({enabled:true,mood:'organic',seed:82});
const pulse=(n,hz,epoch=1)=>({
 epoch,active:true,signal:true,bpm:120,phase:(n*2/hz)%1,all:.65,density:.62,
 mid:.54+.34*Math.cos(3.1*n/hz),low:.46+.41*Math.sin(5.5*n/hz),
 high:.29+.21*Math.sin(10*n/hz),accent:.13,kick:.24,onset:.12,links:[]
});
const sphere=newCreation(),snapshot=JSON.stringify(sphere);
const editor=(amount,hz)=>{
 scoreEditorPulse(sphere,null,0,0);
 musicSettings.evolution=amount;
 const probes=[];
 for(let n=0;n<hz*15;n++){
  const p=scoreEditorPulse(sphere,pulse(n,hz),1000*(n+1)/hz,1);
  const scene=musicScene(sphere,p,true);
  if(!amount)assert(!scene._musicShell);
  else{
   assert(scene._musicShell.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
   assert(Number.isFinite(scene.stretchX));
   if((n+1)%(hz/10)===0)probes.push(scene._musicShell);
  }
 }
 assert.equal(musicSnapshot().evolution,amount);
 return probes;
};
editor(0,30);
const curve=editor(100,60),slow=editor(100,30);
const opening=curve.map(v=>v[0]);
assert(Math.max(...opening)>.75&&Math.min(...opening)<.14);
const diff=curve.flatMap((v,i)=>v.map((x,k)=>Math.abs(x-slow[i][k])));
const mean=diff.reduce((a,b)=>a+b)/diff.length;
assert(mean<.07,'frame-rate dependence '+mean);
assert.equal(JSON.stringify(sphere),snapshot);
const player=new FlowMusic(),a={state:sphere},b=flowScene(flow);
const p=pulse(0,60);
const s=player.sample(a,'A',p,1/60,flow,settings);
assert(s.evolution.shell);
assert.equal(musicScene(sphere,s,false,'B'),sphere);
const second=player.sample(b,'B',p,1/60,flow,settings,b.score.recipe);
assert.notEqual(s.evolution,second.evolution);
assert.equal(player.elapsed,1/60);
const manual=normalizeMusic({sceneScore:true,links:[{target:'stretchX',amount:45,source:'mid'}]});
a.state={...sphere,controlLocks:['hole','stretchY']};
const next=player.sample(a,'A',pulse(1,60),1/60,flow,manual);
assert(!next.evolution.shell);
assert(!next.evolution.links.some(v=>['stretchX','stretchY'].includes(v.row.target)));
for(let n=1;n<300;n++){
 const quiet=player.sample(a,'A',{active:false,signal:false,epoch:1,links:[]},1/60,flow,manual);
 if(n===299)assert.equal(quiet.evolution,null);
}
assert.equal(player.sample(a,'A',null,1/60,flow,manual),null);
assert.equal(player.last,null);
console.log({samples:curve.length,meanError30vs60:mean,range:[Math.min(...opening),Math.max(...opening)]});
