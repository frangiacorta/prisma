// Public code only. Bind DB to a private D1 database. No client-supplied identity headers.
import {handlePresets, pack, readCommand} from './lib/preset-api.mjs';
import {handleDirector} from './director-api.mjs';
import {syncLikes} from './lib/mood-likes.mjs';
const pages = 'https://frangiacorta.github.io';
const owner = 'prisma-private';
const email = 'owner@prisma.invalid';
const json = (data,status=200)=>Response.json(data,{status});
const fail = (error,status=400)=>json({error},status);
const hex = bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const random = ()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const sha = async value=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));
const valid = id=>typeof id==='string' && /^[a-z\d_.-]{1,100}$/i.test(id);

async function restore(req,db,account) {
  const cmd=await readCommand(req);
  if (!cmd || !/^[a-f0-9]{64}$/.test(cmd.scope)) return fail('Identità mancante.');
  if (account && account.scope!==cmd.scope) return fail('Archivio di un altro account.',403);
  if (account?.ready) return fail('Migrazione già completata.',409);
  if(cmd.action==='begin'){
    await db.prepare('INSERT OR IGNORE INTO prisma_account(id,scope) VALUES(1,?)').bind(cmd.scope).run();
    return json({started:true});
  }
  if(!account)return fail('Importazione non avviata.',409);
  if(cmd.action==='restore'){
    const {id,revision,item}=cmd.record||{};
    if(!valid(id)||!Number.isSafeInteger(revision)||revision<1)return fail('Record non valido.');
    const payload=item===null?null:await pack(item,id);
    // A restart never overwrites a concurrent write or resurrects a deleted preset.
    await db.prepare('INSERT INTO saved_presets(owner,id,revision,operation,payload) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM prisma_account WHERE id=1 AND ready=0 AND scope=?) ON CONFLICT(owner,id) DO UPDATE SET revision=excluded.revision,operation=excluded.operation,payload=excluded.payload WHERE excluded.revision>saved_presets.revision')
      .bind(owner,id,revision,crypto.randomUUID(),payload,cmd.scope).run();
    return json({stored:true});
  }
  if(cmd.action==='likes')return json(await syncLikes(db,owner,cmd.changes));
  if(cmd.action==='finish'){
    if(!Number.isSafeInteger(cmd.records)||!Number.isSafeInteger(cmd.likes))return fail('Controllo mancante.');
    const row=await db.prepare('UPDATE prisma_account SET ready=1 WHERE id=1 AND scope=? AND ready=0 AND (SELECT COUNT(*) FROM saved_presets WHERE owner=?)=? AND (SELECT COUNT(*) FROM moodboard_likes WHERE owner=?)=? RETURNING ready')
      .bind(cmd.scope,owner,cmd.records,owner,cmd.likes).first();
    return row?json({ready:true}):fail('Conteggi diversi. Nessun passaggio effettuato.',409);
  }
  return fail('Operazione sconosciuta.');
}
async function route(req,env,options){
  const url=new URL(req.url),path=url.pathname,db=env.DB;
  if(!db||!env.PRISMA_PAIR || !/^[a-f0-9]{64}$/.test(env.PRISMA_PAIR))return fail('Servizio da configurare.',503);
  const auth=req.headers.get('authorization')||'';
  if(!/^Bearer [a-f0-9]{64}$/.test(auth))return fail('Collega il dispositivo.',401);
  const digest=await sha(auth.slice(7));
  if(path==='/api/pair' && req.method==='POST'){
    if(digest!==await sha(env.PRISMA_PAIR))return fail('Codice non valido.',401);
    const token=random(), expires=Date.now()+30*86400000;
    await db.batch([db.prepare('DELETE FROM prisma_devices WHERE expires<=?').bind(Date.now()),db.prepare('INSERT INTO prisma_devices(digest,expires) VALUES(?,?)').bind(await sha(token),expires)]);
    return json({token,expires});
  }
  if(!await db.prepare('SELECT digest FROM prisma_devices WHERE digest=? AND expires>?').bind(digest,Date.now()).first())return fail('Accesso scaduto. Ricollega il dispositivo.',401);
  if(path==='/api/unpair' && req.method==='POST'){
    await db.prepare('DELETE FROM prisma_devices WHERE digest=?').bind(digest).run();
    return json({revoked:true});
  }
  const account=await db.prepare('SELECT scope,ready FROM prisma_account WHERE id=1').first();
  if(path==='/api/account' && req.method==='GET')return json({ready:!!account?.ready,scope:account?.scope,ai:!!env.OPENAI_API_KEY});
  if(path==='/api/import' && req.method==='POST')return restore(req,db,account);
  // Only expose reads during migration. The old revision space and browser bindings must survive.
  if(path==='/api/presets' && !account?.ready){
    if(!account)return fail('Importa la libreria prima di sincronizzare.',409);
    const body=await readCommand(req);
    if(!['identity','index','read'].includes(body?.action) && !(body?.action==='moodboard' && body.changes?.length===0))return fail('Verifica in corso.',409);
    req=new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  }
  if(!['/api/presets','/api/assistant/status','/api/director/session','/api/director','/api/director/stop'].includes(path))return fail('Percorso inesistente.',404);
  const headers=new Headers({'oai-authenticated-user-id':owner,'oai-authenticated-user-email':email,
    'origin':url.origin,'x-prisma-library':'1','x-prisma-assistant':'same-origin'});
  for(const name of ['content-type','content-length'])if(req.headers.has(name))headers.set(name,req.headers.get(name));
  const internal=new Request(req,{headers});
  return path==='/api/presets'?handlePresets(internal,{DB:db,PRISMA_LIBRARY_SCOPE:account.scope}):
    handleDirector(internal,{DB:db,PRISMA_DIRECTOR_OWNER_EMAIL:email,OPENAI_API_KEY:env.OPENAI_API_KEY},options);
}
export async function serve(req,env,options){
  if(req.headers.get('origin')!==pages)return fail('Origine non abilitata.',403);
  let result;
  try{
    result=req.method==='OPTIONS'?new Response(null,{status:204}):await route(req,env,options);
  }catch(e){result=fail(e.status?e.message:'Richiesta interrotta.',e.status||503);}
  const headers=new Headers(result.headers);
  for(const [k,v] of Object.entries({'Access-Control-Allow-Origin':pages,'Vary':'Origin',
    'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type',
    'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff'}))headers.set(k,v);
  return new Response(result.body,{headers,status:result.status});
}
export default {fetch:(req,env)=>serve(req,env)};
