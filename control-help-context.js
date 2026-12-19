import {FINISH_FILTERS,TONE_NEUTRAL,glyphCharacters} from './finishing.js?v=ceb9788a771e';
import {CONTROL_NAMES} from './control-vocabulary.js?v=ceb9788a771e';
import {META} from './model.js?v=ceb9788a771e';

const name=key=>CONTROL_NAMES[key]||META[key]?.[0]||key;
const bodyPart={'hand-a':'Mano A','hand-b':'Mano B','arm-a':'Braccio A','arm-b':'Braccio B'};
const need=(message,patch=null)=>({message,patch});
const filterKey=key=>{
 const group=/^finish(Rgb|Mosaic|Cell|Glyph|Edge|Glitch|Warp|Glass|Scan|Palette|Feedback|Print|Brush)/.exec(key)?.[1];
 return group&&FINISH_FILTERS[({Cell:'mosaic',Print:'feedback',Brush:'feedback'})[group]||group.toLowerCase()];
};
const signal=(s,key)=>!Number.isFinite(s[key])||s[key]!==0||s.motions?.[key]?.enabled;

function lightSupport(s,key){
 const [,id,field,property]=key.split('.');
 const light=s.lights?.find(item=>String(item.id)===id);
 if(!light)return null;
 const prefix='lights.'+id+'.';
 if(field!=='enabled'&&light.enabled===false)return need('Accendi la luce '+id+'.',{[prefix+'enabled']:true});
 if(field==='enabled'||field==='power')return null;
 if(field==='orbit'||field==='pulse')return trackSupport(light[field],field==='orbit'?'l’orbita della luce '+id:'la pulsazione della luce '+id,prefix+field,property);
 if(light.power===0&&field!=='visible'&&!light.pulse?.enabled)return need('La potenza della luce '+id+' è zero. Aumentala per illuminare la scena.',{[prefix+'power']:1});
 if(field==='cone'&&light.type!=='spot')return need('Il cono regola una sorgente di tipo Faro.');
 if(field==='grid'&&light.type!=='grid')return need('Il numero di elementi riguarda una sorgente di tipo Griglia.');
 return null;
}

function trackSupport(track,label,path,property){
 if(!track||property==='enabled'||!property)return null;
 if(!track.enabled)return need('Attiva '+label+' per riprodurre le modifiche.',{[path+'.enabled']:true});
 if(track.mode==='points'&&['amplitude','cycles','phase','direction','curve','pace','pacePhase','hold'].includes(property))return need('In Punti nel tempo, modifica la posizione e la pendenza dei punti sulla curva.');
 if(property==='pacePhase'&&track.pace===0)return need('Aumenta l’accelerazione nella stessa traccia per spostare il tratto più veloce.',{[path+'.pace']:.5});
 return null;
}

