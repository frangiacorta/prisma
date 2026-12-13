import {Renderer} from './renderer.js?v=faccaffb9553';
import {musicScene,normalizeMusic} from './pc-music.js?v=faccaffb9553';
import {audition,rhythms} from './music-audition.js?v=faccaffb9553';
import {normalizeCreation} from './creative-model.js?v=faccaffb9553';

export function makeMusicProof(stopped=()=>false){
 const canvas=document.createElement('canvas'),r=new Renderer(canvas);
 async function draw({state:s,phase=0,id='A',settings},save){
   const w=256,h=144,opts={preview:true,quality:'fast',liveDynamics:true,liveBotany:true,geometryBudget:.7,samples:1};
   const film=document.createElement('canvas');film.width=4*w;film.height=h;
   const ctx=film.getContext('2d',{willReadFrequently:true});
   const frames=[];
   const render=async(state,i)=>{
    const start=performance.now(),cancelled=()=>stopped()||performance.now()-start>120000;
    const o={...opts,cancelled};
    if(!await r.prepareAsync(state,phase,o))throw Error('prepare '+i);
    if(!r.draw(state,phase,w,h,o))throw Error('draw '+i);
    await r.cooperativePreview?.job?.promise;
    if(!await r.waitForGpu(o)||r.gl.isContextLost()||r.gl.getError())throw Error('GPU '+i);
    ctx.drawImage(canvas,w*i,0,w,h);frames.push(ctx.getImageData(i*w,0,w,h).data);
   };
   const rows=[],t=performance.now();
   await render(s,0);
   for(const pattern of [0,1,2]){
    const beat=audition(s,pattern,'organic',id,settings);
    // Exclude the whole-screen pulse, orbit, grading, lamps and FX. A
    // passing frame must respond through its own geometry or surface.
    const action=beat.links.filter(l=>['matter','motion','field','detail','surface'].includes(l.row.role)&&
     !/^(?:position|rotate|scale|lights|exposure|contrast|temperature|saturation|finish)/.test(l.row.target));
    const state=musicScene(s,{...beat,links:action},false,id);
    rows.push(action.map(l=>l.row.target));
    await render(state,pattern+1);
   }
   function compare(a,b){
    let delta=0,changed=0,max=0;
    for(let i=0;i<a.length;i+=4){
     const x=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
     delta+=x;if(x>=6)changed++;max=Math.max(max,x);
    }
    return [+(delta/(w*h)).toFixed(3),changed,max];
   }
   const deltas=frames.slice(1).map(f=>compare(frames[0],f));
   const cross=[compare(frames[1],frames[2]),compare(frames[1],frames[3])];
   const image=save?film.toDataURL('image/png').split(',')[1]:null;

   return {deltas,cross,keys:[...new Set(rows.flat())],elapsed:Math.round(performance.now()-t),image,
    varied:deltas.some(a=>a[1]>45)&&cross.some(a=>a[1]>32)};
 }
 return {draw,close:()=>r.dispose()};
}

function element(tag,text){
 const e=document.createElement(tag);if(text)e.textContent=text;return e;
}
export async function showMusicProof(items){
 const dialog=element('dialog');dialog.id='music-proof';dialog.setAttribute('aria-label','Prova ritmo');
 const header=element('header'),title=element('strong','Prova ritmo'),finish=element('button','Interrompi');
 const note=element('p','Confronto a tempo fermo. Tre ritmi simulati agiscono su forma e materia. Pulsazione, rotazione globale, luci e filtri sono esclusi. Nessun ascolto o salvataggio.');
 const status=element('output'),grid=element('section'),names=element('div');
 for(const name of ['Originale',...rhythms.map(([n,b])=>n+' · '+b)])names.append(element('span',name));
 header.append(title,status,finish);dialog.append(header,note,names,grid);
 document.body.append(dialog);dialog.showModal();
 const scenes=items.flatMap(item=>{
  const decks=item.state.playground?.decks;
  const rows=decks?['A','B'].filter(k=>decks[k]?.state):[];
  // Keep the user's reserved destinations out of the automatic mix.
  // Manual modulation itself is excluded to measure only Flow.
  const settings={...normalizeMusic(item.pcMusic),strength:75};
  return rows.length?rows.map(id=>({...decks[id],id,name:item.name+' · '+id,settings})):[{...item,settings}];
 });
 let ok=0,count=0,proof;
 const stopped=()=>!dialog.open;
 finish.onclick=()=>dialog.close();
 dialog.onclose=()=>dialog.remove();
 try{
  for(const scene of scenes){
   if(stopped())break;
   status.textContent=(count+1)+' / '+scenes.length+' · '+ok+' con risposta';
   const row=element('article'),label=element('header'),mark=element('span','Calcolo…');
   label.append(element('b',scene.name),mark);row.append(label);grid.append(row);
   await new Promise(resolve=>requestAnimationFrame(resolve));
   if(stopped())break;
   try{
    proof??=makeMusicProof(stopped);
    const res=await proof.draw({...scene,state:normalizeCreation(structuredClone(scene.state))},true);
    if(stopped())break;
    const image=element('img');image.src='data:image/png;base64,'+res.image;
    image.alt='Originale, battito, sincopi e onda';
    row.append(image);
    const changed=Math.max(...res.cross.map(a=>a[1]));
    if(res.varied)ok++;
    row.dataset.state=res.varied?'ok':'weak';
    mark.textContent=res.varied?'Risposta distinta':'Differenza minima';
    mark.title=changed+' pixel su 36.864 cambiano di almeno 6 livelli fra i ritmi. Intensità di prova 75%.';
   }catch{
    if(stopped())break;
    row.dataset.state='error';mark.textContent='Prova non riuscita';
    proof?.close();proof=null;
   }
   count++;
  }
  status.textContent=ok+' su '+scenes.length+' con risposta distinta';
  finish.textContent='Chiudi';
 }finally{proof?.close();}
}
