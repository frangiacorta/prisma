import {parameterUnits} from './parameter-units.js?v=56856eb9f2f4';

const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export {escape as escapeMarkup};
const schemas=new Map();
export const schemaFor=row=>schemas.get(row?.closest('[data-scale-schema]')?.dataset.scaleSchema);
const position=(units,value)=>(100*units.toFraction(value))+'%';

export function updateRangeReadout(el,units,value){
 el.setAttribute('aria-valuemin',units.displayMin);
 el.setAttribute('aria-valuemax',units.displayMax);
 el.setAttribute('aria-valuenow',units.inputNumber(value));
 el.setAttribute('aria-valuetext',units.format(value));
 el.style.setProperty('--meter',position(units,value));
 if(units.bipolar){
  el.dataset.bipolar='';
  el.style.setProperty('--signed-pos',position(units,value));
 }
}

export function parameterRow({key,meta,value,id,rangeAttr,numberAttr,label=meta[0],ends,extra='',inputAttr=''}){
 const schema=JSON.stringify([key,...meta]);
 let units=schemas.get(schema);
 if(!units){units=parameterUnits(key,meta);schemas.set(schema,units);}
 const nonlinear=units.curve!=='linear';
 const range=nonlinear?'data-log="true" min="0" max="1" step="any"':'min="'+meta[1]+'" max="'+meta[2]+'" step="'+meta[3]+'"';
 const title=String(label).replace(/\s*·\s*(%|°|px|nm|s|ms|EV|×|Hz|BPM|secondi)\s*$/i,(match,unit)=>unit===units.unit||unit==='secondi'&&units.unit==='s'?'':match);
 const suffix=units.unit?'<span class="parameter-unit" aria-hidden="true" title="'+escape(units.unitName)+'">'+escape(units.unit==='u'?'unità':units.unit==='cicli'?'×/loop':units.unit)+'</span>':'';
 const named=units.choices?'<output class="parameter-choice">'+escape(units.format(value))+'</output>':'';
 const captions=ends?'<div class="range-ends"><span>'+escape(ends[0])+'</span><span>'+escape(ends[1])+'</span></div>':'';
 return '<div class="param" data-scale-schema="'+escape(schema)+'"><div class="param-line"><label for="'+escape(id)+'">'+escape(title)+'</label>'+extra+named+
  '<input class="number" type="number" '+inputAttr+' '+numberAttr+' aria-label="'+escape(units.field(title))+'" min="'+units.displayMin+'" max="'+units.displayMax+'" step="'+units.numberStep+'" value="'+units.inputNumber(value)+'">'+suffix+'</div>'+
  '<input type="range" id="'+escape(id)+'" '+inputAttr+' '+rangeAttr+' '+range+' value="'+(nonlinear?units.toFraction(value):value)+'" '+
  (units.bipolar?'data-bipolar style="--signed-pos:'+position(units,value)+'" ':'style="--meter:'+position(units,value)+'" ')+'aria-valuemin="'+units.displayMin+'" aria-valuemax="'+units.displayMax+'" aria-valuenow="'+units.inputNumber(value)+'" aria-valuetext="'+escape(units.format(value))+'">'+captions+'</div>';
}

export function fieldRaw(el){
 const units=schemaFor(el);
 if(!units)return el.valueAsNumber;
 return el.type==='number'?units.raw(el.valueAsNumber):el.dataset.log?units.fromFraction(el.valueAsNumber):el.valueAsNumber;
}

export function syncField(el,value,commit=false){
 if(!el||!Number.isFinite(value))return;
 const units=schemaFor(el);
 if(!units){if(commit||el!==document.activeElement)el.value=value;return;}
 if(el.type==='range'){
  el.value=el.dataset.log?units.toFraction(value):value;
  updateRangeReadout(el,units,value);
  const choice=el.closest('.param')?.querySelector('.parameter-choice');if(choice)choice.value=units.format(value);
 }else if(commit||el!==document.activeElement)el.value=units.inputNumber(value);
}

export function keyboardParameterValue(event,units,raw,number){
 if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||!Number.isFinite(raw))return;
 // Keep standard cursor navigation, selection and editing keys in number fields.
 if(number&&event.key!=='ArrowUp'&&event.key!=='ArrowDown')return;
 if(!number&&event.key==='Home')return units.fromFraction(0);
 if(!number&&event.key==='End')return units.fromFraction(1);
 const direction={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:1,PageDown:-1}[event.key];
 if(direction===undefined)return;
 // Arrows move by the displayed step, even on a logarithmic track.
 // Page keys still travel a tenth of the physical slider.
 return units.nudge(raw,direction,event.key.startsWith('Page')?.1:0);
}

