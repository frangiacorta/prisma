// One real, unpublished frame shared by the two "Casuale" buttons.
// A user draw can claim an in-flight preparation without compiling twice.
// The ticket is transient: no WebGL resource can enter the project JSON.
export const drawTicket=Symbol('random cue');
function intent(e){
 const c=e.config,f=c.flow;
 return JSON.stringify([e.ratio,c.resolution,c.alphaOutput,c.autoQuality,e.workload,f.moodX,f.moodY,
  f.colors,f.palette,f.sourcePalette,f.growth,f.grainMix,f.variety,f.speed,f.intensity,f.cameraMode,
  f.fxAmount,f.fxEnabled,f.matrix,f.backgroundLock&&f.backgroundStyle]);
}
export class RandomStandby {
 drop(){
  const item=this.item;this.item=null;
  if(!item)return;
  item.cancelled=true;
  item.deck?.renderer.dispose();
 }
 offer(e,make,visible,now){
  if(!visible||!e.config.flow.enabled||e.closed){
   this.visit=null;
   if(this.item&&!this.item.deck)this.drop();
   return false;
  }
  const key=intent(e);
  if(this.item&&(this.item.key!==key||this.item.deck?.renderer.gl.isContextLost()))this.drop();
  if(this.item)return !!this.item.deck;
  this.visit??=now;
  // Do not steal time from a transition, a busy GPU or an explicit load.
  if(now-this.visit<600||now<this.retry||e.job||e.pressure||e.preparing||e.pending.A||e.pending.B||
     e.stats.ms>14||e.restoring||e.directed||e.config.ultraBanks?.A||e.config.ultraBanks?.B||
     !Object.values(e.decks).some(d=>d?.frames>1)||Object.values(e.decks).some(d=>d?.warming))return false;
  const item=this.item={key,scene:make()};
  this.retry=now+3500;
  item.work=Promise.resolve().then(()=>e.prepareScene(item.scene,()=>e.closed||item.cancelled||!!item.stale?.()))
   .then(deck=>{
    if(deck&&(e.closed||item.cancelled)){deck.renderer.dispose();return null;}
    return item.deck=deck||null;
   }).catch(()=>null).finally(()=>{if(!item.deck&&this.item===item)this.item=null;});
  return false;
 }
 take(e,make){
  const item=this.item;
  if(!item||item.key!==intent(e)||item.deck?.renderer.gl.isContextLost()){
   this.drop();return make();
  }
  this.item=null;
  return {...item.scene,[drawTicket]:item};
 }
}

// The backdrop is a live override. Do not copy it into either preset.
const ground=['background','background2','bgMode','bgAngle','bgHeight','bgSoftness','bgWash','bgShade'];
export function backgroundOf(scene){
 return Object.fromEntries(ground.filter(k=>scene?.[k]!=null).map(k=>[k,scene[k]]));
}
export function liveBackdrop(s,f){
 if(!f?.enabled||!f.backgroundLock||!f.backgroundStyle)return s;
 let result={...s};
 for(const k of ground){
  if(f.backgroundStyle[k]!=null)result[k]=f.backgroundStyle[k];
  if(s.motions?.[k]?.enabled){
   if(result.motions===s.motions)result.motions={...s.motions};
   result.motions[k]={...s.motions[k],enabled:false};
  }
 }
 return result;
}
export function adjustBackdrop(e,action,random=Math.random){
 const f=e.config.flow,d=e.decks[(e.outputMix??e.config.mix)<.5?'A':'B'];
 const original=d?.presented||d?.lastScene||d?.state;
 if(!original)return;
 let bg=backgroundOf(f.backgroundLock&&f.backgroundStyle||original);
 if(action===false)bg=null;
 else if(action==='shuffle'){
  const hue=random()*360,bright=random()>.75;
  function tone(angle,level,chroma){
   const b=level*255,a=chroma*Math.min(level,1-level)*255;
   return '#'+[0,-120,120].map(v=>Math.round(b+a*Math.cos((angle+v)*Math.PI/180)).toString(16).padStart(2,'0')).join('');
  }
  bg={...bg,bgMode:'gradient',background:tone(hue,bright?.69:.018+.09*random(),.7),
   background2:tone(hue+35+random()*107,bright?.91:.15+.21*random(),.47+.44*random()),bgAngle:Math.round(360*random()-180)};
 }else if(typeof action==='string'&&/^#[a-f0-9]{6}$/i.test(action)){
  bg={...bg,background:action,bgMode:'solid'};
 }
 f.backgroundLock=!!bg;f.backgroundStyle=bg;
 for(const [id,bank] of Object.entries(e.decks))if(bank){
  bank.dirty=true;bank.revision++;e.still?.reset(id);
 }
}

// A fixed, original contour study. The shape at the cursor visualises
// the two independent axes without sampling the live canvas.
export function moodSurface(read,set){
 const host=document.createElement('section');host.className='pr-direction';
 host.innerHTML='<header><b>Direzione</b><output></output></header><div class="pr-chart" tabindex="0" role="group" aria-label="Direzione visiva. Frecce orizzontali per la forma, verticali per l’energia."><canvas width="840" height="294"></canvas><i>Energia</i><i>Calma</i><i>Geometria</i><i>Organico</i><span></span></div>';
 const [label,chart,canvas,dot]=['output','.pr-chart','canvas','span'].map(k=>host.querySelector(k));
 const ctx=canvas.getContext('2d');
 if(ctx){
  const g=ctx.createLinearGradient(0,0,840,0);['#8db7e5','#97cebd','#e7c887'].forEach((c,i)=>g.addColorStop(i/2,c));
  ctx.strokeStyle=g;ctx.lineWidth=1.5;
  for(let i=0;i<58;i++){
   ctx.beginPath();
   for(let j=0;j<=300;j++){
    const u=j/300,v=i/57,drift=Math.sin(11*u+v*5)*.8+Math.cos(25*u+v*8)*.21;
    const jag=Math.abs((u*6+v*.45)%1-.5)*2-.5;
    const y=v+(1-v*.84)*((1-u)*.25*jag+.18*u*drift+.04*Math.sin(v*13+u*5));
    ctx.lineTo(840*u,294*y);
   }
   ctx.globalAlpha=.54-.3*i/58;ctx.stroke();
  }
 }
 const clamp=x=>Math.max(0,Math.min(1,x));
 let prior='';
 host.refresh=()=>{
  const {x,y}=read(),v=Math.round(x*100)+'% organico · '+Math.round(y*100)+'% energia';
  if(prior===v)return;prior=v;label.textContent=v;
  dot.style.left=100*x+'%';dot.style.top=100*(1-y)+'%';chart.title=v+' · Doppio clic per centrare';
 };
 function move(x,y){set(clamp(x),clamp(y));host.refresh();}
 function pointer(e){
  const r=chart.getBoundingClientRect();move((e.clientX-r.left)/r.width,1-(e.clientY-r.top)/r.height);
 }
 chart.onpointerdown=e=>{if(e.button===0){chart.setPointerCapture(e.pointerId);pointer(e);}};
 chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))pointer(e);};
 chart.ondblclick=()=>move(.5,.5);
 chart.onkeydown=e=>{
  const step=e.shiftKey?.01:.05,{x,y}=read(),dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
  if(!dir)return;e.preventDefault();e.stopPropagation();move(x+dir[0]*step,y+dir[1]*step);
 };
 host.refresh();return host;
}