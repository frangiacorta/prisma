import {resetSignals,updateSignals} from './performance-state.js?v=beea9bcd80e2';
import {parameterCatalog, readParameter, writeParameter} from './playground-model.js?v=beea9bcd80e2';

const protocol = 'prisma-td/1';
const rgb = ['r', 'g', 'b'];
const loopback = 'ws://127.0.0.1:9988/';

export function desktopChannels(state) {
 const channels = new Map();
 for (const entry of parameterCatalog(state)) {
  const {path, name, kind, min, max, step} = entry;
  if (kind === 'color') {
   rgb.forEach((channel, i) => channels.set(path + '.' + channel, {
    name: name + ' · ' + channel.toUpperCase(), min: 0, max: 255, step: 1, entry, component: i
   }));
  } else if (['number','boolean','enum'].includes(kind)) {
   channels.set(path, {name, min, max, step, entry});
  }
 }
 // The slot changes when a lamp is removed or reordered. A native rig can
 // follow its chosen lamp by reading this immutable ID from the values DAT.
 for (const [slot, light] of (state.lights || []).entries()) {
  if (!Number.isSafeInteger(light.id) || light.id < 1) continue;
  const path = 'lights.' + slot + '.id';
  channels.set(path, {name:'Luce ' + (slot + 1) + ' · ID', min:light.id, max:light.id, step:1,
   readOnly:true, entry:{path,kind:'number'}});
 }
 return channels;
}

export function channelValue(state, channel) {
 const {entry, component} = channel;
 const value = readParameter(state, entry.path);
 if (component !== undefined) return parseInt(String(value).slice(1 + 2 * component, 3 + 2 * component), 16);
 if (entry.kind === 'enum') return entry.values.indexOf(value);
 return Number(value);
}

