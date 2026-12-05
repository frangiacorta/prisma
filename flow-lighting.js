import {newLight} from './studio-model.js?v=feeee426f5cf';
import {mixSwatches as mix} from './material-color.js?v=feeee426f5cf';

// Width and length are independent. A long reflected strip describes curvature;
// a broad front source instead reveals relief without breaking up translucent layers.
const fixtures={
 soft:{type:'diffuser',size:1.55,length:2.1,softness:.72},
 strip:{type:'bar',size:.105,length:1.9,softness:.17},
 edge:{type:'bar',size:.065,length:1.45,softness:.14},
 ring:{type:'ring',size:.83,length:.83,softness:.19},
 pin:{type:'circle',size:.41,length:.41,softness:.3},
 orb:{type:'orb',size:.48,length:.48,softness:.74}
};
// Position, relative power and roll are in the editor's light coordinates.
const rigs={
 pearl:[['soft',-1.6,1.9,2.4,1.68,-25],['strip',2.1,.45,-1.2,1.42,28],['pin',.85,-1.75,1.25,.51,0]],
 facets:[['strip',-.85,2.45,1.25,2.1,-58],['soft',2.5,-.4,-1.35,1.24,21],['edge',-.45,-2.25,.4,.76,-27]],
 lacquer:[['strip',-2,.6,1.5,1.94,58],['strip',1.45,1.5,-1.2,1.48,-38],['soft',1.4,-1.9,2.3,.52,-20]],
 gauze:[['soft',-.9,1.6,-1.75,2.15,31],['strip',2,-.55,.55,1.32,-49],['soft',-.78,.35,2.3,.76,0]],
 rake:[['strip',-2.65,.85,.7,2.05,73],['soft',1.25,1.8,-1.75,1.38,24],['pin',1.4,-1.85,1.3,.52,0]],
 crown:[['soft',-1.45,2.3,1.65,1.55,-20],['edge',1.75,1,-1.05,1.65,24],['orb',.25,-1.4,.75,.49,0]],
 haze:[['orb',-.95,.5,-1.45,2.35,0],['soft',1.65,-.7,1.4,.91,18],['strip',-2.5,1.6,.6,.62,48]],
 thread:[['strip',-1.65,1.55,1.35,1.75,-48],['edge',2.15,.8,-1.25,1.76,64],['soft',.4,-2.45,.65,.49,9]],
 cut:[['ring',.38,1.2,1.9,1.52,0],['edge',-1.55,-.75,-1.5,1.75,-18],['soft',2,.3,.85,.63,0]]
};
const lighting={nacre:'pearl',mineral:'facets',knot:'lacquer',quills:'rake',veil:'gauze',petals:'gauze',
 reaction:'rake',plates:'cut',blossom:'crown',web:'thread',current:'thread',tide:'lacquer',nebula:'haze',
 drift:'crown',lattice:'cut'};

export function flowLampColors(palette){
 const last=palette.at(-1),middle=palette[Math.floor(palette.length/2)];
 return [mix('#fff7ed',last,.20),mix('#f3f5ff',middle,.74),mix('#ffffff',palette[Math.min(1,palette.length-1)],.59)];
}

export function lightFlowStudy(s,id,{r,mood,lighting:rig}){
 const colors=flowLampColors(s.palette),mirror=r(-1,1)<0?-1:1;
 s.lights=rigs[rig??lighting[id]].map(([fixture,x,y,z,power,roll],i)=>{
  const lamp=newLight(i+1);
  return {...lamp,...fixtures[fixture],visible:false,color:colors[i],
   x:x*mirror+r(-.20,.20),y:y+r(-.15,.15),z:z+r(-.14,.14),roll:roll*mirror+r(-8,8),
   power:power*r(.93,1.07)*(i===2&&mood==='calm'?.82:1)};
 });
}
