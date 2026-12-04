import {parameterUnits} from './parameter-units.js?v=ea6d9c0521f3';

const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const schemas=new Map();
export const schemaFor=row=>schemas.get(row?.closest('[data-scale-schema]')?.dataset.scaleSchema);

export function parameterRow({key,meta,value,id,rangeAttr,numberAttr,label=meta[0],ends,extra='',inputAttr=''}){
 const schema=JSON.stringify([key,...meta]);
 let units=schemas.get(schema);
 if(!units){units=parameterUnits(key,meta);schemas.set(schema,units);}
 const nonlinear=units.curve!=='linear';
 const range=nonlinear?'data-log="true" min="0" max="1" step="any"':'min="'+meta[1]+'" max="'+meta[2]+'" step="'+meta[3]+'"';
 const title=String(label).replace(/\s*·\s*(%|°|px|nm|s|ms|EV|×|Hz|BPM|secondi)\s*$/i,(match,unit)=>unit===units.unit||unit==='secondi'&&units.unit==='s'?'':match);
 const suffix=units.unit?'<span class="parameter-unit" aria-hidden="true">'+escape(units.unit)+'</span>':'';
 const named=units.choices?'<output class="parameter-choice">'+escape(units.format(value))+'</output>':'';
 const captions=ends?'<div class="range-ends"><span>'+escape(ends[0])+'</span><span>'+escape(ends[1])+'</span></div>':'';
 return '<div class="param" data-scale-schema="'+escape(schema)+'"><div class="param-line"><label for="'+escape(id)+'">'+escape(title)+'</label>'+extra+named+
  '<input class="number" type="number" '+inputAttr+' '+numberAttr+' aria-label="'+escape(units.field(title))+'" min="'+units.displayMin+'" max="'+units.displayMax+'" step="'+units.numberStep+'" value="'+units.number(value)+'">'+suffix+'</div>'+
  '<input type="range" id="'+escape(id)+'" '+inputAttr+' '+rangeAttr+' '+range+' value="'+(nonlinear?units.toFraction(value):value)+'" aria-valuetext="'+escape(units.format(value))+'">'+captions+'</div>';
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
  el.setAttribute('aria-valuetext',units.format(value));
  const choice=el.closest('.param')?.querySelector('.parameter-choice');if(choice)choice.value=units.format(value);
 }else if(commit||el!==document.activeElement)el.value=units.number(value);
}

export function installScaleKeys(root){
 root.addEventListener('keydown',event=>{
  const el=event.target;
  if(!el.matches?.('input[type=range][data-log],input.number[step=any]')||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey)return;
  const units=schemaFor(el);if(!units)return;
  const direction={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:1,PageDown:-1}[event.key];
  if(direction===undefined&&event.key!=='Home'&&event.key!=='End')return;
  event.preventDefault();
  const next=event.key==='Home'?units.fromFraction(0):event.key==='End'?units.fromFraction(1):units.nudge(fieldRaw(el),direction,event.key.startsWith('Page')?.1:.001);
  const display=el.type==='number'?units.number(next):units.toFraction(next);
  if(Number(el.value)===display)return;
  el.value=display;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
 });
}
