import {MAX_PRESET_BYTES,presetDocument,readPreset,uniqueDownloadName} from './preset-files.js?v=9abd17b98ada';

export const ASSISTANT_TRANSFER_HASH='#prisma-assistant=';
const PC_URL='http://127.0.0.1:8242/';
const MAX_LINK_SIZE=96*1024;
const MAX_LEGACY_LINK_SIZE=1_050_000;

function base64Url(bytes){
 const chunks=[];
 for(let i=0;i<bytes.length;i+=8192)chunks.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
 return btoa(chunks.join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}

async function compressedLink(text){
 const raw=encodeURIComponent(text);
 if(raw.length<4096||typeof CompressionStream!=='function')return raw;
 try{
  const zip=new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const compact='gz.'+base64Url(new Uint8Array(await new Response(zip).arrayBuffer()));
  return compact.length<raw.length?compact:raw;
 }catch{return raw;}
}

async function expandTransfer(payload){
 if(!payload||payload.length>MAX_LEGACY_LINK_SIZE)throw Error('Dimensione del collegamento non valida.');
 if(!payload.startsWith('gz.'))return decodeURIComponent(payload);
 const encoded=payload.slice(3);
 if(!/^[A-Za-z0-9_-]+$/.test(encoded)||typeof DecompressionStream!=='function')
  throw Error('Collegamento compresso non leggibile.');
 const bytes=Uint8Array.from(atob(encoded.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,text='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.length;
   if(size>MAX_PRESET_BYTES)throw Error('Progetto troppo grande.');
   text+=decoder.decode(value,{stream:true});
  }
  return text+decoder.decode();
 }catch(error){await reader.cancel().catch(()=>{});throw error;}
 finally{reader.releaseLock();}
}

export async function readAssistantTransfer(fragment){
 if(!fragment.startsWith(ASSISTANT_TRANSFER_HASH))return null;
 const text=await expandTransfer(fragment.slice(ASSISTANT_TRANSFER_HASH.length));
 const source=JSON.parse(text),preset=readPreset(source);
 // Previous links used `prompt` next to the snapshot. Retain both formats.
 if(!Object.hasOwn(preset,'assistantPrompt')&&typeof source.prompt==='string')
  preset.assistantPrompt=source.prompt.slice(0,4000);
 return preset;
}

export function openPCHandoff(snapshot,{prompt,playground=false}={}){
 const $=id=>document.getElementById(id);
 const dialog=$('assistant-handoff'),download=$('assistant-handoff-file'),open=$('assistant-handoff-open');
 const copy=$('assistant-handoff-copy'),field=$('assistant-handoff-text'),status=$('assistant-handoff-status');
 const project=presetDocument(snapshot);
 if(typeof prompt==='string')project.assistantPrompt=prompt.slice(0,4000);
 if(playground)project.openIn='playground';
 const file=new Blob([JSON.stringify(project)],{type:'application/json'});
 const fileUrl=URL.createObjectURL(file);
 const cleanup=()=>{setTimeout(()=>URL.revokeObjectURL(fileUrl),60000);};
 dialog.addEventListener('close',cleanup,{once:true});
 download.href=fileUrl;
 download.download=uniqueDownloadName('prisma-pc-'+project.name,'json');
 open.hidden=true;open.removeAttribute('href');
 copy.hidden=true;copy.onclick=null;field.hidden=true;field.value='';
 status.textContent='Preparo il collegamento per questo computer…';
 dialog.showModal();
 const url=new URL(PC_URL);
 url.searchParams.set('engine',project.state.engine==='particles'?'particles':'solid');
 if(playground)url.searchParams.set('playground','1');
 void file.text().then(compressedLink).then(payload=>{
  if(!dialog.open||download.href!==fileUrl)return;
  if(payload.length>MAX_LINK_SIZE){
   status.textContent='La scena è grande. Scarica il progetto e aprilo sul PC.';
   return;
  }
  url.hash=ASSISTANT_TRANSFER_HASH+payload;
  open.href=url.href;
  open.hidden=false;copy.hidden=false;status.textContent='';
  copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(url.href);status.textContent='Link copiato. Aprilo nel browser del PC dove gira Prisma.';}
   catch{
    field.value=url.href;field.hidden=false;field.focus();field.select();
    status.textContent='Copia il link selezionato e aprilo nel browser del PC dove gira Prisma.';
   }
  };
 }).catch(()=>{if(dialog.open&&download.href===fileUrl)status.textContent='Scarica il progetto per aprirlo sul PC.';});
}
