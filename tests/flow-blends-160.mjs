import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
import {planFlowMix,FLOW_GESTURES,FLOW_MIX_STYLES} from '../flow-mix-style.js';

let changes=0,redirected=0;
for(const seed of [0,417,284,4294967295])for(const mood of ['calm','organic','electric','atmosphere']){
 const history=[],gestures=[];
 for(let step=0;step<144;step++){
  const flow={seed,mood,step,intensity:.73,variety:.83};
  const act={energy:(step%11)/10,direction:step%2?1:-1,motif:.41,progress:(step%13)/12};
  const p=planFlowMix(flow,{history,gestures,act});
  assert.deepEqual(p,planFlowMix(flow,{history,gestures,act}));
  assert.notEqual(p.id,history.at(-1));assert.notEqual(p.gesture,gestures.at(-1));
  assert.equal(p.direction,act.direction);assert.equal(p.motif,act.motif);
  const withAudio=music=>planFlowMix(flow,{history,gestures,act,music:{...music,active:true}});
  const a=withAudio({low:.96,high:.01,kick:.9}),b=withAudio({low:.01,high:.96,mid:.6});
  if(a.id!==b.id)changes++;
  if(a.gesture!==b.gesture)redirected++;
  history.push(p.id);gestures.push(p.gesture);
  if(step>=12){
   assert(new Set(history.slice(-12)).size>=4);
   assert(new Set(gestures.slice(-12)).size>=4);
  }
 }
 assert.equal(new Set(gestures).size,6);
 assert.equal(new Set(history).size,mood==='atmosphere'?6:8);
 assert(history.some((_,k)=>k>7&&new Set(history.slice(k-7,k+1)).size<8));
 assert(gestures.some((_,k)=>k>5&&new Set(gestures.slice(k-5,k+1)).size<6));
}
assert(changes>1000&&redirected>1000);
console.log({changes,redirected});
console.log('2304 passaggi deterministici, nessuna ripetizione immediata');
if(process.argv.includes('--cpu'))process.exit(0);
const server=await startCreativeServer(8892);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input','--disable-audio-output','--disable-speech-api']});
try{
 const page=await b.newPage({permissions:[],serviceWorkers:'block'});
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'mediaDevices',{value:undefined});
  for(const key of ['Audio','AudioContext','webkitAudioContext','MediaRecorder'])Object.defineProperty(window,key,{value:undefined});
 });
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  return u.origin===new URL(server.url).origin&&['document','script'].includes(route.request().resourceType())?route.continue():route.abort();
 });
 await page.goto(server.url+'robots.txt');
 const {stats,png}=await page.evaluate(async capture=>{
  const {PlaygroundMixer}=await import('./playground-mixer.js');
  const {FLOW_GESTURES,FLOW_MIX_STYLES,planFlowMix}=await import('./flow-mix-style.js');
  const width=196,height=112;
  function paint(id){
   const c=document.createElement('canvas');c.width=width;c.height=height;
   const g=c.getContext('2d');g.fillStyle='#030406';g.fillRect(0,0,width,height);
   g.translate(id?110:86,56);g.scale(1.34,.83);
   for(let j=0;j<26;j++){
    g.beginPath();
    for(let i=0;i<241;i++){
     const a=i/240*Math.PI*2;
     const r=28+17*Math.sin(a*(id?3:4)+j*.086)+j*.41;
     const x=r*Math.cos(a),y=r*Math.sin(a);
     g.lineTo(x,y);
     if((i+j)%13===0){g.fillStyle=id?'#ffecca':'#cdf0ff';g.fillRect(x,y,1,1);}
    }
    g.strokeStyle=id?'hsla('+(6+j)+',90%,62%,.55)':'hsla('+(191+j)+',80%,62%,.55)';
    g.lineWidth=.85;g.stroke();
   }
   return c;
  }
  const bank=[paint(0),paint(1)],canvas=document.createElement('canvas');
  const mixer=new PlaygroundMixer(canvas),gl=mixer.gl;
  mixer.upload(0,bank[0]);mixer.upload(1,bank[1]);
  const sheet=document.createElement('canvas');sheet.width=width*3;sheet.height=height*6;
  const g=sheet.getContext('2d');
  function draw(mix,style,enabled=true){
   const bytes=new Uint8Array(width*height*4);
   mixer.draw({mix,master:1,transition:'fade',flow:{enabled,mixForce:.69},flowMixStyle:style},width,height);
   gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
   if(gl.getError()!==gl.NO_ERROR)throw new Error('Errore WebGL');
   return bytes;
  }
  const diff=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/(width*height*3);
  const light=a=>a.reduce((s,v,i)=>s+(i%4===3?0:v),0)/(width*height*3);
  const a=draw(0),b=draw(1),mid=draw(.5),floor=Math.min(light(a),light(b));
  const stats={count:0,endpoint:0,near:0,adjacent:0,manual:0,brightness:10,distinct:100,reverse:0};
  const cues=[...FLOW_MIX_STYLES,...['smoke','cavity','fibres','grains','canopy'].map(medium=>({id:'passage',medium}))];
  for(let i=0;i<cues.length;i++){
   const prior=[];
   for(let j=0;j<FLOW_GESTURES.length;j++){
    const style={...planFlowMix({seed:2451,step:i,mood:'organic',variety:.85,intensity:.79},
        {from:{positionX:-.3,positionY:.2},to:{positionX:.35,positionY:-.3},act:{role:'grow',energy:.7,progress:.4,direction:1,motif:.6}}),
     ...cues[i],gesture:FLOW_GESTURES[j]};
    const sample=t=>draw(t,style);
    stats.count++;
    stats.endpoint=Math.max(stats.endpoint,diff(sample(0),a),diff(sample(1),b));
    stats.near=Math.max(stats.near,diff(sample(.0001),a),diff(sample(.9999),b));
    stats.adjacent=Math.max(stats.adjacent,diff(sample(.499),sample(.501)));
    stats.manual=Math.max(stats.manual,diff(draw(.5,style,false),mid));
    const frames=[.25,.5,.75].map((t,k)=>{
     const frame=sample(t);
     if(i===1&&capture)g.drawImage(canvas,width*k,height*j);
     stats.brightness=Math.min(stats.brightness,light(frame)/floor);
     return frame;
    });
    for(const other of prior)stats.distinct=Math.min(stats.distinct,diff(other,frames[1]));
    prior.push(frames[1]);
    if(i===1){
     mixer.upload(0,bank[1]);mixer.upload(1,bank[0]);
     stats.reverse=Math.max(stats.reverse,diff(draw(.75,{...style,reverse:true}),frames[0]));
     mixer.upload(0,bank[0]);mixer.upload(1,bank[1]);
    }
   }
  }
  mixer.dispose();return {stats,png:capture?sheet.toDataURL():null};
 },process.argv.includes('--screenshots'));
 console.log(stats);
 if(png){await fs.mkdir('local/review-legion-12',{recursive:true});await fs.writeFile('local/review-legion-12/flow160-blends.png',Buffer.from(png.split(',')[1],'base64'));}
 assert.equal(stats.endpoint,0);assert.equal(stats.manual,0);
 assert(stats.near<.75&&stats.reverse<.05&&stats.adjacent<2.1);
 assert(stats.distinct>.55&&stats.brightness>.54);
}finally{
 await b.close();server.server.closeAllConnections();await new Promise(r=>server.server.close(r));
}
