import {rng} from './particle-model.js?v=8ebd98b0900c';
import {mixSwatches} from './material-color.js?v=8ebd98b0900c';

// Keep the procedural subject and its material. Stage its existing operators
// in depth, so the lens can pass through features at several distances.
export function composeFlowPassage(s,recipe,palette=s.palette){
 const passage=recipe.passage;
 if(!passage)return s;
 const random=rng(recipe.seed^0x6136dabc),r=(lo,hi)=>lo+(hi-lo)*random();
 const act=recipe.act,coin=random();
 // Carry the key-light side and the approach angle through a sequence.
 // The answer comes from the opposite side, even for the same medium.
 const side=act?(act.direction===-1?-1:1)*(act.accent<-.56?-1:1):(coin<.5?-1:1);
 const intensity=Math.max(0,Math.min(1,act?.energy??.5));
 const bearing=(act?.motif??.5)*Math.PI*2+side*(act?.progress??.5)*1.8;
 s.scale=Math.min(1.64,Math.max(1.18,s.scale));
 s.positionX*=.22;
 if(passage!=='canopy')s.positionY*=.28;
 // A changing object scale opposes a steady dolly at a beat boundary.
 // The shape and material gestures can continue independently.
 if(s.motions.scale)s.motions.scale.enabled=false;

 if(passage==='smoke'){
  // The cloud can keep its own grains. A smooth source behind the foreground
  // wisps also gives light a continuous medium to traverse between grains.
  Object.assign(s,{pVolumeSource:1,pVolumeContinuity:1,pVolumeSmoke:r(.46,.79),
   pVolumePorosity:r(.68,.95),pVolumeDensity:r(.67,1.08),pVolumeScale:r(1.15,2.1),
   pVolumeGrain:r(.12,.32),pVolumeFilaments:r(.53,.87),pVolumeTurbulence:r(.65,.94),
   pVolumeShadow:r(.72,.93),pFrequency:r(3.2,5.8),absorption:r(.38,.72),scattering:r(.38,.76),
   scatterDirection:r(.08,.38),environmentPower:r(.048,.14),emission:r(.004,.024),
   exposure:r(.02,.17),glow:r(.009,.042),stretchZ:r(1.26,1.68),pOpticalExtent:5});
  s.pOpacity=Math.min(s.pOpacity,.22);
  if(recipe.medium==='cloud'){
   s.pCount=Math.min(s.pCount,5400);s.pTrailCount=Math.min(s.pTrailCount,240);
   // Keep occasional particles in the near plane without drawing long bright
   // chords across the more delicate scattering detail of the bank behind.
   s.pLinks*=.08;s.pTrailOpacity*=.18;s.pTrailLength=Math.min(s.pTrailLength,.075);
   s.stretchX=r(.92,1.37);s.stretchY=r(.77,1.19);s.volume=r(.85,1.2);
   s.asymmetry=side*r(.06,.22);s.lobes=Math.floor(r(3,8));s.lobeAmount=r(.11,.29);
  }
  s.background=mixSwatches('#050608',palette[0],.14);
  s.background2=mixSwatches('#08070b',palette[Math.min(1,palette.length-1)],.065);
  // Three ordinary lamps: grazing key, near-side colour and the smaller
  // emitter beyond the middle. Changing the palette still changes all three.
  const [key,fill,core]=s.lights;
  Object.assign(key,{x:side*r(.46,.88),y:r(.48,.91),z:r(.64,1.06),range:r(1.53,2.18),size:r(.38,.63),power:r(.91,1.51)});
  Object.assign(fill,{x:-side*r(.18,.47),y:r(-.34,.27),z:r(.07,.34),range:r(.65,1.01),size:r(.14,.28),power:r(.52,.98)});
  Object.assign(core,{x:side*r(.06,.29),y:r(-.14,.20),z:r(-.92,-.47),range:r(.70,1.15),size:r(.12,.29),power:r(1.82,3.09)});
 }else if(passage==='cavity'){
  // The through-hole is carved in the body's local XY plane. Keep its axis
  // near the line of sight; a slight rake exposes the lit inner wall.
  Object.assign(s,{hole:r(.27,.50),holeAspect:r(.73,1.26),holeX:side*r(.012,.07),
   holeY:r(-.055,.055),rotateX:r(-10,10),rotateY:side*r(5,14),stretchZ:r(1.20,1.67),
   rimRound:r(.038,.092),positionX:side*r(.02,.10),positionY:r(-.06,.06)});
  if(recipe.topology==='loop'){
   s.loopRadius=r(.57,.84);s.loopTube=r(.21,.35);s.loopFlat=r(.13,.41);
  }
  const inner=s.lights[2];
  Object.assign(inner,{x:-side*r(.24,.57),y:r(-.42,.51),z:r(-.84,-.36),size:r(.22,.49),power:r(.87,1.56)});
 }else if(passage==='canopy'){
  // The pivot is below the crown. Preserve the generator's compensation for
  // stem height, and surround the crown with branches at distinct azimuths.
  s.botShoots=Math.max(3,s.botShoots);
  s.botSpread=Math.max(.65,s.botSpread);
  s.botBranchAzimuth=side*r(68,142);s.botStemVariation=Math.max(.37,s.botStemVariation);
  // Pass to the side of the main stem. Near petals transmit enough of the
  // next whorl to keep a second depth plane when one crosses the lens.
  s.positionX+=side*r(.10,.24);
  s.botFlowerSize=Math.sqrt(s.botFlowerSize);
  s.botPetalOpacity=Math.min(s.botPetalOpacity,r(.60,.82));
  s.stretchZ=r(1.25,1.69);s.rotateX=r(4,21);
  s.positionY=s.scale*s.stretchY*(1.38-1.82*s.botStemLength)+r(-.09,.09);
 }else{
  // Preserve the XY shape of every editable stroke. Separate their depth
  // planes so the near fibres slip past whilst the farther ones remain visible.
  s.stretchZ=r(1.25,1.68);s.rotateY=side*r(12,31);s.rotateX=r(-18,18);
  const guides=s.forcePaths,span=r(1.36,2.16);
  guides.forEach((g,i)=>{
   const lane=guides.length>1?i/(guides.length-1)-.5:0;
   g.z=lane*span+.25*g.z;
   g.orbitRadius=Math.min(.57,g.orbitRadius+r(.07,.18));
  });
  if(passage==='fibres'){
   s.pTrailQuality=Math.max(40,s.pTrailQuality);
   s.pTrailWidth=Math.min(.86,s.pTrailWidth);
   s.pTrailTaper=Math.max(.64,s.pTrailTaper);
  }
  s.pDepthFade=Math.min(s.pDepthFade,.36);
 }
 if(act){
  // Stage depth on ordinary scene controls. Existing lamp tracks and the
  // camera clock remain independent; do not fight the forward velocity.
  const [key,fill,rim]=s.lights,arc=Math.cos(bearing),rise=Math.sin(bearing);
  key.x+=side*.18*arc;key.y+=.16*rise;
  fill.x-=side*.14*arc;fill.y-=.13*rise;
  rim.power*=.84+.32*intensity;
  if(passage==='smoke'){
   rim.x+=.12*arc;rim.y+=.11*rise;
   rim.z-=.21*(1.-intensity);
   s.pVolumePorosity=Math.min(.99,s.pVolumePorosity+.12*(.5-intensity));
   s.pVolumeDensity*=.89+.23*intensity;
  }else if(passage==='cavity'){
   // The bore opens on release. The lens continues to aim through it.
   s.hole=Math.max(.27,Math.min(.50,s.hole+.105*(.5-intensity)));
   s.holeX+=.043*arc;s.holeY+=.042*rise;
   s.rotateY=Math.max(-14,Math.min(14,s.rotateY+3.7*arc));s.rotateX+=4.5*rise;
  }else if(passage==='canopy'){
   s.botBranchAzimuth+=22*arc;
   s.botSpread=Math.min(1,s.botSpread*(1.105-.19*intensity));
  }else{
   // Each orbit has its own near and far crossing, in the same handedness
   // as the next optical handover.
   for(const [i,g] of s.forcePaths.entries())g.z+=.24*Math.sin(bearing+i*2.4)*intensity;
   s.rotateX+=rise*6.5;s.rotateY+=arc*5.5;
  }
 }
 return s;
}
