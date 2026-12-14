import {VEIL_DEFAULTS,VEIL_META,VEIL_GROUPS} from './veil-model.js?v=3b33b713c314';
// Continuous, periodic particle fields. Units for point and trail sizes are pixels at 1080p.
export const PARTICLE_VERSION=14;
// Normalize the light accumulated by long, persistent trails.
export function trailLightCompensation(s){
 const deposits=s.pTrailCount*Math.max(1,s.pTrailLength/.2)*(1+s.pTrailPersistence);
 return Math.min(1,4000/Math.max(1,deposits));
}
export function grainDiameters(s){
 const base=s.pSize??1.1;
 return {base,large:Number.isFinite(s.pSizeRatio)?base*s.pSizeRatio:(s.pLargeSize??24),node:Number.isFinite(s.pNodeRatio)?base*s.pNodeRatio:(s.pLinkNodeSize??0)};
}
export function migrateGrainSizes(s,raw){
 const base=Number.isFinite(s.pSize)?Math.max(.08,s.pSize):1.1;
 if(!Number.isFinite(raw.pSizeRatio))s.pSizeRatio=(Number.isFinite(raw.pLargeSize)?Math.max(.08,Math.min(256,raw.pLargeSize)):24)/base;
 if(!Number.isFinite(raw.pNodeRatio))s.pNodeRatio=(Number.isFinite(raw.pLinkNodeSize)?Math.max(0,Math.min(256,raw.pLinkNodeSize)):0)/base;
 return s;
}
export const FAMILIES=['Nucleo Pathfinder'];
export const SPRITES=['Granello','Disco','Anello','Scintilla'];
export const COLOR_MODES=['Solidale alla forma iniziale','Identità della particella','Fasci e filamenti','Campo nello spazio'];
// label, min, max, step; grouped independently from the solid renderer.
export const PARTICLE_META={...VEIL_META,
 pCloudCore:['Concentrazione del nucleo',-1,1,.01],pCloudHalo:['Particelle nell’alone',0,1,.01],pCloudRadius:['Estensione dell’alone',0,2,.01],
 pCellAmount:['Raggruppamento in cellule',0,1,.01],pCellDensity:['Suddivisioni cellulari per asse',2,12,1],pCellSize:['Raggio delle cellule',.005,.45,.005],pCellVariation:['Variazione tra cellule',0,1,.01],pCellAspect:['Proporzioni delle cellule',-1,1,.01],pCellRelief:['Rilievo delle cellule',0,1,.01],pCellLight:['Gradiente di luce tra cellule',-1,1,.01],
 pVolumeContinuity:['Continuità del volume',0,1,.01],pVolumeTurbulence:['Turbolenza del volume',0,1,.01],pVolumeFilaments:['Filamenti nel volume',0,1,.01],
 pVolumeDolly:['Avanzamento camera',0,2,.005],pVolumeSource:['Sorgente del volume',0,2,1],pVolumeDensity:['Densità del fumo',0,12,.01],
 pVolumePorosity:['Porosità',0,1,.01],pVolumeScale:['Scala delle volute',.25,5,.01],
 pVolumeGrain:['Granulosità della materia',0,1,.01],pVolumeSmoke:['Moto interno del fumo',0,1,.01],
 pVolumeSkin:['Membrana esterna', 0, 1, 0.01],
 pVolumeLattice:['Reticolo interno', 0, 1, 0.01],
 pVolumeDroplets:['Condensazione in noduli', 0, 1, 0.01],
 pVolumePitch:['Scala delle celle', 0.32, 2.4, 0.01],
 pVolumeCohesion:['Coesione delle celle', 0, 1, 0.01],
 pVolumeViscosity:['Viscosità del flusso', 0, 1, 0.01],
 pVolumeBounce:['Luce diffusa interna', 0, 1, 0.01],
 pVolumePleat:['Pieghe nel fumo',0,1,.01],pVolumeRoll:['Arricciatura del volume',-1,1,.01],
 pSheetRoll:['Avvolgimento a strati',0,1,.01],pSheetTurns:['Giri di avvolgimento',0,2.5,.01],pSheetFray:['Sfrangiatura dei bordi',0,1,.01],
 pSelfShadow:['Ombre reciproche',0,1,.01],pVolumeShadow:['Assorbimento della nube',0,1,.01],pSelfShadowSoftness:['Sfumatura reciproca',0,4,.1],pSelfShadowBias:['Distanza antiartefatti',.002,.1,.002],pCausticSoftness:['Sfumatura della caustica',0,20,.1],pCaustic:['Intensità della caustica',0,4,.01],pOpticalExtent:['Area della mappa luce',1,16,.1],
 pShadow:['Intensità dell’ombra',0,1,.01],pShadowHeight:['Altezza del piano d’ombra',-4,2,.01],pShadowSoftness:['Morbidezza dell’ombra',0,40,.5],pShadowLight:['Luce dell’ombra',-1,1000000,1],
 pLivingBlend:['Passaggio particelle / struttura',0,1,.01],pSurfaceBind:['Adesione dei granelli alla struttura',0,1,.01],pLivingOcclusion:['Schermatura del nucleo',0,1,.01],
 pBundleAmount:['Raggruppamento in fasci',0,1,.01],pSelfContact:['Contatto tra pieghe',0,1,.01],pContactClearance:['Distanza tra le pieghe',.1,1.35,.01],pVolumeHold:['Conservazione del volume',0,1,.01],pBundleDelay:['Ritardo tra i fasci',0,.35,.005],pFray:['Sfrangiatura dei fasci',0,1,.01],pLiving:['Struttura connessa',0,4,1],pBundles:['Numero di fasci',1,16,1],pBundleSpread:['Apertura dei fasci',.05,1,.01],pStrands:['Numero di fili della pelle',32,2048,16],pThreadWidth:['Spessore dei fili della pelle · px',.015,32,.005],pThreadOpacity:['Opacità dei fili della pelle',0,1,.01],pWeft:['Intreccio trasversale',0,1,.01],
 pElastic:['Resistenza allo stiramento',0,1,.01],pBend:['Resistenza alla piega',0,1,.01],pSkin:['Visibilità della pelle',0,1,.01],pSkinOffset:['Distanza della pelle dal nucleo',-.4,.6,.01],pSkinOpening:['Apertura della pelle',0,1,.01],pFoldCount:['Numero di pieghe',1,16,1],pFoldDepth:['Profondità delle pieghe',0,.6,.01],pInflate:['Pulsazione della superficie',0,.4,.01],pContract:['Contrazione della superficie',0,.8,.01],pPores:['Apertura dei pori',0,.95,.01],pPoreCount:['Densità dei pori',4,64,1],
 pSkinScale:['Dimensione della pelle',.25,4,.01],pSkinFollow:['Pelle aderente ai granelli',0,1,.01],pSkinThickness:['Spessore della pelle · 3D',0,.3,.001],
 pLinkSurface:['Percorso sulla distribuzione',0,1,.01],pLinkTurns:['Giri aggiuntivi del filo',-3,3,1],pLinkMinReach:['Distanza minima tra nodi',0,6,.01],
 pLinks:['Visibilità connessioni',0,1,.01],pLinkNodes:['Numero di nodi delle connessioni',50,4000,10],pLinkReach:['Distanza massima tra nodi',.03,6,.01],pLinkNeighbors:['Vicini per nodo',1,12,1],pLinkWidth:['Spessore connessioni · px',.02,32,.01],pLinkCurve:['Curvatura dei fili',0,.8,.01],pLinkStretch:['Limite di allungamento · ×',1,12,.1],
 pFilm:['Pellicola viva',0,1,.01],pFilmScale:['Scala delle venature',.2,5,.01],pFilmVariation:['Variazione dello spessore',0,1,.01],
 pFiberSheen:['Riflesso setoso',0,1,.01],pFiberSpread:['Larghezza del riflesso',0,1,.01],
 pLife:['Vitalità',0,1,.01],pPulse:['Pulsazioni nel loop',1,12,1],pSignal:['Intensità dei segnali',0,1,.01],pTrailFork:['Quota di scie ramificate',0,1,.01],pTrailForkSpread:['Apertura delle scie ramificate',0,1,.01],pTrailPulse:['Emissione sulle scie',0,2,.01],pTrailPulseWidth:['Larghezza dell’impulso',.03,.5,.01],pPropagation:['Propagazione tra le zone',0,1,.01],pNeural:['Struttura neuronale',0,1,.01],pNodes:['Nodi della rete',4,64,1],pConnect:['Connettività',0,1,.01],pSymmetry:['Simmetria radiale',1,12,1],
 pGrainSpacing:['Dispersione nei gruppi',.05,3,.01],pGroupSpacing:['Distanza tra gruppi',.1,4,.01],pDistributionCells:['Suddivisione dei gruppi',2,12,1],
 pSizeRatio:['Rapporto del gruppo · ×',.0003125,3200,.001],pNodeRatio:['Rapporto dei nodi · ×',0,3200,.001],
 pLargeCount:['Granelli con diametro dedicato',0,2000000,100],pSizeSpread:['Escursione dei diametri',0,4,.01],pSizeBias:['Prevalenza · grandi / piccoli',-1,1,.01],
 pCount:['Numero di granelli',0,2000000,100],pSize:['Diametro dei granelli · px',.08,256,.01],pSizeVar:['Variazione fine del diametro',0,1,.01],pSprite:['Sagoma del granello',0,3,1],pOpacity:['Opacità dei granelli',0,1,.01],pSoftness:['Morbidezza granello',0,2,.01],
 pOpening:['Vuoto centrale · sfera / anello',0,1,.01],pThickness:['Spessore / raggio del nucleo',.02,1,.01],pFill:['Riempimento del volume',0,1,.01],pClumps:['Addensamenti',0,1,.01],pLobes:['Lobi / ramificazioni',1,12,1],pLobeDepth:['Profondità lobi',0,1,.01],
 pOrganic:['Organicità',0,2,.01],pFrequency:['Scala del campo organico',.3,8,.01],pDetail:['Ottave del dettaglio',1,5,1],pRough:['Peso del dettaglio fine',0,1,.01],pWarp:['Distorsione del campo',0,1,.01],
 pCohesion:['Coesione del movimento',0,1,.01],pRandom:['Irregolarità del moto',0,1,.01],pJitter:['Microfluttuazioni',0,1,.01],pVortex:['Vorticità',-2,2,.01],pCounterflow:['Rotazione differenziale',-2,2,.01],pReentry:['Rientro verso il nucleo',0,2,.01],pBreath:['Respiro',0,1,.01],pTravel:['Ampiezza delle orbite',0,3,.01],
 pMotionSoftness:['Morbidezza del movimento',0,1,.01],pFollow:['Ritardo tra le fibre',0,1,.01],
 pOrbitOval:['Ellitticità delle orbite',0,1,.01],pOrbitTilt:['Inclinazione orbite · °',-90,90,1],pOrbitPrecession:['Precessione delle orbite',0,1,.01],pOrbitSpread:['Sfasamento delle orbite',0,1,.01],pOrbitDrift:['Deriva orbitale',0,1,.01],
 pWander:['Esplorazione casuale',0,1,.01],pWanderScale:['Dimensione delle correnti',.2,5,.01],pWanderCycles:['Evoluzioni casuali nel loop',1,8,1],pFlowBalance:['Movimento corale / individuale',0,1,.01],pMotionSeed:['Seed del movimento',0,9999,1],
 pTentacle:['Tentacolarità',0,1,.01],pTentacleCount:['Numero di tentacoli',1,16,1],pTentacleLength:['Allungamento tentacoli',0,12,.01],pTentacleTaper:['Concentrazione dei tentacoli',.2,6,.01],pTentacleCurl:['Arricciamento tentacoli',-2,2,.01],pTentacleWave:['Ondulazione tentacoli',0,1,.01],pTentacleCycles:['Onde dei tentacoli nel loop',1,8,1],
 pSpaceWarp:['Distorsione orbitale',0,1,.01],pWarpScale:['Scala della distorsione orbitale',.2,5,.01],pWarpCycles:['Cicli della distorsione orbitale',1,8,1],pWarpTwist:['Torsione delle orbite',-2,2,.01],
 pAttract:['Attrazione',0,2,.01],pRepel:['Repulsione',0,2,.01],pMagnet:['Avvolgimento magnetico',-2,2,.01],pPoles:['Numero di poli',1,6,1],pRadius:['Raggio dei poli',.1,2.5,.01],pField:['Influenza dei poli',.1,3,.01],
 pOuter:['Fasci esterni',0,1,.01],pReach:['Estensione fasci',0,12,.01],pBranches:['Numero di fasci',1,12,1],
 pCycles:['Cicli nel loop',1,12,1],pDirection:['Direzione del moto',-1,1,2],pRhythm:['Accelerazioni e rallentamenti',0,1,.01],pPause:['Pausa nel ciclo',0,.45,.01],pSpeedSpread:['Diversità delle cadenze',0,1,.01],
 pTrailCount:['Numero di scie',0,60000,10],pTrailLength:['Coda · frazione del loop',0,1,.005],pTrailWidth:['Spessore delle scie · px',.015,64,.005],pTrailOpacity:['Opacità scie',0,1,.01],pTrailFade:['Sfumatura della coda',.1,5,.01],pTrailTaper:['Assottigliamento della coda',0,1,.01],pTrailScatter:['Dispersione delle scie',0,1,.01],
 pTrailStraighten:['Sviluppo lineare delle scie',0,1,.01],
 pTrailPersistence:['Persistenza della coda',0,1,.01],pTrailSoftness:['Morbidezza delle fibre',0,1,.01],pTrailCoherence:['Coesione in tessuto',0,1,.01],pTrailDensity:['Compensazione luminosità',0,1,.01],pTrailQuality:['Definizione delle curve',24,192,8],
 pColorMode:['Colore sulle particelle',0,3,1],pColorScatter:['Variazione cromatica individuale',0,1,.01],pLumaVar:['Variazione luminosità individuale',0,1,.01],pDepthFade:['Attenuazione in profondità',0,1,.01],pLighting:['Risposta alle luci',0,1,.01],
};
export const PARTICLE_DEFAULTS={pVolumeContinuity:0,pVolumeTurbulence:.55,pVolumeFilaments:0,pSelfShadow:0,pVolumeShadow:0,pSelfShadowSoftness:1.5,pSelfShadowBias:.02,pCaustic:0,pCausticSoftness:2.5,pOpticalExtent:4,pShadow:0,pShadowHeight:-1.6,pShadowSoftness:8,pShadowLight:-1,...VEIL_DEFAULTS,
 pVolumeDolly:0,pVolumeSource:0,pVolumeDensity:1,pVolumePorosity:0,pVolumeScale:1,pVolumeGrain:0,pVolumeSmoke:0,pVolumeSkin:0,pVolumeLattice:0,pVolumeDroplets:0,pVolumePitch:1,pVolumeCohesion:0,pVolumeViscosity:0,pVolumeBounce:0,pVolumePleat:0,pVolumeRoll:0,
 pSheetRoll:0,pSheetTurns:1,pSheetFray:0,
 pCloudCore:0,pCloudHalo:0,pCloudRadius:.65,pCellAmount:0,pCellDensity:4,pCellSize:.09,pCellVariation:.45,pCellAspect:0,pCellRelief:0,pCellLight:0,
 pLivingBlend:.5,pSurfaceBind:0,pLivingOcclusion:1,
 pBundleAmount:0,pSelfContact:0,pContactClearance:.65,pVolumeHold:0,pBundleDelay:0,pFray:0,pLiving:0,pBundles:8,pBundleSpread:.65,pStrands:512,pThreadWidth:.45,pThreadOpacity:.8,pWeft:0,pElastic:.6,pBend:.3,pSkin:0,pSkinOffset:0,pSkinOpening:.15,pFoldCount:5,pFoldDepth:.12,pInflate:.06,pContract:.15,pPores:0,pPoreCount:24,
 pSkinScale:1,pSkinFollow:0,pSkinThickness:0,pLinkSurface:0,pLinkTurns:0,pLinkMinReach:0,
 pGrainSpacing:1,pGroupSpacing:1,pDistributionCells:4,pLinks:0,pLinkNodes:1500,pLinkReach:.2,pLinkNeighbors:3,pLinkWidth:.45,pLinkCurve:.12,pLinkStretch:4,
 pFilm:0,pFilmScale:1,pFilmVariation:.5,
 pFiberSheen:0,pFiberSpread:.35,
 pLife:.2,pPulse:2,pSignal:.1,pTrailFork:0,pTrailForkSpread:.55,pTrailPulse:0,pTrailPulseWidth:.15,pPropagation:.4,pNeural:0,pNodes:24,pConnect:.4,pSymmetry:1,
 pSizeRatio:4,pNodeRatio:0,pLargeCount:0,pSizeSpread:0,pSizeBias:0,
 pFamily:0,pMorph:0,pTarget:0,pCount:85000,pSize:1.1,pSizeVar:.6,pSprite:0,pOpacity:.5,pSoftness:.6,
 pOpening:.15,pThickness:.45,pFill:.45,pClumps:.2,pLobes:3,pLobeDepth:.18,
 pOrganic:.6,pFrequency:2.1,pDetail:3,pRough:.42,pWarp:.25,pCohesion:.72,pRandom:.3,pJitter:.06,pVortex:.5,pCounterflow:0,pReentry:.2,pBreath:.1,pTravel:1,
 pMotionSoftness:0,pFollow:0,pOrbitOval:0,pOrbitTilt:0,pOrbitPrecession:0,pOrbitSpread:0,pOrbitDrift:0,
 pWander:0,pWanderScale:1.2,pWanderCycles:2,pFlowBalance:.65,pMotionSeed:417,
 pTentacle:0,pTentacleCount:5,pTentacleLength:1.2,pTentacleTaper:2,pTentacleCurl:.5,pTentacleWave:.3,pTentacleCycles:2,
 pSpaceWarp:0,pWarpScale:1,pWarpCycles:1,pWarpTwist:.2,
 pAttract:.2,pRepel:.08,pMagnet:.18,pPoles:3,pRadius:1.2,pField:.9,
 pOuter:0,pReach:1.4,pBranches:5,pCycles:1,pDirection:1,pRhythm:.6,pPause:0,pSpeedSpread:.3,
 pTrailCount:700,pTrailLength:.085,pTrailWidth:.55,pTrailOpacity:.3,pTrailFade:1.7,pTrailTaper:.8,pTrailScatter:0,
 pTrailStraighten:0,pTrailPersistence:0,pTrailSoftness:.35,pTrailCoherence:0,pTrailDensity:.75,pTrailQuality:64,
 pColorMode:0,pColorScatter:.06,pLumaVar:.25,pDepthFade:.25,pLighting:.65,
};
export const PARTICLE_GROUPS={
 background:['pShadow','pShadowHeight','pShadowSoftness','pSelfShadow','pVolumeShadow','pSelfShadowSoftness','pSelfShadowBias','pCaustic','pCausticSoftness','pOpticalExtent'],
 shape:['pSizeRatio','pNodeRatio','pSizeSpread','pSizeBias','pLargeCount','pSkinScale','pSkinFollow','pSkinThickness','pLinkSurface','pLinkTurns','pLinkMinReach','pGrainSpacing','pGroupSpacing','pDistributionCells','pBundleAmount','pLivingBlend','pSurfaceBind','pLivingOcclusion','pLiving','pBundles','pBundleSpread','pStrands','pThreadWidth','pThreadOpacity','pWeft','pSkin','pSkinOffset','pSkinOpening','pPores','pPoreCount','pFoldCount','pFoldDepth','pLinks','pLinkNodes','pLinkReach','pLinkNeighbors','pLinkWidth','pLinkCurve','pLinkStretch','pCount','pSize','pSizeVar','pSprite','pOpacity','pSoftness','pTrailCount','pTrailLength','pTrailWidth','pTrailOpacity','pTrailFork','pTrailForkSpread','pTrailFade','pTrailTaper','pTrailScatter','pTrailPersistence','pTrailSoftness','pTrailCoherence','pTrailDensity','pTrailQuality','pOpening','pThickness','pFill','pClumps','pLobes','pLobeDepth','pOrganic','pFrequency','pDetail','pRough','pWarp','pOuter','pReach','pBranches','pNeural','pNodes','pConnect','pSymmetry','pTentacle','pTentacleCount','pTentacleLength','pTentacleTaper','pTentacleCurl'],
 material:['pVolumeContinuity','pVolumeSource','pVolumeDensity','pVolumePorosity','pVolumeScale','pVolumeGrain','pVolumeSmoke','pVolumeSkin','pVolumeLattice','pVolumeDroplets','pVolumePitch','pVolumeCohesion','pVolumeViscosity','pVolumeBounce','pVolumePleat','pVolumeRoll','pVolumeTurbulence','pVolumeFilaments','pFilm','pFilmScale','pFilmVariation','pFiberSheen','pFiberSpread'],
 color:['pColorMode','pColorScatter','pLumaVar'],light:['pLighting','pDepthFade','pCellLight'],
 motion:['pSelfContact','pContactClearance','pVolumeHold','pBundleDelay','pFray','pElastic','pBend','pInflate','pContract','pCohesion','pRandom','pJitter','pVortex','pCounterflow','pReentry','pBreath','pTravel','pAttract','pRepel','pMagnet','pPoles','pRadius','pField','pCycles','pDirection','pRhythm','pPause','pSpeedSpread','pLife','pPulse','pSignal','pTrailPulse','pTrailPulseWidth','pPropagation','pMotionSoftness','pFollow','pOrbitOval','pOrbitTilt','pOrbitPrecession','pOrbitSpread','pOrbitDrift','pWander','pWanderScale','pWanderCycles','pFlowBalance','pMotionSeed','pTentacleWave','pTentacleCycles','pSpaceWarp','pWarpScale','pWarpCycles','pWarpTwist'],
};
for(const [group,keys] of Object.entries(VEIL_GROUPS))PARTICLE_GROUPS[group].push(...keys);
PARTICLE_GROUPS.shape.push('pCloudCore','pCloudHalo','pCloudRadius','pCellAmount','pCellDensity','pCellSize','pCellVariation','pCellAspect','pCellRelief','pSheetRoll','pSheetTurns','pSheetFray');
export const PARTICLE_SHEET_TRACKS=Object.fromEntries(['pSheetRoll','pSheetTurns','pSheetFray'].map(key=>[key,PARTICLE_META[key]]));
export const PARTICLE_TRAIL_TRACKS={pTrailStraighten:PARTICLE_META.pTrailStraighten};
export const PARTICLE_VOLUME_TRACKS=Object.fromEntries(['pVolumeContinuity','pVolumeDensity','pVolumePorosity','pVolumeScale','pVolumeGrain','pVolumeSmoke','pVolumeSkin','pVolumeLattice','pVolumeDroplets','pVolumePitch','pVolumeCohesion','pVolumeViscosity','pVolumeBounce','pVolumePleat','pVolumeRoll','pVolumeTurbulence','pVolumeFilaments'].map(key=>{
 const [label,min,max,step]=PARTICLE_META[key];
 return [key,[label,0,max-min,step]];
}));
export const PARTICLE_CELL_TRACKS=Object.fromEntries(['pCellAmount','pCellAspect','pCellRelief','pCellLight'].map(key=>[key,[PARTICLE_META[key][0],0,1,.01]]));
// Geometry-only reset: material, palette, seed and loop duration are preserved.
export const SPHERE_FORM={pSheetRoll:0,pSheetFray:0,pCloudCore:0,pCloudHalo:0,pCellAmount:0,pCellAspect:0,pCellRelief:0,pGrainSpacing:1,pGroupSpacing:1,pDistributionCells:4,pOpening:0,pThickness:.6,pFill:1,pClumps:0,pLobeDepth:0,pOrganic:0,pWarp:0,pNeural:0,pSymmetry:1,pTentacle:0,pOuter:0,pRandom:0,pJitter:0,pVortex:0,pCounterflow:0,pReentry:0,pBreath:0,pLife:0,pAttract:0,pRepel:0,pMagnet:0,pOrbitOval:0,pOrbitTilt:0,pOrbitPrecession:0,pOrbitDrift:0,pWander:0,pSpaceWarp:0,deform:0,twist:0,waves:0,volume:1,stretchX:1,stretchY:1,stretchZ:1,pTravel:1};
export function particleSphere(s){
 Object.assign(s,SPHERE_FORM);
 for(const k of ['volume','deform','twist','waves','pCellAmount','pCellAspect','pCellRelief'])if(s.motions?.[k])s.motions[k].enabled=false;
 for(const p of [...s.forcePoints||[],...s.forcePaths||[]])p.enabled=false;
 return s;
}
export const LIVING_STYLES={
 fibres:{pBundleAmount:1,pLiving:1,pSkin:0,pWeft:0,pThreadOpacity:.85,pStrands:640,pThreadWidth:.55,pBundles:8,pBundleSpread:.55,pElastic:.7,pBend:.45},
 tissue:{pLiving:2,pSkin:.4,pWeft:.65,pThreadOpacity:.7,pStrands:256,pThreadWidth:.65,pElastic:.85,pBend:.45,pPores:.72,pPoreCount:26},
 membrane:{pLiving:3,pSkin:1,pWeft:0,pThreadOpacity:.08,pStrands:192,pThreadWidth:.3,pElastic:.65,pBend:.5,pPores:0,pSkinOpening:.35},
 veils:{pLiving:4,pLivingBlend:1,pCount:0,pTrailCount:0,pLinks:0,pSkin:0,pThreadOpacity:0,pSurfaceBind:0},
 off:{pLiving:0}
};
const LIVING_BASE={...SPHERE_FORM,pFill:0,pCount:16000,pOpacity:.35,pSize:.7,pLivingBlend:1,pSurfaceBind:1,pTrailCount:0,pLinks:0,pThickness:.68,pOrganic:.18,pFrequency:1.5,pCohesion:1,pRandom:0,pJitter:0,pSpeedSpread:0,pTravel:.12,pMotionSoftness:.9,pLife:.07,pBreath:.04,pRhythm:.05,pFoldCount:5,pFoldDepth:.16,pInflate:.08,pContract:.18,pSkinOffset:.04,pSkinOpening:.18,scale:1.7,rotateX:32,rotateY:-20,rotateZ:-18,metal:.12,roughness:.32,gloss:.75,iridescence:.1,emission:.18,glow:.08,pLighting:.85,pFiberSheen:.7,pFiberSpread:.45,pFilm:.3,filmThickness:380,pFilmVariation:.25,palette:['#69779b','#aed6d3','#f3ded4'],background:'#060a12',duration:20};
export const PARTICLE_STUDIES=[
 {name:'Nucleo vivo',label:'Nucleo · equilibrio',values:{}},
 {name:'Polvere fine',label:'Volume · micrograni',values:{pOpening:0,pCount:180000,pSize:.55,pOpacity:.7,pFill:1,pOrganic:.4,pTrailCount:0,palette:['#31456d','#6398b0','#b4e4ce','#f5e9b8']}},
 {name:'Filamenti',label:'Anello · scie sottili',values:{pOpening:.65,pCount:55000,pSize:.7,pNeural:.4,pTrailCount:1500,pTrailWidth:.3,pTrailLength:.2,pTrailOpacity:.3,pOrganic:.35,palette:['#413568','#948cbb','#e2bebb','#e1e8df']}},
 {name:'Sfera piena',label:'Volume · senza vuoto',values:{...SPHERE_FORM,pSize:.75,pCount:110000,pTrailCount:0,pSizeVar:.35,palette:['#efe5d5','#b9e6e0','#d1c9e4','#faf6ea']}},
 {name:'Espanso',label:'Nucleo · repulsione',values:{pOpening:.8,pThickness:.3,pRepel:1,pAttract:0,pCohesion:.4,pVortex:.9,pOrganic:.7,pOuter:.2,pReach:1.2,pSize:.85}},
 {name:'Pulsante',label:'Nucleo · vitalità',values:{pOpening:0,pLobeDepth:.3,pLife:.8,pPulse:3,pSignal:.7,pPropagation:.7,pNeural:.65,pNodes:32,pConnect:.7,pOrganic:.3,pSize:.9,palette:['#1d3667','#43898c','#b6d89b','#e7d6a0']}},
 {name:'Trama viva',label:'Ragnatela · connessioni 3D',values:{"pLinks":0.75,"pLinkNodes":1800,"pLinkReach":0.23,"pLinkWidth":0.75,"pLinkCurve":0.14,"pLinkStretch":7,"pFiberSheen":0.5,"pFiberSpread":0.5,"pLife":0.13,"pSignal":0,"pCount":42000,"pSize":0.7,"pOpacity":0.22,"pOpening":0.06,"pThickness":0.57,"pFill":0.22,"pLobes":5,"pLobeDepth":0.28,"pOrganic":0.48,"pWarp":0.18,"pRandom":0,"pJitter":0,"pVortex":0.18,"pBreath":0.08,"pTravel":0.28,"pMotionSoftness":0.8,"pAttract":0,"pRepel":0,"pMagnet":0,"pRhythm":0.15,"pSpeedSpread":0,"pTrailCount":0,"pLighting":0.7,"metal":0.2,"gloss":0.75,"iridescence":0.12,"emission":0.4,"palette":["#505476","#99c4cd","#ece6cf"],"glow":0.12,"background":"#05080e","scale":1.65,"rotateX":22,"rotateY":-20}},
 {name:'Fibre che respirano',label:'Fasci · pieghe condivise',values:{...LIVING_BASE,...LIVING_STYLES.fibres,pFoldDepth:.22,pSkinOpening:.35,stretchY:1.2,scale:1.3,pBundleDelay:.08,pFray:.1}},
 {name:'Tessuto connesso',label:'Trama elastica · pori',values:{...LIVING_BASE,...LIVING_STYLES.tissue,scale:1.5,pFoldCount:7,pFoldDepth:.12,pSkinOpening:.3,palette:['#456785','#afcfca','#e4d6b3']}},
 {name:'Membrana viva',label:'Pelle · apertura e involuzione',values:{...LIVING_BASE,...LIVING_STYLES.membrane,pFoldDepth:.19,pInflate:.12,pContract:.25,pSkinOpening:.75,rotateX:-40,scale:1.5,metal:.45,roughness:.2,gloss:1,pLighting:1,pFilm:.5,filmThickness:430,pFilmVariation:.2,emission:.02,pThreadOpacity:0,palette:['#638f9b','#ead5aa','#7773a8']}},
];
export function particleCreation(base,index=0,seed=417){
 const s=structuredClone(base);Object.assign(s,PARTICLE_DEFAULTS,{engine:'particles',grainSource:'cloud',grainMotionVersion:1,volumeSourceVersion:1,grainDispersal:1,particleVersion:PARTICLE_VERSION,seed:seed>>>0,forcePoints:[],forcePaths:[],
 volume:1,stretchX:1,stretchY:1,stretchZ:1,deform:0,twist:0,waves:0,waveScale:3,scale:1.25,positionX:0,positionY:0,rotateX:20,rotateY:-18,rotateZ:0,
 duration:10,speed:1,perfectLoop:true,transparency:0,metal:.18,roughness:.38,gloss:.7,iridescence:.1,emission:.6,glow:.22,
 environment:'studio',environmentPower:.35,environmentAngle:0,environmentRotate:false,filmFlow:0,filmSwirl:0,
 palette:['#063c54','#308993','#a0ece1','#e9ffd5'],gradientAngle:35,gradientScale:1,gradientOffset:0,colorSoftness:1,colorWaveAmount:0,
 bgMode:'solid',background:'#020307',background2:'#122737',exposure:0,brightness:0,contrast:1,saturation:1,grain:0,
 temperature:0,photoTint:0,gamma:1,gammaLuma:false,blacks:0,highlights:0,vignette:0,lensDistortion:0,photoAll:false,
 ...PARTICLE_STUDIES[index].values});
 for(const t of Object.values(s.motions))t.enabled=false;
 for(const l of s.lights){l.orbit.enabled=false;l.pulse.enabled=false;l.visible=false;}
 return s;
}
export function rng(seed){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let v=Math.imul(a^a>>>15,a|1);v^=v+Math.imul(v^v>>>7,v|61);return((v^v>>>14)>>>0)/4294967296;};}
export function migratePathfinder(doc,base){
 if(![1,2].includes(doc.version)||!doc.parameters)throw Error('Preset Pathfinder non riconosciuto.');
 const p=doc.parameters,s=particleCreation(base);const shared=p.prisma||{};
 for(const key of Object.keys(base))if(shared[key]!==undefined)s[key]=structuredClone(shared[key]);
 Object.assign(s,{engine:'particles',seed:p.seed,duration:p.duration,pCount:Math.round((p.density??1)*64000),pOpening:p.opening??.55,pOrganic:p.turbulence??.6,pVortex:p.vortex??.5,pRhythm:p.rhythm??.6,pPause:p.pause??0,pCycles:p.cycles??1,pDirection:p.direction??1,pOuter:p.outerStrength??1,pReach:(p.outerReach??1)*2.9,pTrailLength:.003+(p.trails??.65)*.107,pTrailCount:Math.round((p.density??1)*1600),pSize:shared.pointSize??1,rotateX:(shared.rotateX??0)+(p.pitch??0),rotateY:(shared.rotateY??0)+(p.yaw??0),pColorMode:0});
 if(!shared.usePalette)s.palette=p.palette==='ember'?['#6b0a05','#ff8526']:p.palette==='pearl'?['#3d2666','#ffd9c4']:['#094561','#9efaff'];
 if(s.bgMode==='original')s.bgMode='solid';
 return s;
}
export function varyParticles(source,seed,amount=.45,scope='all',surprise=false){
 if(source.pLiving===4){const r=rng(seed),s=structuredClone(source);for(const [g,keys] of Object.entries(VEIL_GROUPS))if(scope==='all'||scope===g)for(const k of keys){if(k==='pVeilFromForm')continue;const [,lo,hi,step]=VEIL_META[k];const v=s[k]+(r()-.5)*(hi-lo)*amount;s[k]=Math.max(lo,Math.min(hi,step>=1?Math.round(v):v));}if(scope==='all'||scope==='shape')s.seed=seed>>>0;return s;}
 const r=rng(seed),s=surprise?particleCreation(source,Math.floor(r()*PARTICLE_STUDIES.length),seed):structuredClone(source);if(scope==='all'||scope==='shape')s.seed=seed>>>0;
 for(const [group,keys] of Object.entries(PARTICLE_GROUPS))if(scope==='all'||scope===group)for(const key of keys){
  if((key==='pVolumeSource'||Object.hasOwn(PARTICLE_VOLUME_TRACKS,key))&&!(source.pVolumeContinuity>0))continue;
  const [,lo,hi,step]=PARTICLE_META[key];
  if(['pColorMode','pSprite','pDirection','pLiving'].includes(key)){if(surprise||r()<amount*.3)s[key]=key==='pDirection'?(r()<.5?-1:1):Math.floor(lo+r()*((key==='pLiving'?3:hi)-lo+1));continue;}
  let v=s[key]+(r()-.5)*(hi-lo)*amount*.8;
  if(['pSize','pTrailWidth','pLinkWidth','pThreadWidth','pSizeRatio','pNodeRatio'].includes(key))v=s[key]*Math.pow(2,(r()-.5)*amount*4);
  if(['pCount','pTrailCount'].includes(key))v=s[key]*Math.pow(2,(r()-.5)*amount*3);
  s[key]=Math.min(hi,Math.max(lo,step>=1?Math.round(v/step)*step:v));
 }
 // A random study should still contain visible matter and retain its time scale.
 if(surprise){s.pSize=.25+r()*1.3;s.pOpacity=.3+r()*.4;s.pTrailOpacity=.12+r()*.35;s.pCount=Math.round(40000+r()*120000);s.pOuter=r()<.2?r()*.5:0;s.duration=source.duration;s.speed=source.speed;}
 return s;
}
// A fresh choreography keeps the sampled matter, palette, lights and loop duration intact.
export function varyParticleMotion(source,seed,amount=.45){
 const s=varyParticles(source,seed,amount,'motion');s.seed=source.seed;s.pMotionSeed=seed%10000;
 return s;
}
// Material recipes on the current nucleus: never replace colors, geometry or choreography.
export const LINK_STYLES={
 web:{pLinks:.48,pLinkNodes:1800,pLinkReach:.23,pLinkNeighbors:3,pLinkWidth:.6,pLinkCurve:.12,pLinkStretch:5},
 veil:{pLinks:.6,pLinkNodes:3200,pLinkReach:.17,pLinkNeighbors:4,pLinkWidth:.32,pLinkCurve:.2,pLinkStretch:7},
 off:{pLinks:0},
};
export const FIBER_STYLES={
 fibres:{pTrailCount:7000,pTrailLength:.28,pTrailWidth:.07,pTrailOpacity:.6,pTrailPersistence:.28,pTrailSoftness:.75,pTrailCoherence:.2,pTrailDensity:.6,pTrailQuality:96,pTrailTaper:.6,pOpacity:.16},
 threads:{pTrailCount:18000,pTrailLength:.6,pTrailWidth:.13,pTrailOpacity:.55,pTrailPersistence:.62,pTrailSoftness:.7,pTrailCoherence:.68,pTrailDensity:.8,pTrailQuality:128,pTrailTaper:.25,pOpacity:.07},
 fabric:{pTrailCount:42000,pTrailLength:.85,pTrailWidth:.21,pTrailOpacity:.5,pTrailPersistence:.9,pTrailSoftness:.8,pTrailCoherence:.95,pTrailDensity:1,pTrailQuality:160,pTrailTaper:.08,pOpacity:0}
};

export const FILM_STYLES={
 living:{filmPattern:0,filmChroma:0,filmDuo:0,pFilm:1,pFilmScale:1.1,pFilmVariation:.8,filmThickness:520,filmFlow:.75,filmSwirl:.45,filmCycles:1,pFiberSheen:.8,pFiberSpread:.3,pLighting:1,emission:.04,metal:.12,roughness:.18,gloss:1,iridescence:.15},
 satin:{filmPattern:0,filmChroma:0,filmDuo:0,pFilm:.6,pFilmScale:.6,pFilmVariation:.35,filmThickness:380,filmFlow:.3,filmSwirl:.18,filmCycles:1,pFiberSheen:.8,pFiberSpread:.65,pLighting:1,emission:.08,metal:.08,roughness:.4,gloss:.85,iridescence:.1}
};
