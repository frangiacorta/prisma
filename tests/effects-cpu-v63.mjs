import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {newCreation} from '../creative-model.js';
import {rootGeometry,sampleFrame} from '../solid-renderer.js';
import {animationPhase,setDuration} from '../animation-clock.js';
import {controlCondition} from '../control-help.js';
import {audioTargets,audioPreviewState} from '../audio-model.js';
import {META} from '../model.js';
import {parameterUnits} from '../parameter-units.js';
import {PARTICLE_META,particleCreation} from '../particle-model.js';
const source={...newCreation(),petalAmount:1,petalCount:7,petalRows:3,petalCoverage:1,petalGrowth:1,petalCollision:0,petalCoil:0,petalReentry:0,petalCurl:.6,petalWander:.4,petalDirectionSpread:0};
const a=rootGeometry(source),b=rootGeometry({...source,petalDirectionSpread:1});
assert.equal(a.count,b.count);assert(b.segments.every(Number.isFinite));
const difference=Array.from(a.segments).reduce((sum,v,i)=>sum+Math.abs(v-b.segments[i]),0);assert(difference>1,'Independent directions must affect curved roots even with no coil');
const straight={...source,petalCurl:0,petalWander:0,petalDisorder:0,petalWeave:0};assert.deepEqual(rootGeometry(straight).segments,rootGeometry({...straight,petalDirectionSpread:1}).segments,'Direction must preserve a straight radial root');
const s=newCreation();Object.assign(s,{duration:10,motionPeriod:10,keepMotionSpeed:true,speed:1});s.motions.rotateY={...s.motions.rotateY,enabled:true,mode:'cycle',clock:'motion'};
const atTime=(s,t)=>sampleFrame(s,animationPhase(s,t*s.speed/s.duration*Math.PI*2)).rotateY;
const initial=atTime(s,2.3);setDuration(s,30);assert.equal(atTime(s,2.3),initial,'Longer video must preserve motion speed');assert.notEqual(atTime(s,5),initial,'Motion must continue');
s.motions.rotateY.clock='loop';assert.notEqual(atTime(s,2.3),initial,'Fit-to-duration intentionally changes cadence');
assert(controlCondition({finishScan:true,finishScanWave:0},'finishScanFrequency'));assert.equal(controlCondition({finishScan:true,finishScanWave:.4},'finishScanFrequency'),'');
assert(controlCondition({pGrainSpacing:1,pGroupSpacing:1},'pDistributionCells'));assert.equal(controlCondition({pGrainSpacing:.4,pGroupSpacing:1},'pDistributionCells'),'');
assert(controlCondition({filLength:.4,filWind:0},'filPhase'));assert.equal(controlCondition({filLength:.4,filWind:0,motions:{filWind:{enabled:true,amplitude:.3}}},'filPhase'),'');
assert(controlCondition({finishGlitch:true,finishGlitchAnimate:false},'finishGlitchCycles'));assert.equal(controlCondition({finishGlitch:true,finishGlitchAnimate:true},'finishGlitchCycles'),'');
assert(controlCondition({lights:[{id:1,enabled:false}]},'lights.1.size'));assert.equal(controlCondition({lights:[{id:1,enabled:true}]},'lights.1.size'),'');
const audio={};for(const engine of ['solid','particles']){
 const meta={...META,...PARTICLE_META},base=engine==='solid'?newCreation():particleCreation(newCreation());audio[engine]=[];
 for(const key of audioTargets(engine)){
  const m=meta[key],units=parameterUnits(key,m),integer=units.kind==='count';
  const value=units.snap((m[1]+m[2])/2),amount=integer?Math.max(.2,m[3]/(m[2]-m[1])):.2;
  const state={...base,[key]:value,audioReactive:{mix:1,mappings:[{target:key,band:'all',amount,enabled:true}]}};
  const low=audioPreviewState(state,{all:0}),high=audioPreviewState(state,{all:.8});
  assert.equal(low[key],value,'Silent input must preserve '+key);
  assert.notEqual(low[key],high[key],'Audio target '+engine+'/'+key);
  if(integer)assert(Number.isInteger(high[key]),'Whole count for '+key);
  audio[engine].push(key);
 }
 const weak={target:'botBranchDepth',band:'all',amount:.12,enabled:true};
 const branches=rows=>({...base,botBranchDepth:1,audioReactive:{mix:1,mappings:rows}});
 assert.equal(audioPreviewState(branches([weak]),{all:.8}).botBranchDepth,1,'A 0.288-level input is below half a step');
 assert.equal(audioPreviewState(branches([weak,weak]),{all:.8}).botBranchDepth,2,'Sum the two mappings before quantization');
 assert.equal(audioPreviewState(branches([{...weak,amount:1,reverse:true}]),{all:1}).botBranchDepth,0,'A reverse signal reaches zero');
}
const result={passed:true,rootsWithoutCoil:difference,straightRootsPreserved:true,durationPreservesCadence:true,conditions:true,audioTargets:audio};
await mkdir('reports/effects-v63',{recursive:true});
await writeFile('reports/effects-v63/cpu.json',JSON.stringify(result,null,2));
console.log({...result,audioTargets:Object.fromEntries(Object.entries(audio).map(([e,a])=>[e,a.length]))});
