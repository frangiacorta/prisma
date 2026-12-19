import {syncLikes} from './mood-likes.mjs';
const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const failure = (message,status=400) => Object.assign(Error(message),{status});
const validId = id => typeof id === 'string' && /^[a-z\d_.-]{1,100}$/i.test(id);
const MAX_BYTES = 8 * 1024 * 1024;
const encoder = new TextEncoder();

async function readCommand(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw failure('Formato non valido.',415);
  if (Number(request.headers.get('content-length')) > MAX_BYTES) throw failure('Preset troppo grande.',413);
  const reader = request.body?.getReader();
  if (!reader) throw failure('Richiesta vuota.');
  const decoder = new TextDecoder();
  let bytes = 0, text = '';
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) {await reader.cancel();throw failure('Preset troppo grande.',413);}
      text += decoder.decode(value,{stream:true});
    }
    return JSON.parse(text + decoder.decode());
  } catch (error) {
    if (error.status) throw error;
    throw failure('Richiesta non valida.');
  } finally {reader.releaseLock();}
}

async function pack(item,id) {
  if (!item || item.id !== id || !item.state || typeof item.state !== 'object' || Array.isArray(item.state)
    || typeof item.name !== 'string' || item.name.length > 100 || !Number.isFinite(item.ratio) || !Number.isFinite(item.phase)
    || typeof item.thumbnail !== 'string' || !/^data:image\/(?:webp|png);base64,[a-z\d+/=]+$/i.test(item.thumbnail))
    throw failure('Il preset non è valido.');
  const zipped = await new Response(new Blob([JSON.stringify(item)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  if (zipped.byteLength > 1900000) throw failure('Questo preset supera lo spazio disponibile per una singola scena. Conservalo anche in JSON.',413);
  return zipped;
}

async function materialize(row) {
  if (!row) return null;
  const item = row.payload == null ? null : await new Response(new Blob([new Uint8Array(row.payload)]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  return {id:row.id,revision:row.revision,item};
}

export async function handlePresets(request,env) {
  const owner = request.headers.get('oai-authenticated-user-id'), origin = new URL(request.url).origin;
  if (!owner) return json({error:'Accedi con il tuo account per aprire i preset.'},401);
  if (request.method !== 'POST') return json({error:'Metodo non disponibile.'},405);
  if (request.headers.get('origin') !== origin || request.headers.get('x-prisma-library') !== '1') return json({error:'Collegamento non valido.'},403);
  if (!env.DB) return json({error:'La libreria privata non è disponibile.'},503);
  try {
    const body = await readCommand(request);
    if (!body || typeof body !== 'object') throw failure('Richiesta non valida.');
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode('prisma-library:'+owner)));
    const scope = env.PRISMA_LIBRARY_SCOPE || Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('');
    if (body.action === 'identity') return json({scope});
    if (body.scope !== scope) throw failure('Account cambiato. Riapri la libreria con il tuo account.',403);
    if(body.action==='moodboard')return json(await syncLikes(env.DB,owner,body.changes));
    if (body.action === 'index') {
      const after = body.after || '';
      if (after && !validId(after)) throw failure('Pagina non valida.');
      const {results} = await env.DB.prepare('SELECT id, revision FROM saved_presets WHERE owner=? AND id>? ORDER BY id LIMIT 200').bind(owner,after).all();
      return json({rows:results,next:results.length === 200 ? results.at(-1).id : ''});
    }
    if (!validId(body.id)) throw failure('Preset non valido.');
    const current = () => env.DB.prepare('SELECT id, revision, operation, payload FROM saved_presets WHERE owner=? AND id=?').bind(owner,body.id).first();
    if (body.action === 'read') return json({record:await materialize(await current())});
    if (body.action !== 'write') throw failure('Operazione non disponibile.',404);
    if (!Number.isSafeInteger(body.base) || body.base < 0 || !validId(body.operation)) throw failure('Versione non valida.');
    const payload = body.item === null ? null : await pack(body.item,body.id);
    // Both branches compare atomically. An old offline edit cannot resurrect a deletion.
    const changed = body.base === 0
      ? await env.DB.prepare('INSERT INTO saved_presets (owner,id,revision,operation,payload) VALUES(?,?,1,?,?) ON CONFLICT(owner,id) DO NOTHING RETURNING revision').bind(owner,body.id,body.operation,payload).first()
      : await env.DB.prepare('UPDATE saved_presets SET revision=revision+1,operation=?,payload=? WHERE owner=? AND id=? AND revision=? RETURNING revision').bind(body.operation,payload,owner,body.id,body.base).first();
    if (changed) return json({revision:changed.revision});
    const row = await current();
    if (row?.operation === body.operation) return json({revision:row.revision});
    return json({conflict:true,record:await materialize(row)});
  } catch (error) {
    return json({error:error.status ? error.message : 'La libreria privata non ha completato la richiesta.'},error.status || 503);
  }
}

export {readCommand,pack};
