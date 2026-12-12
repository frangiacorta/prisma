import {hasGrainLayer} from './body-layers.js?v=8c3a22f76314';

// Shape the local contrast of a material while its overall colour and pose
// remain under the live deck's controls. Each destination is independent.
export function composeFlowSpatialField(s,study,flow,random){
 if(flow.variety<.36||random(710)>.2+.58*flow.variety)return;
 const strength=.3+.65*flow.intensity;
 const pattern=random(711),soft=study.medium==='cloud'||flow.mood==='calm';
 const radialProbability=soft ? .48 : .29;
 s.fieldPattern=pattern<radialProbability ? 0 : pattern<.75 ? 1 : 2;
 s.fieldX=(random(712)-.5)*.8;
 s.fieldY=(random(713)-.5)*.7;
 s.fieldZ=(random(714)-.5)*.48;
 s.fieldRadius=.58+.98*random(715);
 s.fieldSoftness=(soft ? .46 : .18)+.36*random(716);
 s.fieldAngle=Math.round(random(717)*360-180);
 s.fieldTilt=Math.round(random(718)*100-50);
 s.fieldSeed=Math.floor(random(719)*9999);
 const polarity=random(720)<.44?-1:1;
 if(hasGrainLayer(s)&&s.pCount>0&&s.pOpacity>0)s.fieldGrainSize=polarity*strength*(.5+.45*random(721));
 if(s.filLength>0||s.motions.filLength?.enabled)s.fieldFiberLength=strength*(.4+.55*random(722));
 if(s.pVolumeContinuity>0)s.fieldDensity=(soft?1:polarity)*strength*(.5+.45*random(723));
 s.fieldTint=polarity*strength*(.28+.5*random(724));
 const axis=s.fieldPattern===1&&Math.abs(Math.cos(s.fieldAngle*Math.PI/180))<.55?'fieldY':'fieldX';
 s.motions[axis]={...s.motions[axis],enabled:true,mode:'wave',clock:'loop',amplitude:.28+.62*random(725),
  cycles:flow.mood==='electric'?2:1,phase:Math.round(360*random(726)),direction:polarity,curve:'sine'};
 if(flow.variety>.68&&random(727)<.6){
  s.parameterRoutes=[...(s.parameterRoutes||[]),{source:axis,target:'fieldRadius',enabled:true,
   depth:.08+.08*strength,delayMs:Math.round((.11+.42*random(728))*1000),curve:'smooth'}];
 }
 // Keep tint, density and fibre modulation on participating volumes.
 if(flow.intensity<=0||s.pVolumeContinuity>0&&s.filLength>0)return;
 // Smoke drifts across the body. Stems bend near their tips, while braids,
 // shells and ribs expose a local turn without rotating the whole scene.
 const wisps=study.topology==='plume'||study.matter==='billow';
 const stems=study.medium==='botanical',rigid=study.material==='metal'||study.material==='chalk';
 const turn=!wisps&&(study.topology==='braid'||study.structure==='ribs'||
  (!stems&&random(729)<(study.medium==='body'?.67:.43)));
 const motion=turn?'fieldTwist':'fieldShift';
 const level=flow.intensity*(flow.mood==='calm'?.58:flow.mood==='atmosphere'?.75:1)*(rigid?.80:1);
 if(stems){
  s.fieldY=.36+.40*random(730);s.fieldRadius=.78+.38*random(731);
 }else if(wisps){
  s.fieldTilt=(random(730)-.5)*45;s.fieldRadius=.83+.64*random(731);
 }
 const full=turn?(stems?58:104):.76;
 s[motion]=full*level*polarity*(.22+.22*random(732));
 const amplitude=full*level*(.38+.16*random(733)),cycles=flow.mood==='electric'&&random(734)<.72?2:1;
 const t={...s.motions[motion],enabled:true,mode:'wave',clock:'loop',amplitude,cycles,
  phase:Math.round(random(735)*360),direction:polarity,curve:'sine'};
 if(flow.mood==='electric'&&['steps','surge','pull'].includes(study.movement)){
  const at=.20+.22*random(736);
  t.mode='points';t.points=[{at:0,offset:0,shape:'smooth'},{at,offset:amplitude*polarity,shape:'smooth'},
   {at:Math.min(.88,at+.28),offset:-amplitude*.42*polarity,shape:'smooth'},{at:.9,offset:0,shape:'smooth'}];
 }
 s.motions[motion]=t;
}
