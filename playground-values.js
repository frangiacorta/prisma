import {parameterUnits} from './parameter-units.js?v=ea6d9c0521f3';

// Only the editor uses these scales. MIDI, gamepad and saved macro endpoints
// keep the native range declared by the scene's parameter catalogue.
export function parameterEditor(parameter,initial,write,{slider=true,label=parameter.name}={}){
 const {path,name,min,max,step}=parameter;
 const scale=parameterUnits(path,[name,min,max,step]);
 const host=document.createElement('span');
 host.className=slider?'pg-param-value':'pg-route-value';
 if(scale.choices){
  const choice=document.createElement('select');
  for(const item of scale.choices){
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
  current=value;input.value=scale.number(value);input.title=scale.format(value);
  if(!range)return;
  range.value=curved?scale.toFraction(value):scale.number(value);
  range.setAttribute('aria-valuetext',scale.format(value));
 }
 function change(value){display(value);write(value);}
 if(range){
  range.type='range';range.min=curved?0:scale.displayMin;range.max=curved?1:scale.displayMax;range.step=curved?.0001:scale.displayStep;
  range.setAttribute('aria-label',label);host.append(range);
  range.oninput=()=>change(curved?scale.fromFraction(range.valueAsNumber):scale.raw(range.valueAsNumber));
  if(curved)range.onkeydown=event=>{
   const sign={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[event.key];
   if(sign){event.preventDefault();change(scale.nudge(current,sign));}
  };
 }
 if(scale.numberStep==='any')input.onkeydown=event=>{
  const direction={ArrowUp:1,ArrowDown:-1}[event.key];if(!direction)return;
  event.preventDefault();change(scale.nudge(current,direction));
 };
 input.onchange=()=>{
  if(!Number.isFinite(input.valueAsNumber)){display(current);return;}
  change(scale.snap(scale.raw(input.valueAsNumber)));
 };
 host.append(input);
 if(scale.unit){const unit=document.createElement('small');unit.className='pg-unit';unit.textContent=scale.unit;unit.setAttribute('aria-hidden','true');host.append(unit);}
 display(initial);return host;
}
