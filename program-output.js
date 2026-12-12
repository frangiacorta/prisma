// A viewer never loads the scene graph. The opener path also works after reload.
const CHANNEL='prisma-program-v1';
export function showProgram(){
 const target=document.createElement('canvas'),ctx=target.getContext('2d',{alpha:true});
 document.body.replaceChildren(target);document.title='Prisma · Programma';
 document.documentElement.style.background='transparent';
 document.body.style.cssText='display:grid;place-items:center;overflow:hidden;height:100dvh;margin:0;background:transparent';
 target.style.cssText='display:block;width:100vw;height:100dvh;object-fit:contain;cursor:none';
 target.ondblclick=()=>document.body.requestFullscreen?.();
 const copy=frame=>{
  if(target.width!==frame.width||target.height!==frame.height){target.width=frame.width;target.height=frame.height;}
  ctx.globalCompositeOperation='copy';ctx.drawImage(frame,0,0);
 };
 let previous=-1,previousSource;
 const channel=new BroadcastChannel(CHANNEL);
 let requestAt=-Infinity,serial=0;
 channel.onmessage=({data})=>{
  if(!data?.frame)return;
  if(data.serial===serial){copy(data.frame);requestAt=-Infinity;}
  data.frame.close();
 };
 const tick=now=>{
  let main;
  try{main=window.opener?.document.querySelector('#playground:not([hidden]) #playground-output');}catch{}
  if(main){
   if(previousSource!==main||previous!==main.dataset.frame){copy(main);previous=main.dataset.frame;previousSource=main;}
  }else if(now-requestAt>600){requestAt=now;channel.postMessage({serial:++serial});}
  requestAnimationFrame(tick);
 };
 requestAnimationFrame(tick);
 window.addEventListener('pagehide',()=>channel.close(),{once:true});
}
export function shareProgram(canvas,signal){
 if(!globalThis.BroadcastChannel)return;
 const channel=new BroadcastChannel(CHANNEL);
 let busy=false;
 channel.onmessage=async({data})=>{
  if(busy||data?.frame||!Number.isSafeInteger(data?.serial)||!canvas.isConnected||signal.aborted)return;
  busy=true;let frame;
  try{
   frame=await createImageBitmap(canvas);
   if(!signal.aborted)channel.postMessage({serial:data.serial,frame});
  }finally{frame?.close();busy=false;}
 };
 signal.addEventListener('abort',()=>channel.close(),{once:true});
}