export function editChannel(state, channel, value) {
 if (channel.readOnly || !Number.isFinite(value)) return false;
 const {entry, min, max, component} = channel;
 value = Math.max(min, Math.min(max, value));
 if (component !== undefined || entry.kind !== 'number') value = Math.round(value);
 if (channelValue(state, channel) === value) return false;
 if (component !== undefined) {
  const from = 1 + 2 * component, old = readParameter(state, entry.path);
  if (!/^#[a-f\d]{6}$/i.test(old)) return false;
  value = old.slice(0,from) + value.toString(16).padStart(2,'0') + old.slice(from+2);
 } else if (entry.kind === 'enum') value = entry.values[value];
 else if (entry.kind === 'boolean') value = Boolean(value);
 return writeParameter(state, entry, value);
}

// Keep the pairing code scoped to this socket. Presets and account sync carry only artwork.
export function mountTouchDesigner(host) {
 const dialog = document.getElementById('td-dialog'), key = dialog.querySelector('[name=pairing]');
 const bank = dialog.querySelector('[name=deck]'), connect = dialog.querySelector('[data-connect]');
 const picture = dialog.querySelector('[name=picture]');
 const notice = dialog.querySelector('[role=status]');
 let socket, timer, handshake, ready = false, target, topology, context = 0;
 let catalog, previous = {}, lastRevision, lastPhase, lastPlaying, pending = new Map(), frame = 0;
 let thumbnail, encoding = false;
 const savedLabel = connect.textContent;
 function view() {
  return host.view(bank.value);
 }
 function layoutOf(s) {
  return [s.lights,s.forcePoints,s.forcePaths].map(items=>(items||[]).map(item=>item.id).join(',')).join('|')+'|'+s.palette?.length;
 }
 function send(message) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
 }
 function detach(message) {
  const old = socket;
  resetSignals();socket = null; ready = false; target = null; pending.clear();
  clearInterval(timer); clearTimeout(handshake); cancelAnimationFrame(frame); frame = 0;
  if (old) { old.onclose = old.onerror = old.onmessage = old.onopen = null; old.close(); }
  connect.textContent = savedLabel; key.disabled = false;
  picture.checked = false; picture.parentElement.hidden = true;
  notice.textContent = message;
 }
 function sendPicture() {
  if (!picture.checked || encoding || socket?.bufferedAmount > 64000) return;
  const source = host.picture(), peer = socket;
  if (!source?.width || !source.height) return;
  thumbnail ??= document.createElement('canvas');
  const scale = Math.min(1,960/Math.max(source.width,source.height));
  const w = Math.max(1,Math.round(source.width*scale)), h = Math.max(1,Math.round(source.height*scale));
  if (thumbnail.width!==w || thumbnail.height!==h) { thumbnail.width=w; thumbnail.height=h; }
  const ctx=thumbnail.getContext('2d',{alpha:false});
  ctx.fillStyle='#000'; ctx.fillRect(0,0,w,h); ctx.drawImage(source,0,0,w,h);
  encoding = true;
  thumbnail.toBlob(blob=>{
   encoding=false;
   if(blob && blob.size<=512*1024 && ready && peer===socket && picture.checked && peer.bufferedAmount<64000) peer.send(blob);
  },'image/jpeg',.80);
 }
 function sync() {
  if (!ready || socket.bufferedAmount > 300000) return;
  const v = view();
  if (!v) {
   if (target) { target = null; pending.clear(); send({type:'snapshot',context:String(++context),schema:{},values:{}}); }
   return;
  }
  const s = v.state;
  const layout = layoutOf(s);
  const full = target !== s || topology !== layout;
  if (full || lastRevision !== v.revision) {
   if (full) { catalog = desktopChannels(s); target = s; topology = layout; previous = {}; pending.clear(); context++; }
   const values = {}, schema = {};
   for (const [path, channel] of catalog) {
    const number = channelValue(s, channel);
    if (!Number.isFinite(number)) continue;
    if (full) schema[path] = {name:channel.name,min:channel.min,max:channel.max,step:channel.step,...(channel.readOnly?{readOnly:true}:{})};
    if (full || number !== previous[path]) values[path] = previous[path] = number;
   }
   lastRevision = v.revision;
   if (full) send({type:'snapshot',context:String(context),schema,values,phase:v.phase,playing:v.playing});
   else if (Object.keys(values).length) send({type:'set',context:String(context),values});
  }
  if (full || v.phase !== lastPhase || v.playing !== lastPlaying) {
   lastPhase = v.phase; lastPlaying = v.playing;
   send({type:'transport',context:String(context),phase:v.phase,playing:v.playing});
  }
  sendPicture();
 }
 function receive(message) {
  if (!ready) {
   if (message.type !== 'ready' || message.protocol !== protocol) {
    detach('Abbinamento rifiutato. Copia il codice dal componente sul PC.'); return;
   }
   clearTimeout(handshake); ready = true; key.value = '';
   picture.parentElement.hidden = message.frames!==true;
   notice.textContent = 'Collegato al PC. I controlli seguono la scena selezionata.';
   sync(); timer = setInterval(sync, 100); return;
  }
  const v = view();
  if (!v || v.state !== target || message.context !== String(context) || layoutOf(v.state) !== topology) return;
  if(message.type==='inputs'){updateSignals(message.values);return;}
  if (message.type === 'transport' && Number.isFinite(message.phase) && typeof message.playing === 'boolean') {
   host.transport(bank.value, Math.max(0, Math.min(1,message.phase)), message.playing);
  } else if (message.type === 'set' && message.values && typeof message.values === 'object' && !Array.isArray(message.values)) {
   for (const [path,value] of Object.entries(message.values)) {
    const channel = catalog.get(path);
    if (channel && !channel.readOnly && Number.isFinite(value)) pending.set(channel,value);
   }
   if (pending.size && !frame) frame = requestAnimationFrame(() => {
    frame = 0;
    const current = view()?.state;
    if (current && current === target && layoutOf(current) === topology) host.edit(bank.value, pending);
    pending.clear();
   });
  }
 }
 connect.onclick = () => {
  if (socket) { detach('Scollegato.'); return; }
  const token = key.value.trim(); if (!token) { key.focus(); notice.textContent='Inserisci il codice del componente.'; return; }
  try { socket = new WebSocket(loopback); }
  catch { detach('Il browser ha bloccato il collegamento al PC. Controlla i permessi di rete locale.'); return; }
  key.disabled = true; connect.textContent = 'Scollega'; notice.textContent = 'Connessione al componente…';
  handshake = setTimeout(()=>detach('Il componente non risponde. Controlla che sia aperto sul PC e riprova.'), 7000);
  socket.onopen = () => send({type:'hello',protocol,token});
  socket.onmessage = event => {
   if (typeof event.data !== 'string' || event.data.length > 1024*1024) return;
   let m; try { m = JSON.parse(event.data); } catch { return; }
   if (m && typeof m === 'object') receive(m);
  };
  socket.onerror = () => detach('Collegamento non riuscito. Verifica componente, porta 9988 e permesso di rete locale del browser.');
  socket.onclose = () => detach('Connessione chiusa dal componente. Per ricollegarti inserisci il codice.');
 };
 bank.onchange = () => { target = null; pending.clear(); sync(); };
 const open = () => { bank.parentElement.hidden = !host.performing(); dialog.showModal(); };
 document.getElementById('td-open').onclick = open;
 window.addEventListener('pagehide',()=>detach('Scollegato.'));
 // The oscilloscope-style channel readout in the guide uses the same schema,
 // bank and write path as the desktop component, even before pairing.
 let monitorScene,monitorCatalog;
 function selectedChannel(path){
  const scene=view()?.state;if(!scene)return null;
  if(scene!==monitorScene){monitorScene=scene;monitorCatalog=desktopChannels(scene);}
  const channel=monitorCatalog.get(path);return channel&&{scene,channel};
 }
 return {open,probe(path){
  const selected=selectedChannel(path);if(!selected)return null;
  const {scene,channel}=selected;
  return {connected:ready,bank:host.performing()?bank.value:'Studio',value:channelValue(scene,channel),
   min:channel.min,max:channel.max,step:channel.step};
 },adjust(path,value){
  const selected=selectedChannel(path);
  if(selected&&Number.isFinite(value))host.edit(bank.value,[[selected.channel,value]]);
 }};
}
