import {axisValue,catchesValue,normalizeBinding} from './playground-model.js?v=aade9976d11e';
import {LIVE_LFOS,mappedSequenceControl,setLfoControl,setSequenceUnit} from './playground-signals.js?v=aade9976d11e';
// Switches quantize every write to 0 or 1. Sending a tenth of their range
// on each key press or wheel tick would always round back to the same value.
const switchControl=/^(?:sequence|step:\d+|sequence\.[1-3]\.(?:muted|step\.\d+)|lfo\.[12]\.enabled|play:[AB]|blackout|freeze|strobe|invert|quantize|preview\.B|flow\.(?:enabled|paused|musicAuto))$/;
const intervalsFor=(key,target)=>target.steps>1?target.steps-1:switchControl.test(key)?1:0;
export class PlaygroundInputs{
 pressedKeys=new Set();
 constructor(config,targets,notify=()=>{},surface=null){this.config=config;this.targets=targets;this.notify=notify;this.previous=new Map();this.picked=new Set();this.held=new Map();this.padBaseline=new Map();this.learning=null;this.closed=false;this.controller=new AbortController();const signal=this.controller.signal;
  window.addEventListener('keydown',e=>this.key(e,true),{capture:true,signal});window.addEventListener('keyup',e=>this.key(e,false),{capture:true,signal});window.addEventListener('blur',()=>this.release(),{signal});document.addEventListener('visibilitychange',()=>{if(document.hidden)this.release();},{signal});window.addEventListener('gamepaddisconnected',()=>{this.release();this.notify('Joystick scollegato');},{signal});this.poll=this.poll.bind(this);this.raf=requestAnimationFrame(this.poll);
  if(surface)this.attachSurface(surface,signal);
 }
 attachSurface(surface,signal){
  let drag=null;
  const mapped=control=>Object.entries(this.config.bindings).some(([key,b])=>b.input.kind==='pointer'&&b.input.control===control&&this.targets(key));
  surface.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||!(mapped('x')||mapped('y')))return;
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};
   surface.setPointerCapture(e.pointerId);
  },{signal});
  surface.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId)return;
   const box=surface.getBoundingClientRect();
   if(!box.width||!box.height)return;
   if(e.clientX!==drag.x)this.receive({kind:'pointer',control:'x'},Math.min(1,Math.max(0,(e.clientX-box.left)/box.width)));
   if(e.clientY!==drag.y)this.receive({kind:'pointer',control:'y'},Math.min(1,Math.max(0,1-(e.clientY-box.top)/box.height)));
   drag.x=e.clientX;drag.y=e.clientY;
  },{signal});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,e=>{if(drag?.id===e.pointerId)drag=null;},{signal});
  surface.addEventListener('wheel',e=>{
   if(e.ctrlKey||!e.deltaY||!mapped('wheel'))return;
   e.preventDefault();
   const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?surface.clientHeight:1);
   this.receive({kind:'pointer',control:'wheel'},Math.max(-.2,Math.min(.2,-pixels/1500)));
  },{passive:false,signal});
 }
 key(e,down){
  if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')return;
  if(e.code==='Escape'&&this.learning){e.preventDefault();e.stopImmediatePropagation();this.learning=null;this.notify('Assegnazione annullata');return;}
  const input={kind:'key',code:e.code};
  if(!down){
   if(!this.pressedKeys.delete(e.code))return;
   e.preventDefault();e.stopImmediatePropagation();this.receive(input,0);return;
  }
  if(!normalizeBinding(input)||e.isComposing)return;
  if(down&&!this.learning&&(document.querySelector('dialog[open]')||e.target.closest?.('input:not([type=range],[type=checkbox],[type=button],[type=radio]),select,textarea,[role=menu],[contenteditable=true]')||e.ctrlKey||e.metaKey||e.altKey))return;
  if(this.learning&&(e.ctrlKey||e.metaKey||e.altKey))return;
  if(this.learning||Object.entries(this.config.bindings).some(([k,b])=>b.input.kind==='key'&&b.input.code===e.code&&(this.targets(k)||this.held.has(k)))){
   if(down&&!this.learning&&(e.code==='Space'&&e.target.closest?.('button,summary,[role=button]')||e.target.closest?.('.pg-history')&&['ArrowLeft','ArrowRight','Home','End','Enter'].includes(e.code)||e.code.startsWith('Arrow')&&e.target.closest?.('.pg-xy,.pg-pad-xy,[role=separator],input[type=range],[role=tablist]')))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.repeat){this.pressedKeys.add(e.code);this.receive(input,1);}
  }
 }
 learn(target,mode='toggle',invert=false,pickup=true){this.release();this.learning={target,mode,invert,pickup};this.padBaseline.clear();for(const p of navigator.getGamepads?.()||[])if(p)p.axes.forEach((v,i)=>this.padBaseline.set(p.id+':'+i,v));this.notify('Premi un tasto, un pulsante o muovi un controllo MIDI. Esc annulla.');}
 match(a,b){return a.kind===b.kind&&(a.kind==='key'?a.code===b.code:a.kind==='pointer'?a.control===b.control:a.index===b.index&&(!a.device||a.device===b.device)&&(a.kind==='cc'||a.kind==='note'?a.channel===b.channel:true));}
 assign(target,input,mode='toggle',invert=false,pickup=true){
  const learned=normalizeBinding(input);if(!learned)return false;
  this.release();this.learning=null;
  const moved=[];
  if(['key','pointer'].includes(learned.kind))for(const [k,b]of Object.entries(this.config.bindings))if(k!==target&&this.match(b.input,learned)){delete this.config.bindings[k];moved.push(k);}
  const range=this.config.bindings[target]?.range;
  this.config.bindings[target]={input:learned,mode,invert,pickup};
  if(range)this.config.bindings[target].range=range;
  this.notify('assigned',target,moved);
  return true;
 }
 receive(input,value){
  if(this.closed||document.hidden)return;
  if(this.learning&&(input.kind==='axis'||input.kind==='cc'||value>.5)){
   const l=this.learning;this.assign(l.target,input,l.mode,l.invert,l.pickup);return;
  }
  for(const [key,b]of Object.entries(this.config.bindings)){
   if(!this.match(b.input,input))continue;
   const target=this.targets(key);
   if(!target){if(value===0){this.previous.delete(key);this.releaseHeld(key);}continue;}
   if(input.kind==='pointer'&&input.control==='wheel'){
    const delta=b.invert?-value:value;
    if(delta===0)continue;
    if(target.kind==='action')target.set(1);
    else {
     const intervals=intervalsFor(key,target);
     target.set(Math.max(0,Math.min(1,target.get()+(intervals?Math.sign(delta)/intervals:delta))));
    }
    continue;
   }
   const analog=['axis','cc','pointer'].includes(input.kind),v=analog&&b.invert?1-value:value,old=this.previous.get(key);this.previous.set(key,v);
   if(analog){
    if(old===v)continue;
    const current=target.get();if(b.pickup&&!this.picked.has(key)&&target.kind!=='action'){if(!catchesValue(old,v,current))continue;this.picked.add(key);}if(target.kind==='action'){if(v>.6&&(old??0)<=.6)target.set(1);}else target.set(v);
   }else{
    const down=v>.5,was=(old??0)>.5;if(down===was)continue;
    if(b.mode==='hold'&&target.kind!=='action'){
     if(down){this.held.set(key,{value:target.get(),target});target.set(b.invert?0:1);}else this.releaseHeld(key);
    }else if(down){
     if(target.kind==='action')target.set(1);
     else if(b.mode==='step'){
      const intervals=intervalsFor(key,target)||10;
      const next=Math.round(target.get()*intervals)+(b.invert?-1:1);
      target.set((next+intervals+1)%(intervals+1)/intervals);
     }else target.set(target.get()>.5?0:1);
    }
   }
  }
 }
 // A hand edit takes ownership from a momentary key. Its release or a
 // later window blur must not restore a stale value over the new edit.
 manual(key){this.held.delete(key);this.picked.delete(key);this.previous.delete(key);}
 snapshot(snapshot){
  if(!snapshot)return snapshot;
  for(const [key,held]of this.held){
   if(key.startsWith('fx.')){const [,bus,effect]=key.split('.');if(snapshot.liveFx?.[bus])snapshot.liveFx[bus][effect]=held.value;}
   if(['blackout','freeze','invert','strobe','quantize'].includes(key))snapshot[key]=held.value>=.5;
   if(['master','mix','bDesaturation'].includes(key))snapshot[key]=held.value;
   if(key==='bSignal')snapshot.bSignal=2*held.value-1;
   if(key==='preview.B')snapshot.previewB=held.value>=.5;
   if(key==='sequence'||key.startsWith('sequence.')||key.startsWith('step:')){
    const control=mappedSequenceControl(snapshot.sequence,key);
    if(control)setSequenceUnit(control.track,control.field,held.value);
   }
   const lfo=/^lfo\.([12])\.(enabled|rate|depth)$/.exec(key);
   if(lfo)setLfoControl(snapshot,LIVE_LFOS[+lfo[1]-1],lfo[2],held.value);
  }
  return snapshot;
 }
 releaseHeld(key){const held=this.held.get(key);if(!held)return;this.held.delete(key);held.target.set(held.value);}
 release(){for(const key of this.held.keys())this.releaseHeld(key);this.previous.clear();this.picked.clear();this.pressedKeys.clear();}
 poll(){if(this.closed)return;this.raf=requestAnimationFrame(this.poll);if(document.hidden)return;for(const p of navigator.getGamepads?.()||[]){if(!p)continue;p.axes.forEach((v,i)=>{if(this.learning){const key=p.id+':'+i;if(!this.padBaseline.has(key))this.padBaseline.set(key,v);if(Math.abs(v-this.padBaseline.get(key))<.3)return;}this.receive({kind:'axis',index:i,device:p.id},axisValue(v));});p.buttons.forEach((b,i)=>this.receive({kind:'button',index:i,device:p.id},b.pressed?1:0));}}
 async connectMidi(){
  if(!navigator.requestMIDIAccess){this.notify('MIDI non disponibile in questo browser. Usa Chrome con HTTPS o localhost.');return false;}
  try{this.midi=await navigator.requestMIDIAccess({sysex:false});if(this.closed)return false;const connect=()=>{for(const p of this.midi.inputs.values())p.onmidimessage=e=>{const [s,n,v]=e.data,kind=s&240;if(kind!==176&&kind!==144&&kind!==128)return;this.receive({kind:kind===176?'cc':'note',index:n,channel:s&15,device:p.id},kind===128?0:kind===176?v/127:v?1:0);};};connect();this.midi.onstatechange=e=>{if(e.port.state==='disconnected')this.release();connect();this.notify('MIDI · '+this.midi.inputs.size+' ingressi');};this.notify('MIDI · '+this.midi.inputs.size+' ingressi');return true;}catch(e){this.notify('MIDI non collegato: '+e.message);return false;}
 }
 dispose(){this.release();this.closed=true;cancelAnimationFrame(this.raf);this.controller.abort();if(this.midi){this.midi.onstatechange=null;for(const p of this.midi.inputs.values())p.onmidimessage=null;}}
}
