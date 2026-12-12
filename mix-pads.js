// The diagram is a spatial key for each live displacement, independent of
// the two deck previews. Draw as paths so it stays sharp on a projector.
const ns='http://www.w3.org/2000/svg';
function diagram(index){
 const picture=document.createElementNS(ns,'svg');
 picture.setAttribute('viewBox','0 0 94 32');picture.setAttribute('aria-hidden','true');
 for(let line=0;line<9;line++){
  const path=document.createElementNS(ns,'path');
  const a=(line-4)/4;
  let d='';
  for(let n=0;n<=46;n++){
   const x=n/23-1,b=Math.exp(-x*x*4);
   let X=x,Y=a*.84;
   switch(index){
    case 0:Y=a*(.8-.74*b);break;
    case 1:Y+=Math.sin(a*2.7+x*5)*b*.48;X+=.18*Math.cos(4*x-1.6*a)*b;break;
    case 2:Y+=.26*Math.sin(x*3+a*2);path.setAttribute('stroke-dasharray',(line%3+1)+' 3');break;
    case 3:Y+=.38*Math.sin(10*x+a*1.6)*b;break;
    case 4:Y+=.52*(1-Math.abs(x*2+a*.52))*b;break;
    case 5:Y=.95*Math.sin(4*x+a*2.35);break;
    case 6:Y=a*.78+.35*Math.cos(x*7+a)*b;break;
    case 7:{const t=2.8*Math.exp(-x*x*3-a*a*2),y=Y*.44;X=x*Math.cos(t)-y*Math.sin(t);Y=(x*Math.sin(t)+y*Math.cos(t))*2.2;break;}
    case 8:X=x*(1-.82*b);Y=a*(.85-.73*b)+.17*Math.sin(4*x);break;
   }
   d+=(n?'L':'M')+(47+X*46).toFixed(2)+' '+(16-Y*13).toFixed(2);
  }
  path.setAttribute('fill','none');path.setAttribute('stroke',a<0?'#ff8065':'#72ded0');
  path.setAttribute('stroke-width','.93');path.setAttribute('d',d);picture.append(path);
 }
 return picture;
}
export function mixPads(mount,keys,change){
 const area=document.createElement('section'),tabs=document.createElement('div');
 area.className='vj-mix-browser';tabs.className='vj-mix-types';area.append(tabs);
 const panels=['Classiche','Materia'].map((name,i)=>{
  const tab=document.createElement('button'),group=document.createElement('div');
  tab.type='button';tab.textContent=name;tab.onclick=()=>open(i);
  group.className='pg-transition-pads';group.setAttribute('aria-label',name);group.setAttribute('role','group');
  tabs.prepend(tab);area.append(group);
  return {tab,group};
 });
 function open(index){panels.forEach(({tab,group},i)=>{tab.setAttribute('aria-pressed',String(index===i));group.hidden=index!==i;});}
 keys.forEach(([key,label],i)=>{
  const bank=+(i>=7),pad=document.createElement('button');pad.type='button';
  pad.dataset.transitionPad=key;pad.onclick=()=>change(i/(keys.length-1));
  pad.append(label);
  if(bank)pad.prepend(diagram(i-7));
  panels[bank].group.append(pad);
 });
 mount.append(area);
 let active;
 return value=>{
  if(value===active)return;
  active=value;
  const i=keys.findIndex(([key])=>key===value);
  open(+(i>=7));
  for(const pad of area.querySelectorAll('[data-transition-pad]'))pad.setAttribute('aria-pressed',String(pad.dataset.transitionPad===value));
 };
}

