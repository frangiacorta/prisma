import {openPCHandoff} from './assistant-handoff.js?v=aacc30c43841';
import {assistantRequestState,sameAssistantSource} from './assistant-model.js?v=aacc30c43841';
const local=()=>['127.0.0.1','localhost','[::1]'].includes(location.hostname);
export function mountCreativeAssistant({getState,applyPlan,quickCommand,setPlaying,getSnapshot}){
 const $=id=>document.getElementById(id),status=$('description-status'),mode=$('description-engine'),submit=$('description-apply'),cancel=$('assistant-cancel'),connect=$('assistant-retry'),pc=$('assistant-open-pc');
 let token=null,controller=null,history=[],connectionTask=null;
 function message(text,kind='success'){status.textContent=text;status.dataset.kind=kind;}
 function readyUI(){
  const codex=mode.value==='codex';
  submit.textContent=controller?'Interpreto…':codex?(local()?'Interpreta e applica':'Continua sul PC con il testo'):'Applica comando';
  submit.disabled=!!controller;mode.disabled=!!controller;cancel.hidden=!controller;
  pc.hidden=local()||!codex;
  connect.hidden=!local()||!codex||!!token;
 }
 async function connection(){
  if(!local()){$('description-mode').textContent='Codex sul PC';return '';}
  if(connectionTask)return connectionTask;
  connectionTask=(async()=>{
   connect.disabled=true;
   try{
    const response=await fetch('/api/assistant/status',{cache:'no-store',signal:AbortSignal.timeout(18000)});
    const status=await response.json();
    token=response.ok&&status.available===true&&typeof status.token==='string'?status.token:null;
    $('description-mode').textContent=token?'Codex collegato':'Codex non collegato';
    return token?'':status.message||'Apri Codex sul PC e accedi al tuo account.';
   }catch{
    $('description-mode').textContent='Servizio locale non disponibile';token=null;
    return 'Avvia Prisma sul PC con il programma di avvio e poi premi Ricollega.';
   }finally{
    connect.disabled=false;readyUI();connectionTask=null;
   }
  })();
  return connectionTask;
 }
 async function interpretOnPc(prompt,source,signal){
  try{
   return await fetch('/api/assistant',{method:'POST',
    headers:{'Content-Type':'application/json','X-Prisma-Assistant':token},
    body:JSON.stringify({prompt,state:assistantRequestState(source),history}),signal});
  }catch(error){
   if(signal.aborted)throw error;
   token=null;$('description-mode').textContent='Servizio locale non disponibile';
   throw Error('Controlla che Prisma sia avviato sul PC e premi Ricollega.',{cause:error});
  }
 }
 async function submitDescription(event){
  event?.preventDefault();if(controller)return;
  const prompt=$('creation-description').value.trim();if(!prompt)return message('Descrivi quello che vuoi cambiare.','partial');
  if(mode.value==='quick'){try{quickCommand(prompt);}catch(e){message(e.message,'error');}return;}
  if(!local()){pc.click();return;}
  const source=structuredClone(getState()),abort=new AbortController();controller=abort;readyUI();$('assistant-changes').hidden=true;
  try{
   if(!token){message('Collego Codex…');const problem=await connection();if(problem)throw Error(problem);}
   abort.signal.throwIfAborted();
   message('Sto interpretando la tua richiesta sulla creazione attuale…');
   let reply=await interpretOnPc(prompt,source,abort.signal);
   // The server rejects stale tokens before starting Codex. Reconnect once
   // so an already open browser survives a restart of the local companion.
   if(reply.status===403){
    await reply.body?.cancel().catch(()=>{});
    token=null;const problem=await connection();if(problem)throw Error(problem);
    abort.signal.throwIfAborted();
    reply=await interpretOnPc(prompt,source,abort.signal);
   }
   if(reply.status===403||reply.status===401){token=null;$('description-mode').textContent='Codex non collegato';}
   const response=await reply.json().catch(()=>null);
   if(!reply.ok)throw Error(response?.error||'Il servizio locale non ha completato la richiesta. Riprova.');
   if(!response||typeof response.message!=='string'||!(response.play===null||typeof response.play==='boolean')||
    !(response.clarification===null||typeof response.clarification==='string')||!Array.isArray(response.plan?.operations))
    throw Error('Codex ha restituito una risposta non utilizzabile. Riprova.');
   abort.signal.throwIfAborted();
   if(!sameAssistantSource(getState(),source))return message('Hai modificato la creazione durante la risposta. Ho conservato le tue modifiche: premi Interpreta di nuovo per adattare la richiesta alla scena attuale.','partial');
   if(response.clarification){history.push({request:prompt,reply:response.clarification});history=history.slice(-4);message(response.clarification,'partial');return;}
   const result=applyPlan(response.plan);if(response.play!==null)setPlaying(response.play);
   history.push({request:prompt,reply:response.message});history=history.slice(-4);
   message(response.message+(result.changed?'':response.play!==null?'':' I valori erano già impostati.'));
   const list=$('assistant-change-list');list.replaceChildren();for(const note of result.notes){const li=document.createElement('li');li.textContent=note;list.append(li);}$('assistant-changes').hidden=!result.notes.length;
  }catch(error){message(abort.signal.aborted?'Richiesta interrotta. Nessuna modifica applicata.':error.message,'error');}
  finally{controller=null;readyUI();}
 }
 $('description-form').onsubmit=submitDescription;
 cancel.onclick=()=>controller?.abort();
 connect.onclick=async()=>{const problem=await connection();message(problem||'Codex collegato.',problem?'partial':'success');};
 mode.onchange=()=>{
  readyUI();
  $('description-help').textContent=mode.value==='quick'?'Scrivi il nome di un controllo e il valore da applicare. Le parti non riconosciute vengono segnalate.':
   local()?'Descrivi liberamente il risultato. Codex usa questa scena e le richieste precedenti. Puoi annullare ogni modifica.':
   'Scrivi la richiesta qui. Puoi trasferire la scena e il testo a Prisma sul PC, dove Codex lo interpreta.';
 };
 pc.onclick=()=>openPCHandoff(getSnapshot(),{prompt:$('creation-description').value});
 mode.onchange();void connection();window.addEventListener('pagehide',()=>controller?.abort());
}
