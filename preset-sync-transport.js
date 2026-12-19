import {configured,privateTransport} from './private-cloud.js?v=0ed022db8ea9';
// The private Site authenticates the visitor. GitHub never receives a login token.
export const SITE_ORIGIN = 'https://prisma-regia.francesco-gioia.chatgpt.site';
const PAGES_ORIGIN = 'https://frangiacorta.github.io';
const CHANNEL = 'prisma-preset-library/1';
const GRANT = 'prisma-preset-bridge-authorized';
const bridgeUrl = SITE_ORIGIN + '/preset-bridge.html';

async function siteRequest(command) {
  const response = await fetch('/api/presets', {
    method:'POST', credentials:'same-origin', cache:'no-store', redirect:'error',
    headers:{'Content-Type':'application/json','X-Prisma-Library':'1'},
    body:JSON.stringify(command), signal:AbortSignal.timeout(30000)
  });
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('Accedi al Site privato per sincronizzare.');
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Libreria non disponibile. Riprova.');
  return data;
}

export function servePresetBridge(button, status) {
  const embedded = window.parent !== window, peer = embedded ? window.parent : window.opener;
  const send = data => peer?.postMessage({channel:CHANNEL,...data}, PAGES_ORIGIN);
  let allowed = false;
  const authorize = async () => {
    try {
      await siteRequest({action:'identity'});
      allowed = true;
      try { localStorage.setItem(GRANT,'1'); } catch {}
      button.hidden = true;
      status.textContent = 'Libreria collegata. Torna a Prisma su GitHub e lascia aperta questa finestra.';
      send({type:'ready'});
    } catch (error) {status.textContent = error.message; button.disabled = false; send({type:'unavailable'});}
  };
  if (!peer) {
    button.hidden = true;
    status.textContent = 'Torna alla scheda di Prisma su GitHub e premi di nuovo Collega libreria. Ora il Site conosce il tuo accesso.';
    return;
  }
  button.onclick = () => {button.disabled = true; void authorize();};
  window.addEventListener('message', async event => {
    const data = event.data;
    if (event.origin !== PAGES_ORIGIN || event.source !== peer || data?.channel !== CHANNEL) return;
    if (data.type === 'ping') { if (allowed) send({type:'ready'}); return; }
    if (!allowed || data.type !== 'request' || typeof data.id !== 'string') return;
    try { send({type:'result',id:data.id,value:await siteRequest(data.command)}); }
    catch (error) {send({type:'result',id:data.id,error:error.message});}
  });
  let previous = false;
  try { previous = localStorage.getItem(GRANT) === '1'; } catch {}
  if (previous) void authorize();
  else if (embedded) send({type:'unavailable'});
}

export function createPresetTransport(onConnection) {
  return configured()?privateTransport(onConnection):createSiteTransport(onConnection);
}
export function createSiteTransport(onConnection) {
  const localSite = location.origin === SITE_ORIGIN;
  const supported = localSite || location.origin === PAGES_ORIGIN;
  let peer = null, frame = null, connected = localSite, timer = null;
  const requests = new Map();
  function reset() {
    clearTimeout(timer);
    for (const [id,request] of requests) {clearTimeout(request.timer); request.reject(Error('Collegamento interrotto. Ricollega la libreria.')); requests.delete(id);}
    frame?.remove();frame = null;peer = null;connected = localSite;
  }
  window.addEventListener('message', event => {
    const data = event.data;
    if (!peer || event.origin !== SITE_ORIGIN || event.source !== peer || data?.channel !== CHANNEL) return;
    if (data.type === 'ready') {
      clearTimeout(timer);
      if (!connected) {connected = true;onConnection(true);}
    } else if (data.type === 'unavailable') {
      if (frame) {reset();onConnection(false);}
    } else if (data.type === 'result') {
      const request = requests.get(data.id);
      if (!request) return;
      clearTimeout(request.timer); requests.delete(data.id);
      if (data.error) request.reject(Error(data.error)); else request.resolve(data.value);
    }
  });
  return {
    supported,localSite,
    get connecting() {return !!peer&&!connected&&!peer.closed;},
    get connected() {return connected && (localSite || peer && !peer.closed);},
    connect(interactive) {
      if (localSite) {onConnection(true);return;}
      if (!supported) return;
      if (peer && !peer.closed && !frame) {if (interactive) peer.focus();return;}
      reset();
      if (interactive) {
        peer = window.open(bridgeUrl,'prisma_private_library','popup,width=460,height=420');
        if (!peer) throw Error('Consenti la finestra del Site per collegare la libreria.');
        timer = setTimeout(()=>{if(!connected){reset();onConnection(false);}},90000);
      } else {
        frame = document.createElement('iframe');frame.hidden = true;frame.title = 'Libreria privata Prisma';
        frame.src = bridgeUrl;document.body.append(frame);peer = frame.contentWindow;
        timer = setTimeout(()=>{if(!connected){reset();onConnection(false);}},7000);
      }
    },
    request(command) {
      if (localSite) return siteRequest(command);
      if (!this.connected) return Promise.reject(Error('Collega la libreria al Site privato.'));
      const id = crypto.randomUUID();
      return new Promise((resolve,reject) => {
        const timer = setTimeout(()=>{requests.delete(id);reset();onConnection(false);reject(Error('Il Site non risponde. Ricollega la libreria.'));},35000);
        requests.set(id,{resolve,reject,timer});
        peer.postMessage({channel:CHANNEL,type:'request',id,command},SITE_ORIGIN);
      });
    }
  };
}
