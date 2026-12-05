// A display preference shared by Studio and the two live monitors on this origin.
const storageKey='prisma-still-refinement';
let enabled=true;
try{enabled=globalThis.localStorage?.getItem(storageKey)!=='off';}catch{}
export const stillRefinementEnabled=()=>enabled;
function apply(value){
 if(enabled===value)return;
 enabled=value;
 window.dispatchEvent(new CustomEvent('prisma-still-refinement',{detail:value}));
}
globalThis.addEventListener?.('storage',e=>{if(e.key===storageKey||e.key===null)apply(e.newValue!=='off');});
export function bindStillButton(button){
 button.type='button';
 button.classList.add('still-switch');
 button.textContent='Rifinisci';
 button.setAttribute('aria-label','Rifinisci la scena ferma');
 button.title='Aumenta risoluzione e dettaglio mentre l’immagine è ferma';
 const sync=()=>button.setAttribute('aria-pressed',String(enabled));
 button.addEventListener('click',()=>{
  apply(!enabled);
  try{localStorage.setItem(storageKey,enabled?'on':'off');}catch{}
 });
 window.addEventListener('prisma-still-refinement',sync);
 sync();
}

// Each stage can be presented independently. Never show a partially drawn tile.
export function stillPlans(liveWidth,liveHeight,targetWidth,targetHeight,maxSamples=4){
 const longest=Math.max(targetWidth,targetHeight);
 if(!Number.isFinite(longest)||Math.min(targetWidth,targetHeight)<1)return [];
 const cap=Math.min(1,4096/longest,Math.sqrt(8388608/(targetWidth*targetHeight)));
 const width=Math.max(1,Math.round(targetWidth*cap)),height=Math.max(1,Math.round(targetHeight*cap));
 const samples=Math.max(1,Math.min(16,Math.round(maxSamples)||1)),plans=[];
 const scale=Math.max(liveWidth/width,liveHeight/height);
 if(scale<.7){
  const mid=Math.max(.5,Math.min(.83,(1+scale)/2));
  plans.push({width:Math.max(1,Math.round(width*mid)),height:Math.max(1,Math.round(height*mid)),samples:1,quality:'balanced'});
 }
 if(samples>1&&scale<.97)plans.push({width,height,samples:1,quality:'balanced'});
 plans.push({width,height,samples,quality:'final'});
 return plans;
}
