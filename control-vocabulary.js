import {BOTANICAL_GROWTH_KEYS} from './botanical-model.js?v=ceb9788a771e';

// Public wording and search aliases share one source. State/preset keys stay stable.
export const FIBER_TARGETS={all:'Tutta la superficie',nodes:'Solo noduli'};
export const BOTANICAL_SEARCH_ALIASES={
 botGrowth:['sviluppo dei germogli','crescita della pianta','germinazione','fusto'],
 botBranchGrowth:['sviluppo dei rami','allungamento dei rami','crescita dei rametti'],
 botLeafGrowth:['sviluppo delle foglie','crescita del fogliame'],
 botFlowerGrowth:['sviluppo dei fiori','apertura delle corolle','crescita dei boccioli'],
 botShoots:['getti','steli principali'],
 botAttach:['ancoraggio','radici'],
 botStemLength:['altezza dello stelo','lunghezza del fusto'],
 botStemWidth:['diametro del fusto','spessore del germoglio'],
 botBranching:['ramificazione','numero di rami'],
 botBranchDepth:['rami secondari','ramificare','biforcazioni','nuovi rametti'],
 botBranchLength:['rami corti','rami lunghi'],
 botBranchWidth:['diametro dei rami','rami sottili','rami grossi'],
 botLeaves:['densità del fogliame','numero di foglie'],
 botBloom:['densità dei fiori','numero di fiori','quantità delle corolle'],
 botLeafSize:['lunghezza delle foglie','grandezza delle foglie'],
 botFlowerDepth:['altezza della corolla','spessore del fiore'],
 botPetalCount:['forma dei fiori','numero dei petali','petali della corolla'],
 botPetalWidth:['forma dei fiori','petali larghi','petali stretti'],
 botPetalTip:['forma dei fiori','petali tondi','petali appuntiti'],
 botPetalSizeVariation:['petali irregolari','dimensioni casuali dei petali'],
 botPetalFoldVariation:['pieghe irregolari','petali asimmetrici'],
 botPetalColorVariation:['sfumature diverse tra i petali'],
 botPetalTintColor:['cambiare il colore dei fiori','pigmento dei petali'],
 botPetalTintAmount:['intensità del colore dei fiori'],
 botPetalOpacity:['trasparenza dei petali','fiori trasparenti'],
 ...Object.fromEntries(['Stem','Branch','Leaf','Flower'].flatMap((organ,i)=>{
  const name=['stelo','rami','foglie','fiori'][i],key='bot'+organ;
  return [[key+'Direction',['direzione '+name,name+' verso il basso',name+' verso l’alto']],
   [key+'Azimuth',['rotazione '+name,'orientamento orizzontale '+name]],
   [key+'Variation',['casualità '+name,'variazione casuale '+name]]];
 }))
};
export const FORM_SEARCH_ALIASES={
 roundness:['sfera cubo morbido','squadratura della chioma'],
 edge:['sfuma il bordo','sfumare i contorni','bordo sfumato'],
 waveScale:['frequenza delle onde','dimensione delle onde'],
 holeShape:['profilo del foro','forma del buco'],
 rimRound:['bordi smussati','raccordo del ritaglio','raccordo del foro'],
 loopTube:['diametro del tubo','larghezza dell’anello'],
 loopTurns:['giri del nodo','numero di avvolgimenti'],
 structSliceWidth:['spessore delle lamelle','larghezza delle sezioni'],
 structLayerWidth:['spessore dei gusci concentrici'],
 structWeaveSlope:['inclinazione della ragnatela','elevazione dei ponti'],
 structWeaveFinesse:['quantità di microfibre','densità della ragnatela'],
 structPetalWidth:['larghezza delle lamine','larghezza dei settori radiali'],
 fractalFold:['apertura dei tunnel','ripiegamento del frattale'],
 cellExposure:['sporgenza delle bolle','rilievo delle cellule'],
 petalCoverage:['distribuzione delle radici','copertura sferica'],
 filBaseWidth:['larghezza alla radice','base svasata'],
 filLength:['capelli','peli','lunghezza dei capelli'],
 filWidth:['capelli','spessore dei capelli'],
 filTaper:['punta dei capelli','peli affusolati'],
 filVariation:['capelli irregolari','lunghezze diverse dei peli'],
 filCurl:['capelli ricci','ampiezza dei ricci'],
 filCurlTurns:['capelli ricci','numero di ricci','passo del riccio','capelli mossi'],
 filFrizz:['capelli crespi','peli irregolari'],
 filTintColor:['colore dei capelli','tinta dei peli'],
 filTintAmount:['intensità del colore dei capelli'],
 filOpacity:['trasparenza dei capelli','peli trasparenti'],
 pOrganic:['irregolarità della nuvola','rumore della nuvola'],
 pWarp:['distorsione del rumore della nuvola','deformazione del campo di rumore']
};
// A shortcut and a library card can run the same command under different captions.
const recipeAttributes=['data-sculpt','data-material','data-legacy-material','data-film-look','data-film-light','data-texture-style','data-motion-preset','data-mood','data-light-source','data-backdrop','data-audio-preset','data-growth-study','data-particle-material','data-particle-film','data-fiber-style','data-link-style','data-living-style','data-veil-look'];
export function recipeKey(element){
 if(element.tagName!=='BUTTON')return '';
 for(const attr of recipeAttributes)if(element.hasAttribute(attr))return attr+'='+element.getAttribute(attr);
 return '';
}
export const CONTROL_NAMES={
 waveScale:'Frequenza delle onde sulla forma',finishScanFrequency:'Frequenza delle linee ondulate',
 structDelay:'Ritardo tra zone della struttura',finishGlitchScatter:'Sfasamento delle bande glitch',
 pVeilFeather:'Sfumatura del bordo dei veli',finishFeather:'Sfumatura della maschera',
 loopWave:'Variazione dello spessore del tubo',pFilmVariation:'Variazione dello spessore del film',
 petalWidth:'Larghezza delle appendici',
 sceneGrains:'Quota di granelli',finishPrintLife:'Dimezzamento della luce',dynFrequency:'Frequenza delle raffiche',edge:'Sfumatura del contorno',pRadius:'Distanza dei poli dal centro',
 pTrailSoftness:'Sfumatura delle scie',pTrailWidth:'Larghezza delle scie',pLinkWidth:'Spessore dei collegamenti',
 filWidth:'Diametro alla radice',pSize:'Diametro dei granelli',pCount:'Numero di granelli',
 botBloom:'Densità dei fiori',lobeAmount:'Rilievo dei lobi',botGrowth:'Crescita dello stelo',
 botLeafGrowth:'Sviluppo delle foglie',botFlowerGrowth:'Sviluppo dei fiori',botBranchGrowth:'Sviluppo dei rami',
 pOrbitOval:'Orbita ellittica',pWarpCycles:'Cicli di distorsione',pWarpScale:'Scala delle pieghe orbitali',
 bioAngle:'Angolo tra ramo e tronco',textureFolds:'Rilievo delle pieghe',textureWrinkles:'Rilievo delle grinze',
 finishGlyphVariation:'Variazione dei caratteri',
 botPetalTintColor:'Tinta dei petali',filTintColor:'Tinta dei filamenti',
 stemRadius:'Spessore comune di steli e rami',stemBend:'Curvatura degli steli',structWeaveReach:'Scala della pianta e degli steli del reticolo',filWind:'Oscillazione al vento',
 fiberTarget:'Peluria · applica a',veilAmount:'Trasformazione in veli',
 structWeaveCradle:'Ragnatela',structWeaveNodes:'Noduli',structWeaveMembrane:'Membrana',structWeaveCupSize:'Diametro dei noduli e delle coppe',
 structWeaveCupLight:'Luce interna di noduli e coppe',pSelfShadow:'Ombre di contatto',
 grainDispersal:'Ampiezza del movimento',
 hollow:'Svuotamento degli elementi',wallThickness:'Spessore della parete',scattering:'Diffusione interna',translucency:'Luce in controluce',thinFilm:'Intensità della pellicola',coat:'Vernice trasparente',coatRoughness:'Rugosità della vernice',
 pSizeVar:'Variazione del diametro',filVariation:'Variazione della lunghezza',botStemVariation:'Variazione degli steli',botBranchVariation:'Variazione dei rami',botFlowerVariation:'Variazione dei fiori',botLeafVariation:'Variazione delle foglie',cellSizeVariation:'Variazione delle dimensioni',cellSpineVariation:'Variazione delle spine',
 volume:'Profondità della forma',stretchZ:'Scala sull’asse Z',deform:'Irregolarità',scale:'Scala della scena',positionX:'Posizione orizzontale',positionY:'Posizione verticale',
 structShell:'Svuotamento',structThickness:'Spessore del guscio',structWeave:'Intreccio della trama',petalWeave:'Intreccio delle appendici',filLength:'Lunghezza dei filamenti',petalLength:'Lunghezza delle appendici',
 pFilm:'Intensità della pellicola',pTrailLength:'Lunghezza della scia',pBundles:'Fasci di fibre',pBranches:'Rami esterni',filmThickness:'Colore dell’iridescenza',pCellDensity:'Suddivisione delle cellule',
 subsurface:'Luce sotto la superficie',sssRadius:'Profondità della diffusione',textureDepth:'Intensità del rilievo',growthFeed:'Alimentazione',growthKill:'Rimozione',growthAge:'Iterazioni di crescita',fractalLevels:'Iterazioni del frattale',
 waves:'Onde della forma',textureRipples:'Increspature di superficie',cellSpineTaper:'Affusolamento delle spine',refraction:'Indice di rifrazione',finishGlassAmount:'Spostamento ottico · px',finishGlassRipple:'Ondulazione del vetro',finishScanWave:'Ondulazione delle linee',
 dynFloorY:'Altezza del piano di collisione',dynMargin:'Margine di collisione',finishGlitchSizeRandom:'Variabilità dei blocchi',
 finishScanMix:'Mix delle linee',finishWarpMix:'Mix della distorsione',finishGlassMix:'Mix del vetro',finishGlyphMix:'Mix dei caratteri',finishEdgeMix:'Mix dei contorni',finishGlitchMix:'Mix del glitch',finishMosaicMix:'Mix del mosaico',finishRgbMix:'Mix della separazione RGB',
 finishWarpSeed:'Variante della distorsione',finishGlyphSeed:'Variante dei caratteri',finishGlitchSeed:'Variante del glitch',textureSeed:'Variante della texture',growthSeed:'Variante della crescita',pMotionSeed:'Variante del movimento'
};
export const SECTION_NAMES={'Ombra e caustica':'Ombre e caustiche','Materia':'Superficie','Materia e riflessi':'Superficie','Pellicola':'Iridescenza','Interferenza di pellicola':'Iridescenza','Bump procedurale':'Rilievo di superficie','Ritmo':'Andamento','Composizione':'Inquadratura','Distorsione ricorsiva 2D':'Distorsione ricorsiva','Rifrazione 2D':'Vetro ottico','ASCII e segni':'Segni e caratteri','Separazione RGB':'Separazione dei colori','Campi sferici 3d':'Campi sferici 3D','Struttura':'Costruzione','Petali e radici':'Appendici: petali e radici','Trasparenza e diffusione':'Trasparenza e luce interna','Proprietà':'Composizione della struttura','Reazione-diffusione':'Motivi organici'};
export const FILTER_NAMES={scan:'Linee modulate',warp:'Distorsione ricorsiva',glass:'Vetro ottico',glyph:'Segni e caratteri',rgb:'Separazione dei colori',edge:'Contorni',mosaic:'Mosaico',glitch:'Glitch'};
// The first controls in each section remain available immediately. Group only
// the secondary adjustments that belong together, using the original rows.
export const PARAMETER_FAMILIES=[
 ['Curvatura e strozzatura','bendX bendY pinch'],
 ['Pieghe e bordi','structFold structFoldCount structRuffle'],
 ['Lobi e ondulazione','shellLobe shellRatio shellWave'],
 ['Bordo e raggi','shellCurl shellRays shellPleat shellRibbon shellSweep'],
 ['Trama e direzione','pTrailCoherence pTrailStraighten'],
 ['Profilo e distribuzione','filTaper filVariation filScatter filRibbon filCore'],
 ['Forma dei ponti','structWeaveSlope structWeaveArch structWeavePitch structWeaveRelease'],
 ['Flessione degli steli','structWeaveSpread structWeaveRootBend structWeaveTipBend'],
 ['Rami posteriori','structWeaveRearX structWeaveRearY'],
 ['Forma delle coppe','structWeaveCup structWeaveFlare'],
 ['Lamelle','structSlices structSliceCount structSliceWidth'],
 ['Gusci concentrici','structLayers structLayerCount structLayerWidth'],
 ['Nodo e nastro','loopKnot loopTurns loopFlat loopTwist loopWave'],
 ['Polarizzazione e trazione','cellMagnet cellPull cellLean'],
 ['Profilo delle spine','cellSpineTaper cellSpineVariation cellSpineBend'],
 ['Pianta e reticolo','structWeaveReach stemRadius stemBend'],
 ['Orientamento dei rami','botBranchDirection botBranchAzimuth botBranchVariation botBranchBend'],
 ['Orientamento delle foglie','botLeafDirection botLeafAzimuth botLeafVariation botLeafBend'],
 ['Orientamento dei fiori','botFlowerDirection botFlowerAzimuth botFlowerVariation botFlowerBend'],
 ['Colonie, onde e sciami','bioLenia bioWater bioSwarm'],
 ['Evoluzione e flessione','bioFlow bioFlex bioRepel'],
 ['Rifrazione e tinta','refraction thickness dispersion absorption tintStrength'],
 ['Diffusione interna','translucency scattering scatterDirection subsurface sssRadius'],
 ['Struttura del volume','pVolumeSkin pVolumeLattice pVolumeDroplets pVolumePitch pVolumeCohesion'],
 ['Volute e filamenti','pVolumePorosity pVolumeScale pVolumeTurbulence pVolumeFilaments'],
 ['Pieghe e grana','pVolumePleat pVolumeRoll pVolumeGrain'],
 ['Moto del fumo','pVolumeSmoke pVolumeViscosity'],
 ['Disegno delle venature','filmPattern filmPatternScale filmPatternWarp filmPatternDetail'],
 ['Colore del riflesso','filmChroma filmDuo iridShift'],
 ['Spessore della pellicola','pFilmVariation pFilmScale'],
 ['Grinze, pieghe e usura','textureWrinkles textureFolds textureRipples textureWear surfaceTexture'],
 ['Distribuzione della texture','texturePatch textureAngle textureSeed'],
 ['Aspetto delle zone','growthColor growthContrast growthCoverage growthRoughness growthWarp'],
 ['Forma delle fasce','colorWaveHeight colorWaveRadius colorWaveSwirl colorWaveWarp'],
 ['Rotazione','rotateX rotateY rotateZ'],
 ['Proporzioni','stretchX stretchY stretchZ'],
 ['Variabilità delle bande','finishGlitchSizeRandom finishGlitchDirectionRandom finishGlitchSeed'],
 ['Ritmo e rinnovo','finishGlitchRhythm finishGlitchScatter finishGlitchRenew'],
 ['Aspetto delle scanalature','finishGlassRipple finishGlassBlur finishGlassDispersion finishGlassShine'],
 ['Arricciamento e onde','pTentacleCurl pTentacleWave pTentacleCycles'],
 ['Vento e raffiche','dynWindAngle dynGust dynFrequency dynTurbulence']
].map(([title,keys])=>({title,keys:keys.split(' ')}));

