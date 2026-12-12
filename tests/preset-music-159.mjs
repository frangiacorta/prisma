import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {startRegiaServer} from '../pc/server.mjs';
const startCreativeServer=(port,options)=>startRegiaServer(port,options?.studioRoot);
const root=process.env.QA_OUT,server=process.env.PRISMA_URL?null:await startCreativeServer(0);
const url=process.env.PRISMA_URL||server.url;
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try {
 const p=await b.newPage({viewport:{width:960,height:540},permissions:[]});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  window.AudioContext=class{constructor(){throw Error('audio blocked')}};
  for(const key of ['getDisplayMedia','getUserMedia'])navigator.mediaDevices[key]=async()=>{throw Error('capture blocked')};
 });
 await p.goto(new URL('robots.txt',url).href);
 const catalog=await p.evaluate(async()=>{
  const [{makeMusicProof},{REFERENCE_PRESETS},{readPreset}]=await Promise.all(
   ['music-proof','reference-presets','preset-files'].map(x=>import('./'+x+'.js')));
  const proof=makeMusicProof();
  window.audit=async(file,doc,save)=>proof.draw(readPreset(doc||await (await fetch(file)).text()),save);
  return REFERENCE_PRESETS.map(q=>({slug:q.slug,file:q.file}));
 });
 for(const [i,name] of process.argv.slice(2).entries())catalog.push({slug:'saved-'+i,doc:await fs.readFile(name,'utf8')});
 const records=[],broken=[],weak=[];
 if(root)await fs.mkdir(root,{recursive:true});
 for(const item of catalog){
  if(process.env.ONLY&&!new RegExp(process.env.ONLY).test(item.slug))continue;
  const {slug}=item;
  let result;
  try{
   result=await p.evaluate(([file,doc,save])=>audit(file,doc,save),[item.file,item.doc,!!root]);
   if(root)await fs.writeFile(root+'/'+slug+'.png',Buffer.from(result.image,'base64'));
   delete result.image;
   if(!result.deltas.some(a=>a[1]>45)||!result.cross.some(a=>a[1]>32))weak.push(slug);
  }catch(e){result={error:e.message.slice(0,200)};broken.push(slug);}
  const row={slug,...result};records.push(row);
  if(root)await fs.appendFile(root+'/report.jsonl',JSON.stringify(row)+'\n');
  if(records.length%10===0||row.error)console.log(records.length,slug,row.error||'');
 }
 console.log(JSON.stringify({scenes:records.length,broken,weak,errors:errors.slice(0,3)}));
 assert(records.length>0);assert.deepEqual(errors,[]);assert.deepEqual(broken,[]);assert.deepEqual(weak,[]);
}finally{await b.close();if(server)await new Promise(r=>server.server.close(r));}
