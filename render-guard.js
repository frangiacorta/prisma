// A sleeping computer or a throttled tab cannot report progress.
export function gpuDeadline(limit=120000,now=()=>performance.now()){
 let previous=now(),elapsed=0;
 return ()=>{
  const current=now(),dt=current-previous;previous=current;
  if(!globalThis.document?.hidden&&dt<5000)elapsed+=Math.max(0,dt);
  return elapsed>limit;
 };
}
export function keepScreenAwake(){
 let lock,pending=false,closed=false;
 const release=async token=>{try{await token?.release();}catch{}};
 const acquire=async()=>{
  if(closed||pending||document.hidden||lock&&!lock.released)return;
  pending=true;
  try{
   const next=await navigator.wakeLock?.request('screen');
   if(closed||document.hidden)await release(next);else lock=next;
  }catch{}finally{pending=false;}
 };
 document.addEventListener('visibilitychange',acquire);
 acquire();
 return ()=>{closed=true;document.removeEventListener('visibilitychange',acquire);release(lock);};
}
