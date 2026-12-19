import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import {serve} from './worker.mjs';
import {migrate,snapshot} from '../library-transfer.js';
import {newCreation} from '../creative-model.js';
export async function makeEnv(){
 const sql=new DatabaseSync(':memory:');
 for(const name of (await readdir(new URL('./drizzle/',import.meta.url))).filter(x=>x.endsWith('.sql')).sort())sql.exec(await readFile(new URL('./drizzle/'+name,import.meta.url),'utf8'));
 sql.exec(await readFile(new URL('./0005_account.sql',import.meta.url),'utf8'));
 const DB={prepare(query){
  const stmt=sql.prepare(query);let args=[];
  return {bind(...data){args=data.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x);return this;},
    first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args),execute:()=>stmt.columns().length?{results:stmt.all(...args)}:stmt.run(...args)};
 },async batch(jobs){sql.exec('BEGIN');try{const out=jobs.map(j=>j.execute());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 return {DB,PRISMA_PAIR:'d'.repeat(64),OPENAI_API_KEY:'test-placeholder'};
}
const pages='https://frangiacorta.github.io';
const scope='a'.repeat(64);
export const archive={prismaLibrary:1,scope,records:[{id:'one',revision:4,item:{id:'one',name:'Test',state:{playground:{mix:.6},motions:{waves:{enabled:true}}},phase:.3,ratio:1,thumbnail:'data:image/png;base64,QQ=='}},{id:'two',revision:2,item:null}],choices:[{id:'test',saved:true,stamp:12,op:'initial'}]};
test('private migration, two devices, conflicts, revocation and director',async()=>{
 const env=await makeEnv();
 const raw=(path,data,token,origin=pages) =>serve(new Request('https://api.test'+path,{method:data?'POST':'GET',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json','oai-authenticated-user-id':'forged'},body:JSON.stringify(data)}),env,{fetcher:async(url,request)=>{
   assert.equal(url,'https://api.openai.com/v1/responses');
   assert.equal(JSON.parse(request.body).store,false);
   const plan={observation:'Ambra',intent:'Mantieni',memory:'Caldo',action:'hold',source:'A',name:'Prova',changes:[],palette:[],transition:'fade',direction:0,curve:'smooth',seconds:2,blend:1,holdSeconds:8};
   return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(plan)}]}],usage:{input_tokens:321,output_tokens:123}});
 }});
 const api=token=>async(path,data)=>{const res=await raw(path,data,token),out=await res.json();assert.equal(res.status,200,JSON.stringify(out).slice(0,200));return out;};
 assert.equal((await raw('/api/account',undefined,'bad')).status,401);
 assert.equal((await raw('/api/pair',{},env.PRISMA_PAIR,'https://evil.example')).status,403);
 assert.equal((await raw('/api/pair',{},scope)).status,401);
 const a=api((await api(env.PRISMA_PAIR)('/api/pair',{})).token),b=api((await api(env.PRISMA_PAIR)('/api/pair',{})).token);
 await assert.rejects(migrate(archive,a,()=>{},async()=>{throw Error('interrupted');}));
 assert.equal((await b('/api/account')).ready,false);
 const preset=client=>cmd=>client('/api/presets',cmd);
 await assert.rejects(preset(b)({action:'write',scope,id:'one',base:4,item:null,operation:'edit'}));
 assert.deepEqual(await migrate(archive,a),archive);
 assert.deepEqual(await snapshot(preset(b)),archive);
 const item={...archive.records[0].item,name:'B'};
 const edit={action:'write',id:'one',operation:'update-1',item,scope,base:4};
 assert.equal((await preset(b)(edit)).revision,5);
 assert.equal((await preset(a)({...edit,operation:'update-2'})).conflict,true);
 assert.equal((await snapshot(preset(a))).records[0].item.name,'B');
 await preset(a)({action:'moodboard',scope,changes:[{id:'test',saved:false,stamp:100,op:'op'}]});
 assert.equal((await snapshot(preset(b))).choices[0].saved,false);
 await assert.rejects(preset(a)({action:'index',scope:'wrong'}));
 assert.equal((await a('/api/assistant/status')).available,true);
 const session=await a('/api/director/session',{});
 const jpeg=Buffer.alloc(120);jpeg[0]=255;jpeg[1]=216;
 const decision=await a('/api/director',{session:session.id,frames:Array(2).fill('data:image/jpeg;base64,'+jpeg.toString('base64')),decks:{A:{name:'A',state:newCreation()},B:{name:'B',state:newCreation()}},brief:'Prova.',memory:'',history:[],mix:0,stats:{}});
 assert.equal(decision.usage.attempts,1);
 assert.equal((await b('/api/director/stop',{session:session.id})).stopped,true);
 await a('/api/unpair',{});await assert.rejects(a('/api/account'));
 assert.equal((await b('/api/account')).ready,true);
});
