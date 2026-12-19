import {openPCHandoff} from './assistant-handoff.js?v=6b251bbf4cf8';
import {assistantRequestState,sameAssistantSource} from './assistant-model.js?v=6b251bbf4cf8';
import {assistantContext,assistantDifferences} from './assistant-history.js?v=6b251bbf4cf8';
const local=()=>['127.0.0.1','localhost','[::1]'].includes(location.hostname);
export function mountCreativeAssistant({getState,applyPlan,quickCommand,setPlaying,getPlaying,getHistory,recordTurn,getSnapshot}){
 const $=id=>document.getElementById(id),status=$('description-status'),mode=$('description-engine'),submit=$('description-apply'),cancel=$('assistant-cancel'),connect=$('assistant-retry'),pc=$('assistant-open-pc');
 let token=null,controller=null,connectionTask=null,displayedHistory=null,visibleCount=15;
 const panel=$('assistant-changes'),list=$('assistant-change-list'),more=$('assistant-history-more');
 const labels={applied:'Applicata',unchanged:'Nessuna modifica',question:'Chiarimento',error:'Non applicata'};
 const stamp=new Intl.DateTimeFormat('it-IT',{dateStyle:'short',timeStyle:'short'}),expanded=new WeakSet();
 function renderHistory(){
  const history=getHistory();
  if(history!==displayedHistory){
   controller?.abort();
   displayedHistory=history;visibleCount=15;panel.open=false;message('');
  }
  panel.hidden=!history.length;$('assistant-history-count').textContent='('+history.length+')';
  list.replaceChildren();more.hidden=visibleCount>=history.length;
  for(const entry of history.slice(-visibleCount).reverse()){
   const row=document.createElement('li'),detail=document.createElement('details'),head=document.createElement('summary');
   const request=document.createElement('span'),meta=document.createElement('small');
   request.textContent=entry.request;meta.textContent=[entry.undone?'Annullata':labels[entry.outcome],entry.at?stamp.format(entry.at):''].filter(Boolean).join(' · ');
   head.append(request,meta);detail.append(head);row.append(detail);list.append(row);
   const fill=()=>{
    if(detail.childElementCount>1)return;
    const reply=document.createElement('p');reply.textContent=entry.reply;detail.append(reply);
    if(entry.changes.length){
     const values=document.createElement('ul');
     for(const change of entry.changes){const li=document.createElement('li');li.textContent=change;values.append(li);}
     detail.append(values);
    }
   };
   if(expanded.has(entry)){detail.open=true;fill();}
   detail.ontoggle=()=>{if(detail.open){expanded.add(entry);fill();}else expanded.delete(entry);};
  }
 }
 more.onclick=()=>{visibleCount+=15;renderHistory();};
 function finishTurn(request,reply,outcome,changes=[],sceneChanged=false,previousPlayback){
  const entry={request,reply,outcome,changes,at:Date.now()};
  recordTurn(entry,sceneChanged,previousPlayback);expanded.add(entry);renderHistory();
 }
 function changesSince(before,wasPlaying){
  const changes=assistantDifferences(before,getState());
  if(wasPlaying!==getPlaying())changes.push(getPlaying()?'Riproduzione · avviata':'Riproduzione · in pausa');
  return changes;
 }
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
 async function interpretOnPc(prompt,source,history,signal){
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
  const journal=getHistory(),wasPlaying=getPlaying();
  if(mode.value==='quick'){
   const before=structuredClone(getState());
   try{const result=quickCommand(prompt),changes=changesSince(before,wasPlaying);finishTurn(prompt,status.textContent,changes.length?'applied':'unchanged',changes,result.changed,wasPlaying);}
   catch(e){message(e.message,'error');finishTurn(prompt,e.message,'error');}
   return;
  }
  if(!local()){pc.click();return;}
  const source=structuredClone(getState()),context=assistantContext(journal),abort=new AbortController();controller=abort;readyUI();
  try{
   if(!token){message('Collego Codex…');const problem=await connection();if(problem)throw Error(problem);}
   abort.signal.throwIfAborted();
   message('Sto interpretando la tua richiesta sulla creazione attuale…');
   let reply=await interpretOnPc(prompt,source,context,abort.signal);
   // The server rejects stale tokens before starting Codex. Reconnect once
   // so an already open browser survives a restart of the local companion.
   if(reply.status===403){
    await reply.body?.cancel().catch(()=>{});
    token=null;const problem=await connection();if(problem)throw Error(problem);
    abort.signal.throwIfAborted();
    reply=await interpretOnPc(prompt,source,context,abort.signal);
   }
   if(reply.status===403||reply.status===401){token=null;$('description-mode').textContent='Codex non collegato';}
   const response=await reply.json().catch(()=>null);
   if(!reply.ok)throw Error(response?.error||'Il servizio locale non ha completato la richiesta. Riprova.');
   if(!response||typeof response.message!=='string'||!(response.play===null||typeof response.play==='boolean')||
    !(response.clarification===null||typeof response.clarification==='string')||!Array.isArray(response.plan?.operations))
    throw Error('Codex ha restituito una risposta non utilizzabile. Riprova.');
   abort.signal.throwIfAborted();
   if(getHistory()!==journal)return;
   if(!sameAssistantSource(getState(),source)){
    const text='La scena è cambiata durante la risposta. Ripeti la richiesta per applicarla alla scena attuale.';
    finishTurn(prompt,text,'unchanged');message(text,'partial');return;
   }
   if(response.clarification){finishTurn(prompt,response.clarification,'question');message(response.clarification,'partial');return;}
   const playingBeforePlan=getPlaying();
   const result=applyPlan(response.plan);if(response.play!==null)setPlaying(response.play);
   const changes=changesSince(source,playingBeforePlan),replyText=response.message+(changes.length?'':' I valori erano già impostati.');
   finishTurn(prompt,replyText,changes.length?'applied':'unchanged',changes,result.changed,playingBeforePlan);message(replyText);
  }catch(error){if(getHistory()===journal){const text=abort.signal.aborted?'Richiesta interrotta.':error.message;finishTurn(prompt,text,'error');message(text,'error');}}
  finally{controller=null;readyUI();}
 }
 $('description-form').onsubmit=submitDescription;
 cancel.onclick=()=>controller?.abort();
 connect.onclick=async()=>{const problem=await connection();message(problem||'Codex collegato.',problem?'partial':'success');};
 mode.onchange=()=>{
  if(mode.value==='codex'&&local())void connection();
  $('description-mode').textContent=mode.value==='quick'?'Comandi integrati':'Codex sul PC';
  readyUI();
  $('description-help').textContent=mode.value==='quick'?'Funziona anche sul web. Prova “Crea un albero su tutta la superficie” o “Fola al 60%, 8 germogli”. Prisma segnala le parti non riconosciute.':
   local()?'Descrivi liberamente il risultato. Codex usa questa scena e le richieste precedenti. Puoi annullare ogni modifica.':
   'Scrivi la richiesta qui. Puoi trasferire la scena e il testo a Prisma sul PC, dove Codex lo interpreta.';
 };
 pc.onclick=()=>openPCHandoff(getSnapshot(),{prompt:$('creation-description').value});
 mode.value='quick';$('creation-description').placeholder='Es. Crea un cubo rosso, metallico, con trasparenza 35%';
  $('description-mode').textContent='Comandi integrati';
  mode.onchange();renderHistory();if(local()&&mode.value==='codex')void connection();window.addEventListener('pagehide',()=>controller?.abort());
 return renderHistory;
}
