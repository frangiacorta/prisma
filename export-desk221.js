// The renderer owns the values, progress and cancellation. The shortcuts below
// use the same change events as the existing resolution and format selectors.
const formats = {
 png:['PNG','Conserva i dettagli e la trasparenza.'],
 jpeg:['JPEG','File leggero. Le aree trasparenti usano il colore di sfondo.'],
 webp:['WebP','File compatto con supporto per la trasparenza.']
};
const presets = [
 ['1920,1080', '16:9', 'Full HD', 24, 14],
 ['1080,1920', '9:16', 'Verticale', 11, 19],
 ['1024,1024', '1:1', 'Quadrato', 17, 17],
 ['3840,2160', '16:9', '4K', 24, 14]
];

export function mountExportDesk(){
 const dialog=document.querySelector('#export-dialog');
 if(!dialog||dialog.classList.contains('export-desk'))return;
 dialog.classList.add('export-desk');
 const options=dialog.querySelector('#export-options');
 const tabs=[...dialog.querySelectorAll('[data-export]')];
 const labels={image:'Immagine',video:'Video MP4',wallpaper:'Wallpaper HTML'};
 tabs.forEach(tab=>tab.textContent=labels[tab.dataset.export]);
 dialog.setAttribute('aria-label','Esporta');
 let lastFormat='png';
 const choose=(select,value)=>{
  select.value=value;
  select.dispatchEvent(new Event('change',{bubbles:true}));
 };
 function build(){
  options.onchange=null;
  const active=tabs.find(tab=>tab.classList.contains('selected'));
  tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab===active)));
  dialog.dataset.output=active.dataset.export;
  const finishing=options.querySelector('#export-finishing');
  if(!finishing)return;
  const note=finishing.previousElementSibling;
  note.classList.add('included-filters');
  note.textContent='Filtri attivi inclusi anche durante il confronto.';
  finishing.textContent='Regola filtri';
  note.append(finishing);
  const resolution=options.querySelector('#export-resolution');
  if(!resolution){
   const info=options.querySelector('.export-note');
   info?.append(' La luce RTX del PC viene sostituita dall’illuminazione locale.');
   return;
  }
  const width=options.querySelector('#export-width'),height=options.querySelector('#export-height');
  const quick=document.createElement('div');
  quick.className='export-sizes';
  quick.setAttribute('role','group');
  quick.setAttribute('aria-label','Dimensioni rapide');
  const meta=options.querySelector('#export-meta');
  const sync=()=>{
   for(const button of quick.children)button.setAttribute('aria-pressed',String(button.dataset.size===width.value+','+height.value));
  };
  for(const [size,ratio,name,w,h] of presets){
   const button=document.createElement('button');
   button.type='button';
   button.dataset.size=size;
   button.title=name+' · '+ratio+' · '+size.replace(',',' × ')+' px';
   button.setAttribute('aria-label',button.title);
   const shape=document.createElement('span');
   shape.style.width=w+'px';
   shape.style.height=h+'px';
   button.append(shape,ratio);
   if(name==='Full HD'||name==='4K'){
    const detail=document.createElement('small');
    detail.textContent=name==='4K'?'4K':'FHD';
    button.append(detail);
   }
   button.onclick=()=>choose(resolution,size);
   quick.append(button);
  }
  resolution.closest('label').before(quick);
  resolution.closest('label').classList.add('export-resolution-field');
  const swap=document.createElement('button');
  swap.type='button';
  swap.className='export-swap';
  swap.title='Scambia larghezza e altezza';
  swap.setAttribute('aria-label',swap.title);
  swap.textContent='⇄';
  swap.onclick=()=>{
   if(!width.value||!height.value||!width.reportValidity()||!height.reportValidity())return;
   const flipped=height.value+','+width.value;
   if([...resolution.options].some(option=>option.value===flipped))choose(resolution,flipped);
   else{
    [width.value,height.value]=[height.value,width.value];
    width.dispatchEvent(new Event('change',{bubbles:true}));
   }
  };
  width.closest('label').after(swap);
  width.closest('.two-col').classList.add('export-dimensions');
  meta.setAttribute('role','status');
  const format=options.querySelector('#file-format');
  if(format){
   const hint=options.querySelector('.help');
   format.value=lastFormat;
   const showFormat=()=>{
    lastFormat=format.value;
    const [name,info]=formats[lastFormat];
    hint.textContent='Fotogramma corrente. '+info;
    dialog.querySelector('#download-label').textContent='Scarica '+name;
   };
   format.closest('label').classList.add('export-format-field');
   format.closest('label').after(hint);
   format.onchange=showFormat;
   showFormat();
  }else{
   const target=options.querySelector('#video-target'),notes=options.querySelector('#video-notes');
   const details=document.createElement('details'),summary=document.createElement('summary');
   details.className='video-guide';
   notes.before(details);
   details.append(summary,notes);
   const desktop=notes.cloneNode(true);
   const updateTarget=()=>{
    const iphone=target.value==='iphone';
    summary.textContent=iphone?'Live Photo su iPhone · 3 secondi':'Come usare il video come sfondo';
    if(iphone){
     notes.textContent='Converti il video in Live Photo, poi scegli Impostazioni → Sfondo → Aggiungi un nuovo sfondo → Live Photo. L’animazione funziona nella schermata di blocco sui dispositivi compatibili. Il video non si ripete sulla schermata Home.';
    }else notes.replaceChildren(...desktop.cloneNode(true).childNodes);
   };
   updateTarget();
   options.querySelector('#export-loop-status').classList.add('export-loop-info');
   details.nextElementSibling.textContent='Tieni la scheda aperta. Il video usa il colore di sfondo anche nelle aree trasparenti.';
   options.onchange=event=>{
    if(event.target===target)updateTarget();
    sync();
   };
  }
  if(format)options.onchange=sync;
  sync();
 }
 // exportUI recreates its fields when opening the dialog or changing tabs.
 // Observe the replacement, ignoring changes within the generated fields.
 new MutationObserver(records=>{
  if(records.some(record=>[...record.addedNodes].some(node=>node.id==='export-finishing')))build();
 }).observe(options,{childList:true});
 if(options.firstElementChild)build();
}
