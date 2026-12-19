import {createPresetTransport,SITE_ORIGIN} from '../preset-sync-transport.js?v=37b179e67bde';
const queueKey='prisma-likes-outbox-1',scopeKey='prisma-likes-scope-1';
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
export function connectLikes({choices,changed,ids}){
 const row=document.createElement('section'),message=document.createElement('span'),connect=document.createElement('button'),direct=document.createElement('a');
 row.className='like-link';message.role='status';connect.textContent='Collega account';direct.textContent='Apri nel Site privato';
 direct.href=SITE_ORIGIN+'/studio/moodboard/index.html';direct.target='_blank';direct.rel='noopener';
 row.append(message,connect,direct);
 if(location.origin==='https://frangiacorta.github.io'){
   const account=document.createElement('a');account.href='../account.html';account.textContent='Dispositivi e backup';row.append(account);
 }document.querySelector('.tools').before(row);
 let busy=false,again=false,scope='',pending=read(queueKey,{}),timer;
 const transport=createPresetTransport(ok=>ok?run():offline());
 if(!transport.supported){row.hidden=true;return ()=>{}}
 direct.hidden=transport.localSite||transport.privateCloud;connect.hidden=transport.localSite;
 const status=text=>{message.textContent=text};
 function offline(){status('Cuori su questo dispositivo');connect.hidden=transport.localSite;direct.hidden=transport.localSite||transport.privateCloud;}
 const store=()=>write(queueKey,pending);
 function enqueue(id,p){
  const stamp=Math.max(Date.now(),(pending[id]?.stamp||p.likeStamp||0)+1);
  pending[id]={id,saved:!!p.saved,stamp,op:crypto.randomUUID()};store();
  p.likeStamp=stamp;
 }
 async function run(){
  if(!transport.connected)return offline();
  if(busy){again=true;return}
  busy=true;
  try{
   if(!scope){
    const who=await transport.request({action:'identity'});
    if(read(scopeKey,'')&&read(scopeKey,'')!==who.scope){status('Account diverso. Riapri con il profilo precedente.');return}
    scope=who.scope;
    if(!read(scopeKey,'')){
     for(const [id,p] of Object.entries(choices()))if(ids.has(id)&&p.saved&&!Object.hasOwn(pending,id))pending[id]={id,saved:true,stamp:2,op:'import'};
     store();write(scopeKey,scope);
    }
   }
   const batch=Object.values(pending).slice(0,64);
   const {rows}=await transport.request({action:'moodboard',scope,changes:batch});
   for(const e of batch)if(pending[e.id]?.op===e.op)delete pending[e.id];
   store();
   let dirty=false;
   for(const {id,saved,stamp} of rows){
    if(!ids.has(id)||Object.hasOwn(pending,id))continue;
    const p=choices()[id]??={};
    if(p.saved!==!!saved||p.likeStamp!==stamp){p.saved=!!saved;p.likeStamp=stamp;dirty=true}
   }
   if(dirty)changed();
   connect.hidden=direct.hidden=true;
   again ||= Object.keys(pending).length>0;
   status(again?'Sincronizzo…':'Cuori sincronizzati · '+rows.filter(r=>r.saved).length);
  }catch{status('Offline · ritento appena possibile');connect.hidden=transport.localSite;direct.hidden=transport.localSite||transport.privateCloud}
  finally{busy=false;if(again){again=false;clearTimeout(timer);timer=setTimeout(run,80)}}
 }
 const reload=()=>{if(!document.hidden){if(transport.connected)run();else if(!transport.connecting)transport.connect(false)}};
 connect.onclick=()=>{try{transport.connect(true)}catch{status('Ricollega il dispositivo')}};
 window.addEventListener('focus',reload);document.addEventListener('visibilitychange',reload);window.addEventListener('online',reload);
 window.addEventListener('storage',e=>{if(e.key===queueKey&&e.newValue){const updates=read(queueKey,{});for(const [id,p] of Object.entries(updates))if(!pending[id]||p.stamp>pending[id].stamp)pending[id]=p;}});
 setInterval(reload,30000);status('Collegamento…');transport.connect(false);
 return id=>{if(!ids.has(id))return;enqueue(id,choices()[id]);clearTimeout(timer);timer=setTimeout(run,80);status(transport.connected?'Sincronizzo…':'Salvato su questo dispositivo')};
}
