import {parameterUnits} from './parameter-units.js?v=0ed022db8ea9';
import {keyboardParameterValue,updateRangeReadout} from './parameter-fields.js?v=0ed022db8ea9';

// Only the editor uses these scales. MIDI, gamepad and saved macro endpoints
// keep the native range declared by the scene's parameter catalogue.
export function parameterEditor(parameter,initial,write,{slider=true,label=parameter.name}={}){
 const {path,name,min,max,step}=parameter;
 const scale=parameterUnits(path,[name,min,max,step]);
 const host=document.createElement('span');
 host.className=slider?'pg-param-value':'pg-route-value';
 const choices=parameter.choices||scale.choices;
 if(choices){
  const choice=document.createElement('select');
  for(const item of choices){
   if(item.value>=min&&item.value<=max)choice.add(new Option(item.label,item.value));
  }
  choice.value=String(initial);
  choice.setAttribute('aria-label',label);
  choice.onchange=()=>write(Number(choice.value));
  host.append(choice);
  return host;
 }
 const input=document.createElement('input');
 input.type='number';input.min=scale.displayMin;input.max=scale.displayMax;input.step=scale.numberStep;
 input.setAttribute('aria-label',scale.field(label));
 const range=slider?document.createElement('input'):null;
 const curved=scale.curve!=='linear';
 let current=initial;
 function display(value){
  current=value;input.value=scale.inputNumber(value);input.title=scale.format(value);
  if(!range)return;
  range.value=curved?scale.toFraction(value):scale.number(value);
  updateRangeReadout(range,scale,value);
 }
 function change(value){display(value);write(value);}
 if(range){
  range.type='range';range.min=curved?0:scale.displayMin;range.max=curved?1:scale.displayMax;range.step=curved?'any':scale.displayStep;
  range.setAttribute('aria-label',label);host.append(range);
  range.oninput=()=>change(curved?scale.fromFraction(range.valueAsNumber):scale.raw(range.valueAsNumber));
  if(curved)range.onkeydown=event=>{
   const next=keyboardParameterValue(event,scale,current,false);
   if(next!==undefined){event.preventDefault();if(next!==current)change(next);}
  };
 }
 if(scale.numberStep==='any')input.onkeydown=event=>{
  const next=keyboardParameterValue(event,scale,scale.raw(input.valueAsNumber),true);
  if(next!==undefined){event.preventDefault();if(next!==current)change(next);}
 };
 input.onchange=()=>{
  if(!Number.isFinite(input.valueAsNumber)){display(current);return;}
  change(scale.snap(scale.raw(input.valueAsNumber)));
 };
 host.append(input);
 if(scale.unit){const unit=document.createElement('small');unit.className='pg-unit';unit.textContent=scale.unit;unit.setAttribute('aria-hidden','true');host.append(unit);}
 host.syncValue=display;
 display(initial);return host;
}
