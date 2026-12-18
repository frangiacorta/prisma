import {BASE_FORMS,BASE_PLANES} from './base-forms.js?v=439d312a394e';

// Two columns: round profiles and extrusions on the left, polyhedra on the
// right. The positions in this list must never become saved form indices.
const order=[0,2,1,3,7,4,8,5,9,6,10,12,11,13];
const details=[
 'Superficie sferica','Disco sottile','6 facce quadrate','4 facce triangolari',
 '8 facce triangolari','20 facce triangolari','12 facce pentagonali',
 '2 basi circolari','Base circolare','Base quadrata','2 basi triangolari',
 '2 basi esagonali','8 triangoli e 6 quadrati','12 facce a rombo'
];
const curved={
 0:'<circle cx="14" cy="14" r="11.5"/><path d="M14 2.5c-10 0-10 23 0 23M2.5 14c0 6 23 6 23 0" fill="none"/>',
 1:'<path d="M2 12.5v3a12 5 0 1 0 24 0v-3"/><ellipse cx="14" cy="12.5" rx="12" ry="5"/>',
 7:'<path d="M4 6.5v15a10 4 0 1 0 20 0v-15"/><ellipse cx="14" cy="6.5" rx="10" ry="4"/>',
 8:'<path d="M14 2 3 21a11 4.5 0 1 0 22 0Z"/><path d="M14 2 19 25" fill="none"/>'
};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const epsilon=1e-6;
// A convex vertex is the intersection of at least three supporting planes.
// Use the renderer's planes to keep even the irregular faces true to scale.
function polyhedron(planes){
 const vertices=[];
 for(let i=0;i<planes.length;i++)for(let j=i+1;j<planes.length;j++)for(let k=j+1;k<planes.length;k++){
  const a=planes[i],b=planes[j],c=planes[k],ab=cross(a,b),det=dot(ab,c);
  if(Math.abs(det)<epsilon)continue;
  const bc=cross(b,c),ca=cross(c,a);
  const v=ab.map((n,d)=>(bc[d]*a[3]+ca[d]*b[3]+n*c[3])/det);
  if(planes.some(f=>dot(f,v)>f[3]+epsilon))continue;
  if(!vertices.some(w=>w.every((x,d)=>Math.abs(x-v[d])<epsilon)))vertices.push(v);
 }
 const yaw=.55,pitch=.38,sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
 const front=[sy*cp,sp,cy*cp],right=[cy,0,-sy],down=[sy*sp,-cp,cy*sp];
 const x=vertices.map(v=>dot(right,v)),y=vertices.map(v=>dot(down,v));
 const center=a=>(Math.max(...a)+Math.min(...a))/2,extent=a=>Math.max(...a)-Math.min(...a);
 const cx=center(x),cy0=center(y),scale=24/Math.max(extent(x),extent(y));
 const points=vertices.map((v,i)=>({v,x:14+(x[i]-cx)*scale,y:14+(y[i]-cy0)*scale}));
 return planes.filter(f=>dot(f,front)>epsilon).map(f=>{
  const face=points.filter(p=>Math.abs(dot(f,p.v)-f[3])<epsilon);
  const mx=face.reduce((s,p)=>s+p.x,0)/face.length,my=face.reduce((s,p)=>s+p.y,0)/face.length;
  const angle=p=>Math.atan2(p.y-my,p.x-mx);
  face.sort((a,b)=>angle(a)-angle(b));
  const coords=face.map(p=>p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ');
  return '<polygon fill-opacity="'+(.2+.12*f[1]-.11*f[0]).toFixed(2)+'" points="'+coords+'"/>';
 }).join('');
}
const icons=new Map();
export function formIcon(index){
 if(!icons.has(index)){
  const content=curved[index]??polyhedron(BASE_PLANES[index]);
  icons.set(index,'<svg aria-hidden="true" viewBox="0 0 28 28" stroke="currentColor" fill="currentColor" fill-opacity=".12" stroke-width="1.3" stroke-linejoin="round">'+content+'</svg>');
 }
 return icons.get(index);
}

// The three-quarter view only replaces the render input for the duration
// of the gesture. Nothing is written to the project, history or automation.
function installView(button){
 const audition=detail=>window.dispatchEvent(new CustomEvent('prisma-audition',{detail}));
 let held=false;
 function start(){
  if(held)return;
  held=true;button.setAttribute('aria-pressed','true');
  audition(s=>{
   Object.assign(s,{rotateX:-22,rotateY:31,rotateZ:0,animateRotation:false});
   for(const axis of ['rotateX','rotateY','rotateZ'])if(s.motions?.[axis])s.motions[axis].enabled=false;
  });
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',stop);
 }
 function stop(){
  if(!held)return;
  held=false;button.setAttribute('aria-pressed','false');
  window.removeEventListener('blur',stop);
  document.removeEventListener('visibilitychange',stop);
  audition(null);
 }
 button.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  button.setPointerCapture(event.pointerId);start();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])button.addEventListener(type,stop);
 for(const type of ['keydown','keyup'])button.addEventListener(type,e=>{
  if(e.key!==' '&&e.key!=='Enter'&&e.key!=='Escape')return;
  e.stopPropagation();e.preventDefault();
  if(e.key==='Escape'||type==='keyup')stop();else if(!e.repeat)start();
 });
}

