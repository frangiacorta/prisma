import {BASE_FORM_RADIUS_GLSL} from './base-forms.js?v=c90d562441ee';
import {geometryShapeProfileActive,geometryShapeProfilesGLSL,geometryShapeProfileUniforms} from './geometry-shape-profiles.js?v=c90d562441ee';
import {knotTurns} from './structure-model.js?v=c90d562441ee';

// Coordinates are in the scene's unit shape before scale and rotation.
// The forward operators work on samples and curves; an implicit body applies
// the corresponding inverse field. Cuts remove material in the same XY plane.
import {shellVectors,profileActive} from './phrase-shell.js?v=c90d562441ee';
const blocks={
 uGeometryBase:[['baseForm',0],['roundness',0],['asymmetry',0],['taper',0]],
 uGeometryBend:[['bendX',0],['bendY',0],['pinch',0],['lobeAmount',0]],
 uGeometryFold:[['structGrowth',0],['structCurl',0],['structFold',0],['structFoldCount',5]],
 uGeometryFlow:[['structBreath',0],['structFlap',0],['structFlowPhase',0],['structDelay',.35]],
 uGeometrySwirl:[['structScallop',0],['structSpiral',0],['structStagger',0],['structRuffle',0]],
 uGeometryFan:[['structFan',0],['structFanBias',0],['structPetalCount',8],['lobes',5]],
 uGeometryRing:[['loopAmount',0],['loopRadius',.8],['loopTube',.22],['loopKnot',0]],
 uGeometryRibbon:[['loopFlat',0],['loopTwist',0],['loopWave',0],['loopPhase',0]],
 uGeometryHole:[['hole',0],['holeX',0],['holeY',0],['holeShape',0]],
 uGeometryCut:[['cut',0],['cutX',.7],['cutY',.1],['cutAspect',1]],
 uGeometrySlice:[['structSlices',0],['structSliceCount',6],['structSliceWidth',.24],['structRadial',0]],
 uGeometryLayer:[['structPetalWidth',.45],['structLayers',0],['structLayerCount',3],['structLayerWidth',.22]],
 uGeometryFibre:[['structFibres',0],['structWeft',0],['structDensity',20],['structThreadWidth',.32]],
 uGeometrySkin:[['structShell',0],['structThickness',.09],['structTaper',0]]
};
const deformationKeys=['roundness','asymmetry','taper','bendX','bendY','pinch','lobeAmount'];
const polarKeys=['structGrowth','structCurl','structFold','structBreath','structFlap','structScallop','structSpiral',
 'structStagger','structRuffle','structFan','loopAmount'];
const sectionKeys=['hole','cut','structSlices','structRadial','structLayers','structFibres'];
export function geometryUniforms(s,u){
 for(const [name,fields] of Object.entries(blocks))u(name,...fields.map(([key,fallback])=>s[key]??fallback));
 u('uGeometryDetail',s.holeAspect??1,s.rimRound??0,knotTurns(s),s.structWeave??0);
 const [pose,shape,edge]=shellVectors(s);u('uFreeEdge',...edge);u('uFreePose',...pose);u('uFreeShape',...shape);u('uProfileIterations',5);
 const polar=polarKeys.some(key=>!!s[key]);
 const curves=polar||deformationKeys.some(key=>!!s[key])||geometryShapeProfileActive(s);
 u('uGeometryEnabled',Number(curves||!!s.baseForm),Number(sectionKeys.some(key=>!!s[key])),Number(polar),Number(curves||profileActive(s)));
 geometryShapeProfileUniforms(s,u);
}

const sectionFunctionGLSL=`float geometrySection(vec3 p){
 if(uGeometryEnabled.y<.5)return -1.;
 float d=-1.;
 if(uGeometryHole.x>.001){
  vec2 q=abs((p.xy-uGeometryHole.yz)/vec2(max(.01,uGeometryDetail.x),1.));
  float exponent=2.+5.*uGeometryHole.w;
  d=uGeometryHole.x-pow(pow(q.x,exponent)+pow(q.y,exponent),1./exponent);
 }
 if(uGeometryCut.x>.001){
  float cut=uGeometryCut.x-length((p.xy-uGeometryCut.yz)/vec2(max(.01,uGeometryCut.w),1.));
  float soft=max(0.,uGeometryDetail.y-abs(d-cut));
  d=max(d,cut)+soft*soft/(4.*max(.0001,uGeometryDetail.y));
 }
 if(uGeometrySlice.x>0.){
  float width=mix(1.,uGeometrySlice.z,uGeometrySlice.x);
  float angle=3.14159265*uGeometrySlice.y;
  d=max(d,(abs(sin(p.z*angle))-width)/angle);
 }
 if(uGeometrySlice.w>0.){
  float width=mix(1.,uGeometryLayer.x,uGeometrySlice.w);
  d=max(d,(abs(sin(atan(p.y,p.x)*uGeometryFan.z*.5))-width)*length(p.xy)/uGeometryFan.z);
 }
 if(uGeometryLayer.y>0.){
  float width=mix(1.,uGeometryLayer.w,uGeometryLayer.y),angle=3.14159265*uGeometryLayer.z;
  d=max(d,(abs(sin(length(p)*angle))-width)/angle);
 }
 if(uGeometryFibre.x>0.){
  float width=mix(1.,uGeometryFibre.w,uGeometryFibre.x);
  float density=uGeometryFibre.z,r=max(.001,length(p));
  float longitude=atan(p.y,p.x)*density,latitude=acos(clamp(p.z/r,-1.,1.))*density;
  float warp=(abs(sin(longitude*.5+uGeometryDetail.w*cos(latitude)))-width)*r/density;
  float weft=(abs(sin(latitude*.5-uGeometryDetail.w*cos(longitude)))-width*uGeometryFibre.y)*r/density;
  d=max(d,uGeometryFibre.y>0.?min(warp,weft):warp);
 }
 return d;
}
`;
export const sectionOnlyGLSL=`
uniform vec4 uGeometryEnabled,uGeometryHole,uGeometryCut,uGeometryDetail;
uniform vec4 uGeometrySlice,uGeometryLayer,uGeometryFibre,uGeometryFan;
${sectionFunctionGLSL}`;