export function installScaleKeys(root){
 // Shift-drag starts at the current value, even if the click is far from the
 // handle. All values, including the end stops, use the actual slider schema.
 root.addEventListener('pointerdown',e=>{
  const el=e.target;
  if(e.button!==0||e.altKey||e.ctrlKey||e.metaKey||!el.matches('input[type=range][data-param],input[type=range][data-path]')||el.disabled)return;
  const units=schemaFor(el);if(!units||!Number.isFinite(el.valueAsNumber))return;
  const box=el.getBoundingClientRect(),initial=fieldRaw(el),start=units.toFraction(initial);
  const id=e.pointerId,precision=e.shiftKey,scope=new AbortController(),opts={signal:scope.signal,capture:true};
  const tip=document.createElement('output');
  tip.className='precision-strip';
  const min=document.createElement('span'),value=document.createElement('strong'),max=document.createElement('span');
  min.textContent=units.format(units.fromFraction(0));
  max.textContent=units.format(units.fromFraction(1));
  tip.append(min,value,max);document.body.append(tip);
  tip.setAttribute('aria-hidden','true');
  tip.style.width=Math.max(254,Math.min(box.width,430))+'px';
  tip.style.left=Math.max(4,Math.min(box.left,innerWidth-tip.offsetWidth-5))+'px';
  tip.style.top=(box.bottom+38>innerHeight?box.top-34:box.bottom+2)+'px';
  const refresh=()=>{value.textContent=(precision?'Fine · ':'')+units.format(fieldRaw(el));};
  refresh();
  el.addEventListener('input',refresh,opts);
  if(precision){
   e.preventDefault();el.setPointerCapture(id);el.focus({preventScroll:true});
   window.addEventListener('pointermove',ev=>{
    if(ev.pointerId!==id||!el.isConnected)return;
    const t=start+((ev.clientX-e.clientX)+(e.clientY-ev.clientY))/(Math.max(120,box.width-12)*10);
    const raw=units.fromFraction(Math.max(0,Math.min(1,t)));
    if(Math.abs(fieldRaw(el)-raw)<1e-12)return;
    syncField(el,raw);el.dispatchEvent(new Event('input',{bubbles:true}));
   },opts);
  }
  const end=ev=>{
   if(ev.type==='blur'&&ev.target!==window&&ev.target!==el)return;
   if(ev.pointerId!=null&&id!==ev.pointerId||ev.type==='keydown'&&ev.key!=='Escape')return;
   scope.abort();tip.remove();
   if(!precision)return;
   if(el.hasPointerCapture(id))el.releasePointerCapture(id);
   if(!el.isConnected||Math.abs(fieldRaw(el)-initial)<1e-12)return;
   if(ev.key==='Escape'||ev.type==='pointercancel'){
    syncField(el,initial);el.dispatchEvent(new Event('input',{bubbles:true}));
   }else el.dispatchEvent(new Event('change',{bubbles:true}));
  };
  for(const name of ['pointerup','pointercancel','lostpointercapture','blur','keydown'])window.addEventListener(name,end,opts);
 });
 // Drag on a value to scrub the actual slider path (including log scales).
 // A click without movement still places the caret for exact keyboard input.
 let drag=null;
 root.addEventListener('pointerdown',e=>{
  const el=e.target;
  if(e.button!==0||!el.matches('input.number[data-number]')||el.disabled||el.readOnly||e.pointerType==='touch')return;
  const units=schemaFor(el);if(!units||!Number.isFinite(el.valueAsNumber))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,el,units,t:units.toFraction(fieldRaw(el))};
 });
 root.addEventListener('pointermove',e=>{
  const d=drag;if(!d||e.pointerId!==d.id||!e.buttons)return;
  const dx=e.clientX-d.x,dy=d.y-e.clientY;
  if(!d.active&&Math.hypot(dx,dy)<4)return;
  if(!d.active){d.active=true;d.el.setPointerCapture(d.id);d.el.focus({preventScroll:true});}
  d.x=e.clientX;d.y=e.clientY;
  d.t=Math.max(0,Math.min(1,d.t+(dx+dy)/(e.shiftKey?2400:240)));
  const value=d.units.inputNumber(d.units.fromFraction(d.t));
  if(+value===d.el.valueAsNumber)return;
  d.el.value=value;d.el.dispatchEvent(new Event('input',{bubbles:true}));d.dirty=true;
 });
 const end=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const d=drag;drag=null;
  if(d.dirty)d.el.dispatchEvent(new Event('change',{bubbles:true}));
 };
 root.addEventListener('pointerup',end);root.addEventListener('pointercancel',end);root.addEventListener('lostpointercapture',end);

 root.addEventListener('input',event=>{
  const el=event.target;
  if(el.type!=='range')return;
  const units=schemaFor(el);
  if(units)updateRangeReadout(el,units,fieldRaw(el));
 });
 root.addEventListener('keydown',event=>{
  const el=event.target;
  if(!el.matches?.('input[type=range][data-log],input.number[step=any]')||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey)return;
  const units=schemaFor(el);if(!units)return;
  const number=el.type==='number';
  const next=keyboardParameterValue(event,units,fieldRaw(el),number);
  if(next===undefined)return;
  event.preventDefault();
  const display=number?units.number(next):units.toFraction(next);
  if(Number(el.value)===display)return;
  el.value=display;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
 });
}