// Similar effects can have different targets, units and animation tracks.
// The pinned help opens the corresponding original control on its own tab.
export const RELATED_PARAMETERS=[
 ['Profondità e dimensioni','shape.volume background.stretchZ background.scale background.pVolumeDolly'],
 ['Cavità e spessore','shape.structShell material.hollow material.fullness'],
 ['Parete e luce','shape.structThickness material.wallThickness material.thickness'],
 ['Diametro dei granelli','shape.pSize shape.pSizeRatio shape.pNodeRatio shape.fieldGrainSize'],
 ['Fili e reticolo','shape.pLinkWidth shape.structThreadWidth shape.filWidth shape.pTrailWidth'],
 ['Densità delle fibre','shape.filCount material.fiberPile shape.structWeaveFinesse'],
 ['Lunghezza delle fibre','shape.filLength shape.fieldFiberLength material.fiberLength'],
 ['Aspetto dei filamenti','shape.filTaper color.filOpacity color.filTintAmount'],
 ['Crescita e ancoraggio','shape.bioTransfer shape.bioAttach shape.structWeaveCradle shape.botBranchGrowth'],
 ['Spessore della pianta','shape.stemRadius shape.botStemWidth shape.botBranchWidth'],
 ['Dimensioni della pianta','shape.structWeaveReach shape.botStemLength shape.botBranchLength'],
 ['Petali e appendici','shape.petalWidth shape.botPetalWidth shape.structPetalWidth'],
 ['Celle della forma e del fumo','shape.cellSize shape.pCellSize material.pVolumePitch'],
 ['Fumo e densità','material.pVolumeDensity shape.fieldDensity shape.bioSmoke'],
 ['Moto e correnti','material.pVolumeSmoke motion.pOrganic motion.flowWarpAmount'],
 ['Forze e movimento','motion.dynFields fields.pField motion.pOrbitDrift'],
 ['Rilievi e pieghe','shape.structFold material.textureFolds material.pVolumePleat'],
 ['Onde e increspature','shape.waves material.textureRipples color.colorWaveAmount photo.finishScanWave'],
 ['Bordi e sfumature','shape.edge material.pVeilFeather shape.pTrailSoftness photo.finishFeather'],
 ['Ombre e contatto','light.pSelfShadow background.pShadow background.groundShadow'],
 ['Vetro e rifrazione','material.refraction material.transparency photo.finishGlassAmount'],
 ['Riflessi cangianti','material.iridescence material.thinFilm material.cellPearl'],
 ['Luce e luminosità','material.emission background.exposure background.brightness color.glow'],
 ['Veli e opacità','shape.veilAmount material.pVeilOpacity color.pVeilLayerColor'],
 ['Torsioni della forma','shape.twist shape.fieldTwist shape.pVeilTwist'],
 ['Vento e flessione','motion.filWind motion.dynWind shape.filBend'],
 ['Ritmo del movimento','motion.speed motion.pCycles motion.pRhythm']
].map(([title,items])=>({title,items:items.split(' ').map(item=>{
 const [tab,key]=item.split('.');return {tab,key};
})}));

