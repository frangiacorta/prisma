import {META} from './model.js?v=da6261ca9925';
import {routeTarget} from './parameter-routing.js?v=da6261ca9925';
import {pathValue,pathMeta} from './path-meta.js?v=da6261ca9925';
import {parameterRow,escapeMarkup as esc} from './parameter-fields.js?v=da6261ca9925';
import {lightLabel} from './studio-model.js?v=da6261ca9925';

// Lists are paths into the creation. Context never owns a copy of a value.
export function selectionGroups(s,id,light){
 const groups=[],seen=new Set();
 const group=(name,paths)=>{
  const keys=paths.split(/\s+/).filter(k=>{
   if(!k||seen.has(k)||!(META[k]||k.startsWith('lights.'))||!(k==='sceneGrains'||Number.isFinite(pathValue(s,k))))return false;
   seen.add(k);return true;
  });
  if(keys.length)groups.push({name,keys});
 };
 const surface=()=>group('Materia','roughness metal transparency translucency scattering cellPearl thinFilm iridescence lightBounce');
 const fine=()=>group('Peluria','fiberPile fiberLength fiberGrowth pFiberSheen pFiberSpread');
 const weave=()=>group('Rami','structWeaveBranching structWeaveReach structWeaveSpread structWeaveArch structWeaveTipBend structWeaveRootBend structWeaveGrowth structWeaveFlex');
 switch(id){
  case 1:
   if(s.cellMorph)group('Cellule','cellMorph cellCore cellSize cellSpread cellJoin cellStretch cellExposure cellSpines');
   if(s.loopAmount)group('Anello','loopRadius loopTube loopFlat loopTwist loopWave loopPhase');
   if(s.petalAmount)group('Petali','petalAmount petalOpen petalLength petalWidth petalCurl petalInflate petalSharp');
   if(s.structRadial||s.structFan)group('Lamelle','structRadial structFan structPetalWidth structFold structCurl structScallop structSpiral');
   if(s.fractalAmount)group('Frattale','fractalAmount fractalPower fractalLevels fractalFold fractalDetail');
   group('Profilo','volume stretchX stretchY stretchZ deform twist waves hole');
   surface();group('Strati','sceneGrains filLength structWeaveCradle pVolumeContinuity');break;
  case 2:
   group('Granelli','pSize pCount pSizeVar pOpacity pSoftness pGrainSpacing pGroupSpacing sceneGrains');
   group('Colore','pColorScatter pLighting pDepthFade pLumaVar pFilm lightBounce');
   if(s.pLinks)group('Legami','pLinks pLinkReach pLinkWidth pLinkNeighbors pLinkCurve pLinkTurns');
   if(s.grainSource==='cloud')group('Moto','pTravel pVortex pWander pBreath pJitter pDirection');
   else group('Dispersione','grainDispersal pSizeSpread pSizeBias');break;
  case 3:
   group('Profilo','filLength filWidth filTaper filCount filVariation filScatter filBaseWidth filBaseHeight');
   group('Piega','filBend filComb filWrap filCurl filFrizz filClump filSpread');
   group('Colore','filTintAmount filColorScatter filRootShade filOpacity');surface();
   group('Moto','filWind filPhase filPulse filPulseCycles');break;
  case 4:
   group('Rami','botBranchGrowth botBranching botBranchLength botBranchWidth botBranchBend botBranchDirection botSpread botBranchVariation');
   group('Steli','botGrowth botStemLength botStemWidth botStemDirection botStemAzimuth botStemVariation');
   surface();break;
  case 5:
   group('Corolla','botFlowerSize botBloom botFlowerDepth botFlowerBend botFlowerDirection botFlowerVariation botFlowerGrowth');
   group('Petali','botPetalCount botPetalWidth botPetalTip botPetalSizeVariation botPetalFoldVariation');
   group('Colore','botPetalTintAmount botPetalColorVariation botPetalOpacity');surface();break;
  case 6:
   group('Foglie','botLeafSize botLeafWidth botLeafBend botLeafDirection botLeafAzimuth botLeafVariation botLeaves botLeafGrowth');surface();break;
  case 7:
   if(s.pLiving||s.pSkin) {
    group('Pelle','pSkin pSkinScale pSkinThickness pSkinFollow pSkinOpening pSkinOffset');
    group('Pieghe','pFoldDepth pFoldCount pInflate pContract pPores pPoreCount');
   }else{
    group('Trama','structWeaveMembrane structWeaveTension structWeaveFinesse structWeaveCup structWeaveCupSize structWeaveCupLight');weave();
   }
   surface();break;
  case 8:
   group('Noduli','structWeaveNodes structWeaveCupSize structWeaveCupLight structWeaveCup structWeaveRelease structWeaveFinesse');
   fine();weave();surface();break;
  case 9:
   if(s.pLiving){
    group('Fili','pThreadWidth pThreadOpacity pStrands pWeft pBundleSpread pFray');
    group('Moto','pBend pElastic pLife pPulse pBundleDelay');
   }else{
    group('Fibre','structThreadWidth structWeaveFinesse structWeaveVariation structWeaveTension structWeaveAlignment structWeaveMembrane');
    weave();
   }
   fine();surface();break;
  case 10:
   group('Densità','pVolumeContinuity pVolumeDensity pVolumeSmoke pVolumeTurbulence pVolumeScale pVolumeGrain pVolumePorosity');
   group('Luce','pVolumeShadow pVolumeBounce lightBounce pVolumeDolly exposure');
   group('Struttura','pVolumeSkin pVolumeLattice pVolumeDroplets pVolumePitch pVolumeCohesion pVolumePleat pVolumeRoll');break;
  case 11:
   group('Pieghe','pVeilMorph pVeilSpread pVeilSpacing pVeilTwist pVeilRipple pVeilCrease pVeilFolds pVeilAsymmetry');
   group('Aspetto','pVeilOpacity pVeilEdge pVeilFeather pVeilCoreDark pVeilLayerColor transparency roughness metal lightBounce');
   group('Moto','pVeilBreath pVeilFlow pVeilDelay pVeilCycles pVeilRhythm');break;
  case 12:
   group('Scie','pTrailLength pTrailWidth pTrailCount pTrailOpacity pTrailFade pTrailTaper pTrailScatter');
   group('Percorso','pTrailStraighten pTrailPersistence pTrailFork pTrailForkSpread pTrailPulse pTrailPulseWidth');break;
  case 13:{
   const l=s.lights.find(q=>q.id===light);
   if(!l)break;
   const paths=keys=>keys.split(' ').map(k=>'lights.'+light+'.'+k).join(' ');
   group('Emissione',paths('power size softness range'+(l.type==='bar'?' length roll':l.type==='spot'?' cone':'')));
   group('Posizione',paths('x y z'));break;
  }
 }
 if(id===11||id===12||id===2||id>=4&&id<=9)group('Filamenti','filLength filWidth filCount filCurl filBend filCore filOpacity filWind');
 if(id===11||id>=3&&id<=9)group('Granelli','sceneGrains pCount pSize pSizeVar pSizeSpread pColorScatter pLumaVar');
 if(id===11||id>=4&&id<=6)group('Volume','pVolumeContinuity pVolumeDensity pVolumeTurbulence pVolumeSmoke pVolumeShadow pVolumeBounce');
 if(id>0&&id<10)group('Sezioni','hole holeX holeY cut cutX cutY structSlices structLayers');
 return groups;
}
const names=['','Superficie','Granelli','Filamenti','Rami','Fiori','Foglie','Membrana','Noduli','Fibre','Volume','Veli','Scie'];
export function selectionMarkup(s,selection,{slider,colorField}){
 const {id,light,hits}=selection;
 const groups=selectionGroups(s,id,light);
 if(!groups.length)return '';
 let current=groups.find(g=>g.name===selection.group)||groups[0];
 selection.group=current.name;
 const lamp=s.lights?.find(l=>l.id===light);
 const name=id===13?lightLabel(lamp,s.lights.indexOf(lamp)):names[id];
 const choice=hits.length>1?'<select aria-label="Elemento in profondità" data-selection-depth>'+hits.map(h=>'<option value="'+h.id+'" '+(h.id===id?'selected':'')+'>'+names[h.id]+'</option>').join('')+'</select>':'<strong>'+esc(name)+'</strong>';
 const tabs=groups.map(g=>'<button type="button" data-selection-group="'+g.name+'" aria-pressed="'+(current===g)+'">'+g.name+'</button>').join('');
 const rows=current.keys.map(k=>{
  if(!k.includes('.'))return slider(k);
  return parameterRow({key:k,meta:pathMeta(k,s),value:pathValue(s,k),id:'pick-'+k.replaceAll('.','-'),rangeAttr:'data-path="'+k+'"',numberAttr:'data-number-path="'+k+'"'});
 }).join('');
 const shade=id===5&&current.name==='Colore'?colorField('botPetalTintColor','Tinta dei petali'):
  id===3&&current.name==='Colore'&&s.filTintColor?colorField('filTintColor','Tinta dei fili'):
  id===13&&current.name==='Emissione'?'<label class="color-field">Colore<input type="color" data-path-color="lights.'+light+'.color" value="'+esc(lamp.color)+'"></label>':'';
 const paths=new Set(current.keys);
 const related=(s.parameterRoutes||[]).filter(l=>paths.has(l.source)||paths.has(l.target));
 const title=k=>esc(routeTarget(k)?.name||k);
 const wires=related.map(l=>'<button data-selection-route="'+s.parameterRoutes.indexOf(l)+'" class="selection-wire">'+title(l.source)+' → '+title(l.target)+(l.enabled===false?' · spento':'')+'</button>').join('');
 const motions=id===13?['orbit','pulse'].map((k,i)=>'<button class="animation-link" data-animate-path="lights.'+light+'.'+k+'">'+(i?'Pulsazione':'Orbita')+'</button>').join(''):'';
 return '<article class="scene-selection" data-picked="'+id+'"><header><div>'+choice+(id===13?'':'<small>Gruppo intero</small>')+
  '<button class="selection-back" data-selection-close title="Torna alla scheda (Esc)">Torna alla scheda</button></div>'+
  '<nav aria-label="Proprietà della selezione">'+tabs+'</nav></header>'+
  '<section>'+shade+rows+motions+'</section>'+wires+
  '<footer>'+(id!==13?'<button data-selection-local>Modifica zona</button>':'')+
  '<button data-selection-links>Collegamenti'+(related.length?' · '+related.length:'')+'</button>'+
  '<button data-selection-palette>Palette scena</button></footer></article>';
}