export function selectionSupport(s,key,selection={}){
 const stage=/^deform([123])(Gain|Center|Width|Axis)$/.exec(key);
 if(stage&&!(s['deform'+stage[1]+'Kind']>.5))return need('Scegli un’operazione in Movimento → Deformazioni in serie.',{['deform'+stage[1]+'Kind']:1});
 if(['flowWarpScale','flowWarpDetail','flowWarpCycles'].includes(key)&&!signal(s,'flowWarpAmount')){
  return need('Per vedere le pieghe, sposta Intensità del flusso da zero.',{flowWarpAmount:.55});
 }
 if(key.startsWith('lights.'))return lightSupport(s,key);
 if(key.startsWith('motions.')){
  const [,target,property]=key.split('.');
  return trackSupport(s.motions?.[target],'la traccia «'+name(target)+'»','motions.'+target,property);
 }
 if(key.startsWith('body.')){
  const [,field,id,property]=key.split('.'),body=s.bodyTracking;
  if(field==='sources'&&property!=='enabled'&&body?.sources?.[id]?.enabled===false)return need('Abilita '+bodyPart[id]+' in Mani e braccia.',{['bodyTracking.sources.'+id+'.enabled']:true});
  if(['fade','hold'].includes(field)&&body?.loss==='hold')return need('Per usare i tempi di attesa e dissolvenza, scegli «Attenua e torna alla scena di base».',{['bodyTracking.loss']:'fade'});
 }
 if(key.startsWith('audio.')){
  const [,index,property]=key.split('.'),mapping=s.audioReactive?.mappings?.[index];
  if(mapping&&property&&property!=='enabled'&&mapping.enabled===false)return need('Attiva il collegamento audio '+(Number(index)+1)+' per inviare il segnale a «'+name(mapping.target)+'».',{['audioReactive.mappings.'+index+'.enabled']:true});
 }
 if((key.startsWith('guide.')||key.startsWith('force.'))&&!key.endsWith('.enabled')&&selection.enabled===false){
  return need(key.startsWith('guide.')?'Attiva il percorso selezionato.':'Attiva il campo selezionato.');
 }
 if(Object.hasOwn(TONE_NEUTRAL,key)&&s.finishTone===false)return need('Attiva la correzione tonale per vedere la regolazione.',{finishTone:true});
 if(['filmPatternScale','filmPatternWarp','filmPatternDetail'].includes(key)&&!signal(s,'filmPattern'))return need('Aumenta Venature di interferenza per modellare il disegno della pellicola.',{filmPattern:.5});
 if(['filmPatternScale','filmPatternWarp','filmPatternDetail','filmDuo','filmChroma'].includes(key)&&['thinFilm','iridescence','pFilm'].every(k=>!signal(s,k)))return need('Aumenta la pellicola iridescente per colorare i riflessi.',{thinFilm:.6});
 const filter=filterKey(key);
 if(filter&&key!==filter.enabled){
  if(s.finishEnabled===false)return need('Accendi la catena dei filtri.',{finishEnabled:true});
  if(s.finishCompare)return need('Esci dal confronto Prima per vedere i filtri in anteprima.',{finishCompare:false});
  if(!s[filter.enabled])return need('Accendi «'+filter.name+'» nella catena dei filtri.',{[filter.enabled]:true});
  if(key!==filter.mix&&!signal(s,filter.mix))return need('Il mix di «'+filter.name+'» è a zero. Aumentalo per vedere il filtro.',{[filter.mix]:.65});
  if(filter.enabled==='finishGlyph'){
   // Only the ASCII shader samples the font atlas. Dots use the vector
   // length, which is invariant under rotation. Embroidery does rotate.
   const style=Math.round(s.finishGlyphStyle||0);
   if(style&&['finishGlyphRandom','finishGlyphFontRandom','finishGlyphSoftness','finishGlyphFont','finishGlyphSet'].includes(key)){
    return need('Scegli lo stile ASCII per usare i caratteri e i font.',{finishGlyphStyle:0});
   }
   if(style===2&&key==='finishGlyphRotation')return need('I punti sono circolari. Scegli ASCII o Ricamo per vedere la rotazione.',{finishGlyphStyle:0});
   if((key==='finishGlyphSoftness'||key==='finishGlyphRandom')&&new Set(glyphCharacters(s)).size<2){
    return need('Scegli almeno due caratteri diversi per variare i segni.',{finishGlyphSet:0});
   }
   if(key==='finishGlyphRadius'&&!signal(s,'finishGlyphGlow'))return need('Aumenta Intensità bagliore per regolare il raggio.',{finishGlyphGlow:.35});
  }
  if(filter.enabled==='finishWarp'){
   const procedural=['finishWarpScale','finishWarpSeed','finishWarpMotion','finishWarpCycles'].includes(key);
   if(procedural&&s.finishWarpImage>=1&&!s.motions?.finishWarpImage?.enabled){
    return need('Al 100% la distorsione segue solo i colori della scena. Riduci la loro influenza per usare il campo generato.',{finishWarpImage:.4});
   }
   if(procedural&&!signal(s,'finishWarpAmount'))return need('Aumenta Ampiezza deformazione per spostare i pixel.',{finishWarpAmount:38});
   if(procedural&&!signal(s,'finishWarpGainX')&&!signal(s,'finishWarpGainY'))return need('Attiva lo spostamento su almeno un asse.',{finishWarpGainX:1});
   if(key==='finishWarpCycles'&&!signal(s,'finishWarpMotion'))return need('Aumenta Movimento del campo e avvia la riproduzione.',{finishWarpMotion:.3});
   if(key==='finishWarpDecay'&&s.finishWarpLayers<2&&!s.motions?.finishWarpLayers?.enabled)return need('Usa almeno due passaggi per variare la persistenza.',{finishWarpLayers:2});
  }
  if(key==='finishGlitchWidth'&&Number.isFinite(s.finishGlitchShape)&&s.finishGlitchShape!==1)return need('Scegli Blocchi per regolare anche la larghezza delle zone.',{finishGlitchShape:1});
  if(['finishGlitchAttack','finishGlitchRelease','finishGlitchSoftness'].includes(key)&&s.finishGlitchAnimate===false)return need('Attiva l’animazione del glitch. Premi Riproduci per vedere gli impulsi.',{finishGlitchAnimate:true});
  if(['finishGlyphRhythm','finishGlyphCycles'].includes(key)&&!signal(s,'finishGlyphVariation'))return need('Aumenta «'+name('finishGlyphVariation')+'» e premi Riproduci.',{finishGlyphVariation:.5});
 }
 if(/^pTrail[A-Z]/.test(key)){
  const missing=[['pTrailCount',320],['pTrailLength',.12],['pTrailOpacity',.65]].filter(([k])=>k!==key&&!signal(s,k));
  if(missing.length)return need('Per vedere le scie, aumenta '+missing.map(([k])=>name(k)).join(' e ')+'.',Object.fromEntries(missing));
 }
 return null;
}