export function mountBaseSelector(root){
 const grid=root.querySelector('[data-base-form]')?.parentElement;
 if(!grid)return;
 const caption=grid.closest('details')?.querySelector(':scope > summary');
 const buttons=[...grid.querySelectorAll('button[data-base-form]')];
 buttons.sort((a,b)=>order.indexOf(+a.dataset.baseForm)-order.indexOf(+b.dataset.baseForm));
 grid.append(...buttons);
 const selected=buttons.find(b=>b.getAttribute('aria-pressed')==='true')||buttons[0];
 const bar=document.createElement('div');bar.className='base-preview-line';
 bar.innerHTML='<span></span><button type="button" class="quiet" id="base-inspect" aria-pressed="false" aria-label="Tieni premuto per vedere il volume di tre quarti" title="Tieni premuto per vedere la forma da un’altra angolazione. Al rilascio torni alla tua inquadratura.">Vista ¾ · tieni premuto</button>';
 grid.after(bar);installView(bar.lastElementChild);
 const chooser=document.createElement('button');
 chooser.className='primitive-select';chooser.type='button';
 const current=grid.querySelector('[aria-pressed=true]')||selected;
 const label=current.getAttribute('aria-label')||current.textContent;
 chooser.innerHTML=(current===selected?formIcon(+selected.dataset.baseForm):'')+'<span></span>';
 chooser.querySelector('span').textContent=label;
 grid.id='primitive-options';grid.before(chooser);
 chooser.setAttribute('aria-controls',grid.id);
 chooser.setAttribute('aria-label','Scegli forma di base, attuale '+label);
 function expand(open){
  grid.hidden=!open;chooser.setAttribute('aria-expanded',String(open));
 }
 expand(false);
 chooser.addEventListener('click',e=>{expand(grid.hidden);if(!grid.hidden&&!e.detail)current.focus()});
 grid.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();expand(false);chooser.focus();}});
 if(caption)caption.classList.add('primitive-caption');
 function sync(button=selected){
  if(caption)caption.dataset.selectedForm=button===selected?label:BASE_FORMS[button.dataset.baseForm];
  bar.firstElementChild.textContent=details[button.dataset.baseForm];
 }
 function tabStop(target){for(const b of buttons)b.tabIndex=b===target?0:-1;}
 tabStop(selected);sync();
 for(const button of buttons){
  const i=+button.dataset.baseForm;
  button.title=BASE_FORMS[i]+' · '+details[i];
  button.insertAdjacentHTML('afterbegin',formIcon(i));
  button.addEventListener('pointerenter',()=>sync(button));
  button.addEventListener('focus',()=>{sync(button);tabStop(button);});
  button.addEventListener('pointerleave',()=>sync());
  button.addEventListener('blur',()=>{sync();tabStop(selected);});
 }
 grid.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const index=buttons.indexOf(e.target);
  if(index<0)return;
  if(e.key===' '||e.key==='Enter'){e.stopPropagation();return;}
  const targets={Home:0,End:buttons.length-1,Escape:buttons.indexOf(selected),
   ArrowLeft:index-1,ArrowRight:index+1,ArrowUp:index-2,ArrowDown:index+2};
  if(!Object.hasOwn(targets,e.key))return;
  e.preventDefault();e.stopPropagation();buttons[targets[e.key]]?.focus();
 });
}