// Keep original identifiers and local labels for saved projects and search.
const familyOrder=[
 ['sceneGrains','volume','deform','edge'],
 ['hole','holeShape','holeAspect','holeX','holeY'],['cut','cutAspect','cutX','cutY'],
 ['pCount','pSize','pSizeVar','pSizeSpread','pSizeBias','pOpacity','pSoftness'],
 ['textureDepth','textureScale','textureAngle','textureWrinkles','textureFolds','textureRipples','textureWear'],
 ['focusBlur','focusDepth','focusTilt'],['finishGlitchAmount','finishGlitchCoverage','finishGlitchBand','finishGlitchWidth'],
 ['botPetalCount','botPetalTip','botPetalSizeVariation','botPetalFoldVariation','botPetalOpacity'],
 ['pOrbitOval','pOrbitTilt','pOrbitPrecession','pOrbitSpread','pOrbitDrift'],
 ['pLinks','pLinkNodes','pLinkNeighbors','pLinkMinReach','pLinkReach','pLinkWidth','pLinkCurve','pLinkTurns'],
 ['pTrailCount','pTrailLength','pTrailWidth','pTrailTaper','pTrailScatter','pTrailOpacity'],
 ['filCount','filLength','filWidth','filTaper','filVariation','filScatter','filBend'],
 ['botShoots','botStemLength','botStemWidth','botStemVariation','botStemDirection','botStemAzimuth'],
 ['botBranching','botBranchDepth','botBranchLength','botBranchWidth','botBranchVariation','botBranchBend'],
 ['botLeaves','botLeafSize','botLeafWidth','botLeafVariation','botLeafBend'],
 ['botBloom','botFlowerSize','botFlowerDepth','botFlowerVariation','botFlowerBend'],
 ['cellCount','cellSize','cellSizeVariation','cellSpread','cellExposure','cellStretch','cellJoin'],
 ['cellSpineCount','cellSpineLength','cellSpineWidth','cellSpineTaper','cellSpineVariation','cellSpineBend'],
 ['petalCount','petalLength','petalWidth','petalRandom','petalOpen','petalCurl'],
 ['pTentacleCount','pTentacleLength','pTentacleTaper','pTentacleCurl','pTentacleWave','pTentacleCycles']
];
function orderFamilies(root){
 const rows=new Map([...root.querySelectorAll('.param [data-param]')].map(e=>[e.dataset.param,e.closest('.param')]));
 for(const keys of familyOrder){
  const groups=new Map();
  for(const key of keys){
   const row=rows.get(key);if(!row)continue;
   if(!groups.has(row.parentNode))groups.set(row.parentNode,[]);
   groups.get(row.parentNode).push(row);
  }
  for(const [parent,ordered] of groups){
   if(ordered.length<2)continue;
   const places=[...parent.children].filter(row=>ordered.includes(row)).map(row=>{
    const slot=document.createComment('');row.replaceWith(slot);return slot;
   });
   places.forEach((slot,i)=>slot.replaceWith(ordered[i]));
  }
 }
}
export function nameControls(root){
 orderFamilies(root);
 for(const el of root.querySelectorAll('[data-param]')){const name=CONTROL_NAMES[el.dataset.param];if(!name)continue;const row=el.closest('.param'),label=row?.querySelector('label');if(label){el.dataset.searchAliases=[el.dataset.searchAliases,label.textContent,({volume:'Profondità della forma',deform:'Irregolarità della forma',scale:'Dimensione della figura'})[el.dataset.param]].filter(Boolean).join(' ');label.textContent=name;row.querySelector('.number')?.setAttribute('aria-label',name+': valore');}}
 for(const el of root.querySelectorAll('[data-path$=".softness"]')){const label=el.closest('.param')?.querySelector('label');if(label)label.textContent='Morbidezza della luce';}
 for(const el of root.querySelectorAll('summary,h2')){const name=SECTION_NAMES[el.textContent.trim()];if(name){el.dataset.searchAliases=el.textContent;el.textContent=name;}}
 for(const [key,name] of Object.entries(FILTER_NAMES)){
  const stem='finish'+key[0].toUpperCase()+key.slice(1),check=root.querySelector(`[data-check="${stem}"]`),label=check?.closest('label');
  if(label)for(const n of [...label.childNodes])if(n.nodeType===3)n.textContent=' Attiva '+name.toLowerCase();
  const reset=root.querySelector('#reset-'+key);if(reset)reset.textContent='Ripristina '+name.toLowerCase();
 }
}
// Explicit editorial selections. Arrays are deliberately curated, never positional.
const basicBotanical=[
 ...BOTANICAL_GROWTH_KEYS,'botStemLength','botStemWidth','botStemDirection','stemBend',
 'botBranching','botBranchDepth','botBranchLength','botBranchWidth','botBranchDirection',
 'botLeaves','botLeafSize','botLeafDirection','botBloom','botFlowerSize','botFlowerDirection',
 'botPetalCount','botPetalWidth','botPetalTip','botPetalSizeVariation','botPetalFoldVariation',
 'structWeaveReach','stemRadius'
];
export const ESSENTIALS={
 shape:{
  botanical:basicBotanical,
  veils:['veilAmount','pVeilStyle','pVeilLayers'],
  base:['volume','deform'],
  spatialField:['fieldX','fieldY','fieldZ','fieldRadius','fieldSoftness','fieldAngle','fieldTilt','fieldShift','fieldTwist','fieldGrainSize','fieldFiberLength','fieldDensity','fieldTint'],
  profile:['twist','hole','cut'],
  shell:['structShell','structThickness'],
  fibre:['structWeaveCradle','structWeaveNodes','structWeaveMembrane','structWeaveCupSize','structFibres','structWeft'],
  layers:['structRadial','structLayers'],
  folds:['structCurl','structFold'],
  appendices:['petalAmount','petalLength','petalOpen'],
  filaments:['filLength','filWidth','filTaper','filVariation','filCurl','filCurlTurns','filFrizz'],
  curves:['loopAmount','loopRadius'],
  fractals:['fractalAmount','fractalPower','fractalLevels','fractalFold','fractalDetail'],
  cells:['cellMorph','cellBubbles','cellSize','cellSpines','cellSpineLength'],
  core:['pCloudCore','pCloudHalo','pCloudRadius','pCellAmount','pCellDensity','pCellSize','pCellAspect','pCellRelief','pCellVariation','pOpening','pFill','pThickness','pOrganic'],
  grains:['pSizeRatio','pNodeRatio','pLargeCount','pSizeVar','pCount','pSize','pOpacity','pGrainSpacing','pGroupSpacing','pDistributionCells'],
  links:['pLinks','pLinkNodes','pLinkWidth','pLinkReach','pLinkNeighbors','pLinkMinReach','pLinkSurface','pLinkTurns'],
  trails:['pTrailLength','pTrailWidth','pTrailCount'],
  skin:['pSkin','pSkinScale','pSkinThickness','pSkinFollow','pFoldDepth','pPores']
 },
 material:{
  surface:['metal','roughness','gloss','fiberPile','fiberLength'],
  glass:['transparency','refraction'],
  film:['iridescence','filmThickness','pFilm'],
  relief:['textureDepth','textureScale'],
  growth:['growthAmount','growthScale'],
  emission:['emission'],
  nacre:['cellPearl','cellFilm','cellColorSpread'],
  trails:['pFiberSheen','pFiberSpread'],
  opacity:['transparency','refraction','emission']
 },
 color:{
  flowers:['botPetalTintAmount','botPetalOpacity','botPetalColorVariation'],
  filaments:['filTintAmount','filOpacity','filColorScatter'],
  core:['structCoreDark','structCoreRadius'],
  gradient:['gradientAngle','gradientScale'],
  layers:['colorLayers','colorLayerScale','colorLayerShift','colorLayerMix'],
  waves:['colorWaveAmount'],
  glow:['glow'],
  particles:['pColorScatter']
 },
 light:{
  environment:['environmentPower','lightWrap','lightBounce','pSelfShadow','structWeaveCupLight'],
  source:['power','size'],
  motion:['environmentCycles'],
  particles:['pLighting','pCellLight']
 },
 background:{
  frame:['scale','positionX','positionY','rotateY'],
  tone:['exposure','saturation','contrast'],
  shadow:['grounding','pShadow','pShadowHeight','pShadowSoftness','pSelfShadow','pVolumeShadow','pCaustic']
 },
 photo:{
  palette:['finishPaletteMap','finishPaletteScale','finishPaletteOffset','finishPaletteBlur'],
  feedback:['finishFeedbackMix','finishFeedbackMemory','finishFeedbackZoom','finishFeedbackAngle','finishFeedbackInk','finishFeedbackLumen','finishFeedbackThreshold','finishPrintLife','finishPrintOverlap','finishPrintSoftness','finishPrintNegative'],
  scan:['finishScanMix','finishScanSpacing','finishScanDepth','finishScanSmooth','finishScanWidth','finishScanCycles'],
  warp:['finishWarpMix'],
  glass:['finishGlassMix'],
  glyph:['finishGlyphMix','finishGlyphCell'],
  edge:['finishEdgeMix'],
  glitch:['finishGlitchMix','finishGlitchAmount','finishGlitchBand','finishGlitchWidth','finishGlitchAngle','finishGlitchDirectionRandom','finishGlitchCross','finishGlitchSizeRandom','finishGlitchCycles','finishGlitchFlashMs','finishGlitchDuty'],
  mosaic:['finishMosaicMix','finishCellX','finishCellY'],
  rgb:['finishRgbMix']
 },
 motion:{
  flowWarp:['flowWarpAmount','flowWarpScale','flowWarpDetail','flowWarpCycles'],
  deformation:['deform1Gain','deform2Gain','deform3Gain'],
  currents:['pOrganic','pWarp','pOuter','pReach','pTentacle','pTravel','pVortex','pReentry'],
  wind:['filWind'],
  time:['duration','speed','motion','pCycles'],
  dynamics:['dynAmount','dynStiffness','dynDamping','dynGravity','dynWind','dynPin','dynFloor','dynFloorY','dynObstacle','dynObstacleX','dynObstacleY','dynObstacleZ','dynObstacleSize']
 },
};
export const EXPERT_KEYS=new Set(['seed','textureSeed','growthSeed','growthFeed','growthKill','growthDiffusion','growthAge','pMotionSeed','finishWarpSeed','finishGlyphSeed','finishGlitchSeed','petalCollision','petalSphereCollision','petalContactPasses','petalContactGap','petalContactDamping','petalContactFriction','pTrailQuality']);
export const ESSENTIAL_FLAGS=new Set(['finishPalette','animateRotation','animateShape','animateColor','animateLight','keepMotionSpeed','finishGlitchFlash','perfectLoop','thinShellMode','environmentRotate','finishScan','finishScanOnly','finishScanSource','finishScanAnimate','finishEnabled','finishWarp','finishGlass','finishFeedback','finishPrintOnly','finishGlyph','finishEdge','finishGlitch','finishGlitchAnimate','finishMosaic','finishRgb']);
export const ESSENTIAL_FIELDS=new Set(['fiber-target','dynObstacle','bg-mode','environment','glyph-characters','pSprite','pColorMode','pDirection','pShadowLight','finishGlitchShape','deformOrder','deform1Kind','deform1Axis','deform2Kind','deform2Axis','deform3Kind','deform3Axis','fieldPattern']);
export const ESSENTIAL_BUTTONS='[data-edit-scene-seed],#finish-palette-add,#finish-palette-copy,#reset-palette-map,[data-finish-palette-move],[data-finish-palette-remove],#finish-save-preset,#finish-load-preset,#finish-brush-edit,#finish-brush-clear,[data-uniform-grains],[data-dynamics-reset],[data-base-form],[data-fractal-formula],#particle-sphere,#add-color,[data-remove-color],#add-light,[data-light-select],#show-lights,[data-remove-light],[data-animate-open],[data-animate-path],[data-animation-group],[data-parameter-jump],[data-open-library],[data-motion-preset],[data-jump-tab],#add-animation';
export function essentialKeys(tab,legacyTab){
 // Older integrations supplied a renderer name first. Both forms resolve
 // against the same category map.
 tab=legacyTab??tab;
 return new Set(['sceneGrains','grainDispersal',...Object.values(ESSENTIALS[tab]||{}).flat()]);
}