export function controlContext(s,key,selection={}){
 if(/^lights\.\d+\./.test(key)){
  const [,id,group]=key.split('.');
  return group==='orbit'||group==='pulse'?'Premi Riproduci per vedere la luce '+id+' lungo il loop.':'La regolazione riguarda la luce '+id+'.';
 }
 if(key.startsWith('motions.'))return 'Premi Riproduci o sposta la testina per valutare la traccia «'+name(key.split('.')[1])+'».';
 if(key.startsWith('body.'))return 'In Mani e braccia, usa Prova i gesti oppure Avvia webcam. Muovi la mano o il braccio per vedere la risposta.';
 if(key.startsWith('audio.')){
  const [,index,property]=key.split('.'),map=s.audioReactive?.mappings?.[index];
  return map&&property?'Il collegamento '+(Number(index)+1)+' pilota «'+name(map.target)+'». Provalo con un segnale audio.':'Usa un segnale audio o il ritmo del progetto per osservare la risposta dei collegamenti.';
 }
 if(selection.id!=null&&(key.startsWith('guide.')||key.startsWith('force.')))return (key.startsWith('guide.')?'Percorso ':'Campo ')+selection.id+' selezionato nell’anteprima.';
 const filter=filterKey(key);
 if(filter)return 'Si applica al fotogramma nella posizione di «'+filter.name+'» nella catena.';
 if(key==='cellPearl')return 'Puoi applicare la madreperla alla forma che hai già. La crescita delle cellule è indipendente.';
 if(key==='sceneGrains')return 'Trascina verso destra per rivelare i granelli, verso sinistra per ricomporre la superficie.';
 if(key==='focusBlur'&&s.focusBlur===0)return 'A zero la profondità di campo è disattivata.';
 if(key==='rotateY'&&s.baseForm===0)return 'Una sfera uniforme può sembrare immobile mentre ruota. Un dettaglio sulla superficie rende visibile il giro.';
 return '';
}
