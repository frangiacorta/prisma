import assert from 'node:assert/strict';
import {newCreation} from '../creative-model.js';
import {FlowDirector} from '../playground-flow.js';
import {musicScene} from '../pc-music.js';

// Alternating accents under a sustained melody. Test the final deck state,
// including the generated score, in addition to the journey alone.
function take(mode,fps,variation=0){
 const flow={enabled:true,mode,musicAuto:true,mood:'organic',matrix:0,seed:417,
  step:216,speed:1,intensity:.76,variety:.93,elapsed:0};
 const d={state:newCreation(),name:'Sphere',phase:0,ratio:1};
 const f=new FlowDirector({config:{flow},decks:{A:d}}),frames=[];
 for(let i=0;i<18*fps;i++){
  const t=i/fps,beat=t*2,phase=beat%1;
  const kick=+(phase<.105),snare=+(Math.abs(phase-(variation?.32:.56))<.055);
  const mid=.47+.35*Math.sin(t*1.6+variation),high=.07+.83*snare,low=.08+.88*kick;
  const p={active:true,signal:true,bpm:120,phase,kick,snare,low,mid,high,
   bassLine:low,drums:kick+snare,harmonic:mid,cymbals:high,voiced:.65*mid,
   onset:Math.max(kick,snare),all:.35+.4*kick,energy:.5,beat:!!kick};
  f.advanceJourney(1/fps,p);
  const pulse=f.audioPulse(d,'A',p,1/fps);
  frames.push(f.renderState(musicScene(d.state,pulse,false,'A'),d));
 }
 assert.deepEqual(d.state,newCreation());
 return frames;
}
const distance=a=>a.slice(1).reduce((s,x,i)=>s+Math.abs(x-a[i]),0);
for(const mode of ['single','mix'])for(const fps of [30,60]){
 const a=take(mode,fps),b=take(mode,fps,1);
 const travel=k=>distance(a.map(frame=>frame[k]));
 const angles=['rotateX','rotateY','rotateZ'].map(travel);
 const change=a.reduce((s,x,i)=>s+Math.abs(x.shellRays-b[i].shellRays)+Math.abs(x.shellSweep-b[i].shellSweep),0)/a.length;
 console.log({mode,fps,angles,scale:travel('scale'),change});
 assert(Math.max(...angles)<430&&Math.max(...angles)>40,'rotation should follow a long arc');
 assert(travel('scale')<4.2,'no repeated zoom on attacks');
 assert(change>.04,'different musical phrasing should change the contour');
 assert(travel('stretchX')>1&&travel('roughness')>.5,'the material and silhouette must still evolve');
}
