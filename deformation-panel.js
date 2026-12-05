import {DEFORM_KINDS,DEFORM_ORDERS,DEFORM_META,deformationOrder} from './deformation-stack.js?v=6f2653f3fda9';

const letter=n=>String.fromCharCode(64+n);
function select(key,label,value,names){
 const options=names.map((name,i)=>{
  const [code,text]=Array.isArray(name)?name:[i,name];
  return `<option value="${code}" ${code===Math.round(value)?'selected':''}>${text}</option>`;
 });
 return `<label class="field">${label}<select data-finish-select="${key}">${options.join('')}</select></label>`;
}
export function deformationPanel(s,{details,slider,trackPanel}){
 const enabled=deformationOrder(s).filter(slot=>s['deform'+slot+'Kind']>.5);
 const labels=DEFORM_ORDERS.map(order=>order.filter(slot=>enabled.includes(slot)).map(letter).join(' → '));
 const options=labels.map((label,i)=>[i,label]).filter(([i,label])=>labels.indexOf(label)===i);
 const order=enabled.length>1?select('deformOrder','Ordine di applicazione',labels.indexOf(enabled.map(letter).join(' → ')),options):'';
 const stages=deformationOrder(s).map(slot=>{
  const prefix='deform'+slot,kind=Math.round(s[prefix+'Kind']||0),name=letter(slot);
  const operation=select(prefix+'Kind','Operazione '+name,kind,DEFORM_KINDS);
  if(!kind)return operation;
  return details(name+' · '+DEFORM_KINDS[kind],operation+select(prefix+'Axis','Asse',s[prefix+'Axis']??1,['X','Y','Z'])+
   slider(prefix+'Gain')+slider(prefix+'Center')+slider(prefix+'Width')+
   ['Gain','Center','Width'].map(suffix=>trackPanel('motions.'+prefix+suffix,DEFORM_META[prefix+suffix][0])).join(''));
 }).join('');
 return details('Deformazioni in serie',order+stages);
}
