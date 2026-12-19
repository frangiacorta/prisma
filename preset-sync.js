import {createPresetTransport} from './preset-sync-transport.js?v=0ed022db8ea9';
import {favoriteName} from './preset-files.js?v=0ed022db8ea9';

const LEGACY = 'prisma-favorites-v2';
const ENABLED = 'prisma-preset-sync-enabled';
const newChange = () => crypto.randomUUID();
const validThumbnail = src => typeof src === 'string' && /^data:image\/(?:webp|png);base64,[a-z\d+/=]+$/i.test(src);
const valid = item => item && typeof item.id === 'string' && item.state && validThumbnail(item.thumbnail);
const pending = (item,id,revision=0) => ({id,item,revision,change:newChange()});
function legacyPresets() {
  try {return JSON.parse(localStorage.getItem(LEGACY) || '[]').filter(valid);} catch {return [];}
}
function requestValue(request) {
  return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
}
function transactionEnd(tx) {
  return new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error || Error('Scrittura interrotta.'));});
}

async function openStore() {
  const request = indexedDB.open('prisma-preset-library',1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('records',{keyPath:'id'});
    request.result.createObjectStore('settings');
  };
  const db = await requestValue(request), tx = db.transaction(['settings','records'],'readwrite'), end = transactionEnd(tx);
  const settings = tx.objectStore('settings'), records = tx.objectStore('records');
  if (!await requestValue(settings.get('imported-v2'))) {
    for (const original of legacyPresets()) {
      const item = {...original,name:favoriteName(original),ratio:original.ratio || 1,phase:original.phase || 0};
      records.put(pending(item,item.id));
    }
    settings.put(true,'imported-v2');
  }
  await end;
  return {
    all:()=>requestValue(db.transaction('records').objectStore('records').getAll()),
    async bindAccount(scope) {
      const tx = db.transaction('settings','readwrite'), end = transactionEnd(tx), store = tx.objectStore('settings');
      const saved = await requestValue(store.get('scope'));
      if (!saved) store.put(scope,'scope');
      await end;
      if (saved && saved !== scope) throw Error('Questa libreria locale è collegata a un altro account. Rientra con lo stesso account o usa un altro profilo del browser.');
    },
    async update(id,edit) {
      const tx = db.transaction('records','readwrite'), end = transactionEnd(tx), store = tx.objectStore('records');
      const rows = edit(await requestValue(store.get(id))) || [];
      for (const row of rows) store.put(row);
      await end;return rows;
    }
  };
}

// Keep late edits made during a request, and keep both versions on a collision.
export function reconcileWrite(sent,latest,answer) {
  if (!latest || latest.revision !== sent.revision) return [];
  if (!answer.conflict) {
    if (!latest.change) return [];
    return [{...latest,revision:answer.revision,change:latest.change === sent.change ? '' : latest.change}];
  }
  if (!latest.change) return [];
  const remote = answer.record || {id:sent.id,revision:0,item:null};
  const rows = [{...remote,change:''}];
  if (latest.item && JSON.stringify(latest.item) !== JSON.stringify(remote.item)) {
    const id = newChange(), item = {...latest.item,id,name:favoriteName(latest.item).slice(0,72)+' · copia locale'};
    rows.push(pending(item,id));
  }
  return rows;
}

