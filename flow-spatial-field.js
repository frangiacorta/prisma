import {hasGrainLayer} from './body-layers.js?v=bef24080a737';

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
}
