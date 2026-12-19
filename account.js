import {createSiteTransport} from './preset-sync-transport.js?v=3946676ab150';
import {configured,linked,cloudJSON,pair,activate,unpair} from './private-cloud.js?v=3946676ab150';
import {snapshot,migrate,summary} from './library-transfer.js?v=3946676ab150';
const $=id=>document.getElementById(id);
let archive, info, busy=false, fromFile=false;
const report=s=>$('result').textContent=s;
const progress=(n,total)=>report(n+' / '+total+' progetti');
const site=cmd=>bridge.request(cmd);
function refresh(){
  $('pairing').hidden=!configured()||!!info;
  $('unlink').hidden=!linked(); $('backup').hidden=!info?.ready;
  $('move').hidden=!info||info.ready||!archive;
  $('restore').hidden=!info||info.ready;
  $('archive').disabled=busy;
  $('save').hidden=!archive;
  document.querySelectorAll('button').forEach(button=>button.disabled=busy);
}
async function run(fn){
  if(busy)return;
  busy=true;refresh();
  try{await fn();}catch(e){report(e.message);}
  finally{busy=false;refresh();}
}
async function status(){
  if(!configured()){$('connection').textContent='Il nuovo servizio è in attesa di attivazione. Puoi già salvare una copia da Sites.';return;}
  if(!linked()){$('connection').textContent='Dispositivo da collegare';return;}
  info=await activate();
  $('connection').textContent=(info.ready?'Sincronizzazione attiva. Riapri le altre schede di Prisma.':'Collegato. Importa la libreria per attivare la sincronizzazione.')+(info.ai?' Regia configurata.':' Regia in attesa della chiave API.');
}
function download(data){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  a.download='Prisma-privato-'+new Date().toISOString().slice(0,10)+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
const bridge=createSiteTransport(ok=>{
  if(!ok){report('Accesso non riuscito. Riprova aprendo la finestra di Sites.');return;}
  run(async()=>{fromFile=false;archive=null;archive=await snapshot(site,progress);report(summary(archive));});
});
$('read').onclick=()=>{try{archive=null;fromFile=false;refresh();report('Conferma l’accesso nella finestra di Sites.');if(bridge.connected)run(async()=>{archive=await snapshot(site,progress);report(summary(archive));});else bridge.connect(true);}catch(e){report(e.message);}};
$('pairing').onsubmit=e=>{e.preventDefault();run(async()=>{const code=$('code').value;$('code').value='';await pair(code);await status();report('');});};
$('unlink').onclick=()=>run(async()=>{await unpair();info=null;await status();report('Accesso revocato. I salvataggi locali rimangono nel browser.');});
$('archive').onchange=()=>run(async()=>{
  archive=null;
  const file=$('archive').files[0];
  if(!file)return;
  const data=JSON.parse(await file.text());
  if(data?.prismaLibrary!==1||!Array.isArray(data.records)||!Array.isArray(data.choices))throw Error('Scegli un archivio di Prisma.');
  report('Copia locale · '+summary(data));archive=data;fromFile=true;
});
$('save').onclick=()=>download(archive);
$('backup').onclick=()=>run(async()=>{const latest=await snapshot(cmd=>cloudJSON('/api/presets',cmd),progress);download(latest);report(summary(latest));});
$('move').onclick=()=>run(async()=>{const copy=await migrate(archive,cloudJSON,progress,fromFile?null:site);await status();report('Copia verificata · '+summary(copy));});
run(async()=>{try{await status();}catch(e){$('connection').textContent=e.message;}});
