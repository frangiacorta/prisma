// Capture the actual final canvas, including on-the-fly edits and musical
// responses. Never request a capture device, another window or an audio track.
export function makeFlowRecorder(getCanvas,notify){
 let session=null;
 function stop(){
  const s=session;
  if(s&&s.recorder.state!=='inactive')s.recorder.stop();
 }
 function start(){
  if(session)return;
  const canvas=getCanvas();
  let stream;
  try{
   if(!canvas?.captureStream||!globalThis.MediaRecorder)throw Error('Registrazione video non disponibile in questo browser.');
   const type=['video/mp4;codecs=avc1.42002a','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8'].find(t=>MediaRecorder.isTypeSupported(t));
   if(!type)throw Error('Il browser non supporta la codifica video.');
   stream=canvas.captureStream(30);
   const recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:14000000});
   const parts=[];
   const s=session={recorder,start:performance.now(),width:canvas.width,height:canvas.height};
   recorder.ondataavailable=event=>{if(event.data.size)parts.push(event.data);};
   recorder.onerror=()=>{notify('Registrazione interrotta. Salvo i fotogrammi disponibili.');stop();};
   recorder.onstop=()=>{
    for(const track of stream.getTracks())track.stop();
    session=null;
    if(!parts.length){notify('Nessun fotogramma registrato.');return;}
    const link=document.createElement('a');
    link.download='Prisma-Flow-'+new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+(type.startsWith('video/mp4')?'.mp4':'.webm');
    const url=link.href=URL.createObjectURL(new Blob(parts,{type}));
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    notify('Download avviato · '+link.download);
   };
   recorder.start(500);stream.getVideoTracks()[0]?.requestFrame?.();
  }catch(err){
   session=null;
   for(const track of stream?.getTracks()||[])track.stop();
   notify(err.message);
  }
 }
 function update(button){
  if(session&&(session.width!==getCanvas().width||session.height!==getCanvas().height))stop();
  const sec=session?Math.floor((performance.now()-session.start)/1000):0;
  const text=session?'Ferma e salva · '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'):'Registra video';
  if(button.textContent!==text)button.textContent=text;
  button.setAttribute('aria-pressed',String(!!session));
 }
 return {start,stop,update,toggle:()=>session?stop():start(),get active(){return !!session;}};
}