export const geometryOperatorsGLSL=`
${BASE_FORM_RADIUS_GLSL}
${geometryShapeProfilesGLSL}
uniform vec4 uGeometryEnabled;
uniform vec4 uFreePose,uFreeShape,uFreeEdge;
uniform float uProfileIterations;
// Solve the radial inverse of profileCoordinates(). A true inverse keeps
// grain tips, reflection normals and volume samples on the same lobes.
// Distinguish point samples from continuous patches straddling the axis.
bool freeProfileActive(){return dot(uFreePose,uFreePose)+dot(uFreeShape,uFreeShape)+dot(uFreeEdge,uFreeEdge)>1.e-12;}
vec3 profileProjection(vec3 p,bool connected){
 if(!freeProfileActive())return p;
 float radius=length(p.xy),ring=.694*uFreePose.x;
 vec2 dir=radius>1.e-7?p.xy/radius:vec2(1.,0.);
 vec2 z2=vec2(dir.x*dir.x-dir.y*dir.y,2.*dir.x*dir.y);
 vec2 z3=vec2(dot(z2,vec2(dir.x,-dir.y)),dot(z2,dir.yx));
 float bend=uFreePose.w,roll=uFreePose.z,flute=uFreePose.y;
 float lobe=uFreeShape.x,balance=.5+.48*uFreeShape.y,mode=.5+.47*bend;
 vec2 skew=vec2(.118*uFreeShape.y*z2.y,.075*uFreeShape.w*z3.x);
 vec4 flutes=vec4(.247*flute*lobe*(1.-balance)*z2.x,
  (.247*flute*lobe*balance+.068*roll)*z3.y,
  .247*flute*(1.-lobe)*(1.-mode)*dot(z2,vec2(z3.x,-z3.y)),
  .247*flute*(1.-lobe)*mode*dot(z3,vec2(z3.x,-z3.y)));
 // Even a point at zero radius belongs on the lip. The positive X
 // meridian above is the deterministic tie-breaker at the axis. Only
 // connected triangles need a cap to prevent a jump across the diameter.
 float base=1.-.94*ring,offset=connected?ring*smoothstep(0.,.018,radius):ring;
 float r=radius*base+offset,wall=base;
 vec2 weights=vec2(0.);
 for(int i=0;i<int(uProfileIterations);i++){
  float f=inversesqrt(r*r+.045),k=r*f,b2=k*k,b3=b2*k;
  weights=vec2(b2,b3);
  vec4 harmonics=flutes*vec4(b2,b3,b2*b3,b3*b3);
  float thick=base+dot(harmonics,vec4(1.));
  wall=max(.115,thick);
  float scale=1.+dot(weights,skew);
  float diff=r*scale-radius*wall-offset;
  float slope=scale+(1.-b2)*dot(vec2(2.,3.),weights*skew);
  if(thick>.115)slope-=radius*(1.-b2)/max(.000001,r)*dot(harmonics,vec4(2.,3.,5.,6.));
  r=max(0.,r-diff/max(.42,slope));
 }
 float z=p.z*wall+.29*bend*weights.x*z2.x+weights.y*(.16*uFreeShape.z*z3.x+.116*flute*z3.y);
 float rays=uFreeEdge.x;
 float g=2.+.87*(rays*(rays>0.?dot(z2,vec2(z3.x,-z3.y)):z3.x)-.24*abs(rays));
 z=z*(1.-.78*uFreeEdge.z)+.46*uFreeEdge.y*dot(z2,z3.yx)*weights.x*weights.y;
 r=r*(1.+g*r)/(1.+2.*r);
 float a=(.86*roll+.42*uFreeShape.w)*z+.34*bend+1.72*uFreeEdge.w*r;
 float co=cos(a),si=sin(a);
 return vec3(r*vec2(co*dir.x-si*dir.y,si*dir.x+co*dir.y),z);
}
vec3 freeProfile(vec3 p){return profileProjection(p,false);}
vec3 connectedProfile(vec3 p){return profileProjection(p,true);}
uniform vec4 uGeometryBase,uGeometryBend,uGeometryFold,uGeometryFlow,uGeometrySwirl,uGeometryFan;
uniform vec4 uGeometryRing,uGeometryRibbon,uGeometryHole,uGeometryCut,uGeometrySlice,uGeometryLayer,uGeometryFibre,uGeometryDetail;
uniform vec3 uGeometrySkin;
vec3 geometryBendAndFold(vec3 p){
 p.x/=max(.35,1.+uGeometryBend.z*exp(-4.*p.y*p.y));
 p.xz*=max(.35,1.-uGeometryBase.w*p.y*.45);
 p.x/=max(.35,1.-uGeometryBase.z*p.y*.18);
 p.y+=uGeometryBend.y*(p.x*p.x-.3);
 p.x+=uGeometryBase.z*(p.y*p.y-.25)+uGeometryBend.x*(p.y*p.y-.3);
 if(uGeometryEnabled.z<.5)return p;
 float r=length(p.xy),angle=atan(p.y,p.x),cycle=uGeometryFlow.z*TAU;
 float rise=1.+uGeometryFold.x+uGeometryFlow.x*cos(r*uGeometryFlow.w*3.14159265);
 float azimuth=angle+uGeometrySwirl.y*2.8*r+uGeometrySwirl.z*p.z*2.;
 float scallop=1.-uGeometrySwirl.x*.31*(1.-cos(azimuth*uGeometryFan.z));
 float radial=r*rise*scallop;
 p.xy=vec2(cos(azimuth),sin(azimuth))*radial;
 float falloff=r*r/(.3+r*r),lag=r*uGeometryFlow.w*3.14159265;
 p.z+=falloff*(uGeometryFold.y+uGeometryFold.z*sin(angle*uGeometryFold.w+cycle-lag)
  +uGeometryFlow.y*cos(lag)+uGeometrySwirl.z*.6*sin(azimuth*uGeometryFan.z+2.*r+cycle)
  +uGeometrySwirl.w*sin(azimuth*uGeometryFan.z*3.+cycle-r*6.));
 if(uGeometryFan.x>0.){
  float slot=azimuth*uGeometryFan.z;
  float blade=cos(slot),sweep=sin(slot+.8*p.y),split=cos(azimuth);
  float width=mix(.28,1.3,uGeometryLayer.x);
  p.z+=uGeometryFan.x*falloff*(.54*blade+.40*r*sweep+uGeometryFan.y*.46*split);
  p.xy*=1.+uGeometryFan.x*.2*falloff*blade*width;
 }
 if(uGeometryRing.x>0.&&r>1e-5){
  float turn=azimuth*.5*uGeometryDetail.z+cycle+uGeometryRibbon.w*TAU;
  float tube=uGeometryRing.z*(1.+uGeometryRibbon.z*sin(3.*azimuth-turn));
  vec2 section=vec2((r-.62)*tube,p.z*tube*(1.-.86*uGeometryRibbon.x));
  section=rot(uGeometryRibbon.y*sin(2.*azimuth+turn))*section;
  float ring=uGeometryRing.y+section.x+.36*uGeometryRing.w*cos(turn);
  vec3 loop=vec3(ring*cos(azimuth),ring*sin(azimuth),section.y+.36*uGeometryRing.w*sin(turn));
  p=mix(p,loop,uGeometryRing.x);
 }
 return p;
}
vec3 geometryProfile(vec3 p){
 p=geometryApplyShapeProfiles(p);
 if(uGeometryEnabled.x<.5)return p;
 float radius=length(p);
 if(radius>1e-5){
  vec3 direction=p/radius;
  float exponent=2.+6.*uGeometryBase.y;
  vec3 power=pow(abs(direction),vec3(exponent));
  float norm=pow(power.x+power.y+power.z,1./exponent);
  float outline=baseFormRadialScale(direction,uGeometryBase.x)/max(.2,norm);
  float angle=atan(p.y,p.x);
  outline+=uGeometryBend.w*sin(angle*uGeometryFan.w)*(1.-.65*min(1.,abs(direction.z)));
  p*=max(.05,outline);
 }
 return geometryBendAndFold(p);
}
vec3 geometryWarp(vec3 p,vec4 warp,float seed){
 p.xz=rot(-warp.y*p.y*.7)*p.xz;
 if(warp.x!=0.||warp.z!=0.){
  float d=warp.x*sin(p.x*3.4+seed)*sin(p.y*2.6)*cos(p.z*3.+.6)
   +warp.z*.17*sin(p.x*warp.w*2.)*sin(p.y*warp.w*1.7)*sin(p.z*warp.w*1.6+1.);
  p+=p/max(.15,length(p))*d;
 }
 return p;
}
${sectionFunctionGLSL}`;
