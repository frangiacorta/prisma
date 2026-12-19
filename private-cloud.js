import {CLOUD_ORIGIN} from './cloud-config.js?v=0c194c4c59e0';
export const CLOUD_PAGE='https://frangiacorta.github.io/prisma/account.html';
const key='prisma-private-device-v1';
export const configured=()=>typeof location!=='undefined' && location.origin==='https://frangiacorta.github.io' && /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(CLOUD_ORIGIN);
function device(){
  try{const x=JSON.parse(localStorage.getItem(key));if(x?.host===CLOUD_ORIGIN && configured())return x;}catch{}
}
export const linked=()=>!!device()?.token;
export const migrated=()=>!!device()?.ready;
async function call(path,opts={},token=device()?.token){
  if(!configured())throw Error('Servizio privato non ancora attivato.');
  if(!token)throw Error('Collega il dispositivo.');
  const headers={'Authorization':'Bearer '+token};
  if(opts.body)headers['Content-Type']='application/json';
  return fetch(CLOUD_ORIGIN+path,{...opts,headers,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:opts.signal||AbortSignal.timeout(35000)});
}
export async function cloudJSON(path,data,token){
  const res=await call(path,data?{method:'POST',body:JSON.stringify(data)}:{},token);
  const out=await res.json();
  if(!res.ok)throw Error(out.error||'Servizio non disponibile.');
  return out;
}
export async function pair(code){
  const result=await cloudJSON('/api/pair',{},code);
  localStorage.setItem(key,JSON.stringify({...result,host:CLOUD_ORIGIN,ready:migrated()}));
}
export async function activate(){
  const info=await cloudJSON('/api/account');
  if(info.ready)localStorage.setItem(key,JSON.stringify({...device(),ready:true}));
  return info;
}
export async function unpair(){
  const res=await call('/api/unpair',{method:'POST'});
  if(!res.ok&&res.status!==401)throw Error('Impossibile revocare il dispositivo. Riprova.');
  localStorage.removeItem(key);
}
export const directorFetch=(path,opts)=>linked()?call(path,opts):fetch(path,opts);
export function privateTransport(onConnection){
  const active=migrated();
  return {
    supported:true,localSite:active,privateCloud:true,
    get connected(){return migrated()},connecting:false,
    connect(interactive){if(interactive&&!migrated())window.open(CLOUD_PAGE,'_blank','noopener');onConnection(migrated())},
    request:command=>cloudJSON('/api/presets',command)
  };
}