export function mountPresetSync({panel,button,status,onChange}) {
  let items = new Map(legacyPresets().map(item=>[item.id,pending(item,item.id)]));
  let store, enabled = false, running = null, last = '', error = '', requiresLink = false, writes = 0;
  let queued = false, scheduled, channel;
  try {enabled = localStorage.getItem(ENABLED) === '1';} catch {}
  const transport = createPresetTransport(connected => {
    requiresLink = !connected;
    if (connected) {enabled = true;try {localStorage.setItem(ENABLED,'1');} catch {} schedule();}
    renderStatus();
  });
  if (transport.localSite) enabled = true;
  if(location.origin==='https://frangiacorta.github.io'){
    const a=document.createElement('a');a.href='./account.html';a.textContent='Dispositivi e backup';a.style.color='inherit';
    panel.querySelector('div')?.append(a);
  }
  const pendingCount = () => [...items.values()].filter(row=>row.change).length;
  function renderStatus() {
    const count = pendingCount(), linked = enabled && transport.connected;
    panel.hidden = !transport.supported;
    button.textContent = linked ? 'Sincronizza ora' : 'Collega libreria';
    button.disabled = !!running;
    if (writes) status.textContent = 'Salvataggio sul dispositivo…';
    else if (error) status.textContent = error;
    else if (running) status.textContent = 'Sincronizzazione in corso…';
    else if (linked && last && !count) status.textContent = 'Sincronizzata alle '+last;
    else if (linked && count) status.textContent = count+' modifiche da sincronizzare';
    else if (enabled && !linked && !requiresLink && !last) status.textContent = 'Collegamento alla libreria…';
    else if (requiresLink || enabled && !linked) status.textContent = 'Preset su questo dispositivo. Ricollega la libreria per sincronizzarli.';
    else status.textContent = 'Ritrova i progetti su tutti i tuoi dispositivi.';
  }
  const reload = async () => {if (store) items = new Map((await store.all()).map(row=>[row.id,row]));};
  const ready = openStore().then(async db=>{
    store = db;await reload();onChange();renderStatus();
    if (enabled && transport.supported) transport.connect(false);
  }).catch(()=>{error='Archivio del browser non disponibile. I preset restano nella galleria locale.';renderStatus();});
  const apply = async (id,edit) => {
    const rows = await store.update(id,edit);
    for (const row of rows) items.set(row.id,row);
    if (rows.length) channel?.postMessage('changed');
    return rows;
  };
  async function localEdit(id,edit) {
    writes++;renderStatus();
    try {
      await ready;
      if (store) {
        await apply(id,row=>[pending(edit(row?.item),id,row?.revision || 0)]);
      } else {
        const item = edit(items.get(id)?.item), next = new Map(items);
        next.set(id,pending(item,id));
        localStorage.setItem(LEGACY,JSON.stringify([...next.values()].map(row=>row.item).filter(Boolean)));
        items = next;
      }
    } finally {writes--;renderStatus();}
    schedule();
  }
  function schedule() {
    if (!enabled || !store || !transport.connected) return;
    if (running) {queued=true;return;}
    clearTimeout(scheduled);scheduled=setTimeout(()=>void sync(),160);
  }
  async function synchronize() {
    await ready;
    if (!store || !transport.connected) return;
    const {scope} = await transport.request({action:'identity'});
    await store.bindAccount(scope);
    const call = command=>transport.request({...command,scope});
    let remoteChanged = false, conflicts = 0, after = '', firstFailure;
    const push = async sent => {
      const answer = await call({action:'write',id:sent.id,base:sent.revision,operation:sent.change,item:sent.item});
      const rows = await apply(sent.id,latest=>reconcileWrite(sent,latest,answer));
      if (answer.conflict && rows.length) {remoteChanged=true;conflicts++;if (rows.length > 1) queued = true;}
      if (!answer.conflict && rows.some(row=>row.change)) queued = true;
    };
    for (const sent of (await store.all()).filter(row=>row.change)) {
      try {await push(sent);} catch(failure) {firstFailure ||= failure;}
    }
    do {
      const page = await call({action:'index',after});
      for (const entry of page.rows) {
        const cached = items.get(entry.id);
        if (cached?.change || cached && cached.revision >= entry.revision) continue;
        const {record} = await call({action:'read',id:entry.id});
        if (!record || record.item && !valid(record.item)) continue;
        const rows = await apply(entry.id,latest=>{
          if (latest?.change || latest && latest.revision >= record.revision) return [];
          return [{...record,change:''}];
        });
        if (rows.length) remoteChanged = true;
      }
      after = page.next;
    } while(after);
    if (remoteChanged) onChange();
    if (firstFailure) throw firstFailure;
    last = new Date().toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
    if (conflicts) error = 'Modifiche simultanee riconciliate. Le versioni diverse sono conservate.';
  }
  async function sync() {
    if (running) return running;
    if (!enabled || !transport.connected || !store) {renderStatus();return;}
    error='';running=synchronize().catch(failure=>{error=failure.message || 'Connessione interrotta. I preset sono sul dispositivo.';});
    renderStatus();
    try {await running;} finally {running=null;renderStatus();if (queued) {queued=false;schedule();}}
  }
  button.onclick = () => {
    error='';
    if (transport.connected) {enabled=true;void sync();return;}
    try {transport.connect(true);status.textContent='Completa il collegamento nella nuova finestra.';}
    catch(failure) {error=failure.message;renderStatus();}
  };
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel('prisma-preset-library');
    channel.onmessage=async()=>{await ready;await reload();onChange();renderStatus();if(pendingCount())schedule();};
  }
  function resume(){
    if(enabled&&transport.supported&&!transport.connected&&!transport.connecting&&store){
      try{transport.connect(false);}catch{requiresLink=true;renderStatus();}
    }else schedule();
  }
  window.addEventListener('online',resume);
  window.addEventListener('focus',resume);
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) resume();});
  setInterval(()=>{if (!document.hidden && (transport.privateCloud || panel.closest('dialog')?.open)) {schedule();renderStatus();}},45000);
  renderStatus();
  return {
    list:()=>[...items.values()].map(row=>row.item).filter(Boolean),
    put:item=>localEdit(item.id,()=>item),
    async replaceOpened(original,item){
      // Check the old value *inside* the IndexedDB transaction. Another tab or
      // device may have replaced or removed it since the project was opened.
      const copy={...item,id:newChange(),name:favoriteName(item).slice(0,68)+' · copia locale'};
      const matches=value=>!!value&&JSON.stringify(value)===JSON.stringify(original);
      await ready;
      if(!store){
        const next=matches(items.get(original.id)?.item)?item:copy;
        await localEdit(next.id,()=>next);return next;
      }
      const [row]=await apply(original.id,current=>matches(current?.item)?
        [pending(item,original.id,current.revision||0)]:[pending(copy,copy.id)]);
      renderStatus();schedule();return row.item;
    },remove:id=>localEdit(id,()=>null),
    rename:(id,name)=>localEdit(id,item=>item ? {...item,name} : null),
    opened(){renderStatus();schedule();}
  };
}
