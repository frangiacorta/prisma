import {mixSwatches} from './material-color.js?v=3946676ab150';
import {rng} from './particle-model.js?v=3946676ab150';
import {lightFlowStudy} from './flow-lighting.js?v=3946676ab150';
import {flowMood} from './flow-mood.js?v=3946676ab150';

// Keep the physical lobe and the particle response together. A satin jet
// needs directional fibre sheen even when it has no solid surface.
const finishes={
 satin:{roughness:.48,anisotropy:.69,metal:.20,scattering:.32,lightWrap:.44,pFiberSheen:.88,pFiberSpread:.28},
 pearl:{roughness:.29,coat:.62,metal:.19,thinFilm:.62,iridescence:.58,scattering:.29,pFilm:.64,pFilmVariation:.46},
 metal:{roughness:.24,metal:.84,gloss:.83,coat:.36,anisotropy:.6,pFiberSheen:.71,pFiberSpread:.13},
 lacquer:{roughness:.19,metal:.18,coat:.88,coatRoughness:.065,gloss:.94,pFilm:.32,pFiberSheen:.55},
 chalk:{roughness:.82,metal:.015,gloss:.27,subsurface:.29,scattering:.52,lightWrap:.51,pLumaVar:.46},
 glass:{roughness:.17,gloss:.93,coat:.50,transparency:.34,refraction:1.42,tintStrength:.27,translucency:.32,pFilm:.44},
 phosphor:{roughness:.50,metal:.11,emission:.48,glow:.085,translucency:.33,pFiberSheen:.63}
};
const finishVariation=[['metal',.12],['coat',.10],['thinFilm',.14],['pFilm',.14],['pFiberSheen',.09]];
export function composeFlowLook(s,recipe,palette){
 const {material,lighting,medium,distance,seed,mood,intensity}=recipe;
 const {x,y}=flowMood(recipe);
 const random=rng(seed^0x8becae95),r=(lo,hi)=>lo+(hi-lo)*random(),grains=medium==='cloud';
 const dark=palette[0],middle=palette[Math.min(1,palette.length-1)],bright=palette.at(-1);
 Object.assign(s,{palette:[...palette],materialName:recipe.name,internalColor:middle,sssColor:bright,
  environment:'studio',environmentAngle:r(-160,160),environmentPower:r(.8,1.16),
  bgMode:'gradient',bgAngle:r(-168,168),gloss:.65,glow:.022,exposure:grains?r(.20,.44):r(.035,.18),
  emission:grains?.19:.035,saturation:r(.99,1.18),filmThickness:r(315,660),gradientAngle:r(-159,159),
  gradientOffset:r(.03,.78),colorSoftness:r(.56,.89),colorWaveAmount:r(.17,.57),colorWaveBands:r(.66,2.4),
  colorWaveSwirl:r(-.65,.65),colorLayers:r(.15,.55),colorLayerScale:r(.85,1.80),
  pLighting:r(.72,.96),filTintColor:middle,botPetalTintColor:bright},finishes[material]);
 // Polished and brushed variants of the same finish. Reuse the roughness
 // draw so the seed still selects the same rig, background and camera.
 const texture=r(-.06,.08),polish=(.01-texture)/.07*Math.max(0,Math.min(1,recipe.variety??.65));
 s.roughness=Math.min(.99,Math.max(.06,s.roughness+texture+.13*(x-y)));
 s.colorSoftness=Math.min(1,s.colorSoftness+.38*(x-.65));
 s.gradientScale=.72+.64*(1-x)+.32*y;
 // Only vary lobes already in this recipe. A glass take stays dielectric,
 // a chalk take stays uncoated, and grains and surfaces keep a shared tint.
 for(const [key,span] of finishVariation){
  const base=finishes[material]?.[key];
  if(base>0)s[key]=base+polish*Math.min(span,base*.35,1-base);
 }
 // Set value independently from hue, maintaining a legible silhouette even
 // with a one-colour palette. Scattering clouds need a darker rear plane.
 const pale=!grains && medium!=='botanical' && ['metal','chalk','lacquer'].includes(material) && random()<.58;
 const vivid=mood==='atmosphere'&&(seed>>>0)%4===0;
 s.background=vivid?mixSwatches('#394576',middle,.74):mixSwatches(pale?'#d8cfc0':'#070910',dark,pale?.26:.22);
 s.background2=vivid?mixSwatches('#efeaf8',bright,.32):mixSwatches(pale?'#939698':'#090b13',middle,pale?.45:r(.05,.20));
 if(medium==='botanical'){
  // Sparse corollas only cover a fraction of a pixel in the wide shots.
  // Give that coverage enough light to keep the fine tips readable.
  s.exposure+=.14;s.emission=Math.max(.11,s.emission);s.pLighting=.89;
  s.botPetalTintColor=mixSwatches(middle,palette.at(-2)||bright,.53);
  s.botPetalTintAmount=Math.max(.36,s.botPetalTintAmount||0);
 }
 if(distance==='wide'){
  const width=medium==='botanical'?r(1.37,1.66):grains?r(.74,.97):r(.87,1.14);
  s.scale=Math.min(s.scale,width);
  s.positionX*=.42;s.positionY*=.64;
 }else if(distance==='medium')s.scale*=r(.79,.91);
 else s.scale=Math.min(3.2,s.scale*r(1.06,1.27));
 if(medium==='botanical'){
  s.scale=Math.max(1.32,s.scale);
  s.positionY=Math.max(-.74,Math.min(.62,s.scale*s.stretchY*(1.38-1.82*s.botStemLength)));
 }
 lightFlowStudy(s,null,{lighting,r,mood});
 s.lights[2].power*=.69+.30*intensity+.38*y;
}
