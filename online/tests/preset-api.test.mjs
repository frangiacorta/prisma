import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {handlePresets} from '../lib/preset-api.mjs';
export const SITE = 'https://prisma-regia.francesco-gioia.chatgpt.site';
export const PAGES = 'https://frangiacorta.github.io';
export async function presetDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(await readFile(new URL('../drizzle/0003_preset_library.sql',import.meta.url),'utf8'));
  const env = {DB:{prepare(sql){
    const statement=sqlite.prepare(sql);
    return {bind(...values){
      const bindings=values.map(value=>value instanceof ArrayBuffer ? new Uint8Array(value) : value);
      return {first:()=>statement.get(...bindings),all:()=>({results:statement.all(...bindings)})};
    }};
  }}};
  const call = (command,owner='first',origin=SITE,extra={}) => handlePresets(new Request(SITE+'/api/presets',{
    method:'POST',headers:{'Content-Type':'application/json','Origin':origin,'X-Prisma-Library':'1',...(owner?{'oai-authenticated-user-id':owner}:{}),...extra},body:JSON.stringify(command)
  }),env);
  return {call,sqlite,env};
}
export const example = {id:'sample-1',name:'Scena di prova',date:'2026-12-03T13:00:00Z',ratio:16/9,phase:2,state:{volume:.8,seed:42},thumbnail:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9lAT8AAAAASUVORK5CYII='};
export async function checkPresetApi(){
  const {call,sqlite}=await presetDatabase();
  try{
    assert.equal((await call({action:'identity'},'')).status,401);
    assert.equal((await call({action:'identity'},'first',PAGES)).status,403);
    const {scope}=await (await call({action:'identity'})).json();
    const c=async command=>(await call({...command,scope})).json();
    const write={action:'write',id:example.id,base:0,operation:'op-1',item:example};
    assert.deepEqual(await c(write),{revision:1});
    assert.deepEqual(await c(write),{revision:1});
    assert.equal((await call({...write,scope},'second')).status,403);
    const scope2=(await (await call({action:'identity'},'second')).json()).scope;
    assert.deepEqual(await (await call({action:'index',scope:scope2},'second')).json(),{rows:[],next:''});
    assert.deepEqual(await c({action:'read',id:example.id}),{record:{id:example.id,item:example,revision:1}});
    assert.equal((await c({...write,operation:'op-2'})).conflict,true);
    assert.deepEqual(await c({...write,base:1,item:null,operation:'op-delete'}),{revision:2});
    assert.deepEqual(await c({...write,base:1,operation:'stale-edit'}),{conflict:true,record:{id:example.id,revision:2,item:null}});
  }finally{sqlite.close();}
}
if(import.meta.url===new URL(process.argv[1],'file:').href || process.argv[1]?.replaceAll('\\','/').endsWith('/preset-api.test.mjs')){
  await checkPresetApi();console.log('Account isolation, optimistic edits, retry and deletion verified.');
}
