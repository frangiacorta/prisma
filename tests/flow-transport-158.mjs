import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
const url=process.env.PRISMA_URL;
const server=url?null:await startCreativeServer(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 const p=await b.newPage();
 await p.goto(new URL('robots.txt',url||server.url).href);
 const results=await p.evaluate(async()=>{
  const [{PlaygroundMixer},{MIX_CHOICES},{normalizeFlow,flowTiming}]=await Promise.all([
   import('./playground-mixer.js'),import('./playground-model.js'),import('./flow-model.js')
  ]);
  const width=240,height=144;
  function paint(id){
   const c=document.createElement('canvas');c.width=width;c.height=height;
   const g=c.getContext('2d');g.fillStyle=id?'#0c1820':'#110924';g.fillRect(0,0,width,height);
   for(let i=0;i<34;i++){
    const a=2*Math.PI*i/34,r=id?42+25*Math.sin(a*3):63;
    g.fillStyle=id?'#f9764e':'#64b9ea';g.beginPath();g.arc((id?132:107)+r*Math.cos(a),72+.72*r*Math.sin(a),id?4+i%6:8,0,Math.PI*2);g.fill();
   }
   return c;
  }
  const m=new PlaygroundMixer(document.createElement('canvas')),gl=m.gl;
  m.upload(0,paint(0));m.upload(1,paint(1));
  const diff=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/a.length;
  const draw=(mix,c={})=>{
   const out=new Uint8Array(width*height*4);
   m.draw({mix,master:1,transition:'fade',...c},width,height);
   gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,out);
   if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL');
   return out;
  };
  const endpoints=[draw(0),draw(1)],rows=[],unique=new Set();
  for(const [id] of MIX_CHOICES){
   const field=MIX_CHOICES.findIndex(pair=>pair[0]===id)>=7;
   for(const reverse of field?[false,true]:[false]){
    const c=field?{flow:{enabled:true,mixForce:.68},flowMixStyle:{id,angle:.5,seed:27,pitch:.6,source:[.46,.57],target:[.59,.48],amount:.6,reverse}}:{transition:id};
    const a=draw(.0001,c),b=draw(.9999,c),mid=draw(.5,c);
    const audio=draw(.5,{...c,flowSignal:{low:.6,high:.4,kick:.86,onset:.66}});
    const fingerprint=mid.reduce((n,x)=>Math.imul(n^x,16777619)>>>0,2166136261);unique.add(fingerprint);
    if(!reverse&&field&&diff(draw(.5,{transition:id}),draw(.5))<1)throw Error('manual '+id);
    rows.push({id,reverse,jump:Math.max(diff(a,endpoints[0]),diff(b,endpoints[1])),delta:diff(mid,endpoints[0]),reaction:field?diff(mid,audio):null});
   }
  }
  const slow=flowTiming(normalizeFlow({mixLength:2})),fast=flowTiming(normalizeFlow({mixLength:.25}));
  m.dispose();return {rows,unique:unique.size,ratio:slow.transition/fast.transition,sameHold:slow.hold===fast.hold};
 });
 for(const row of results.rows){
  assert(row.jump<.55&&row.delta>1,JSON.stringify(row));
  if(row.reaction!=null)assert(row.reaction>.15,JSON.stringify(row));
 }
 assert(results.unique>=21);assert.equal(results.ratio,8);assert.ok(results.sameHold);
 console.log('Mix OK',results.rows.length,'passaggi, scarto medio massimo agli estremi',Math.max(...results.rows.map(r=>r.jump)).toFixed(3));
}finally{await b.close();if(server){server.server.closeAllConnections();await new Promise(r=>server.server.close(r));}}
