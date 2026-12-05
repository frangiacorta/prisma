import {botanicalSupportCount} from './botanical-model.js?v=a8c3f75b2dfe';

export const BOTANICAL_SPACE_GLSL=`
uniform vec4 uPlant;
uniform vec4 uBotMotion;
vec3 rotatePlant(vec3 v){
 if(uBotMotion.w>=0.||uStudioPerspective>.5){v.yz=rot(-uRotation.x)*v.yz;v.xz=rot(uBotMotion.w>=0.?uRotation.y:-uRotation.y)*v.xz;v.xy=rot(-uRotation.z)*v.xy;}
 else {v.xy=rot(uRotation.z)*v.xy;v.yz=rot(uRotation.x)*v.yz;v.xz=rot(uRotation.y)*v.xz;}
 return v;
}
vec3 plantAxes(){return max(vec3(.06),vec3(uForm.xy,uForm.z*uForm.w));}
vec3 plantLocal(vec3 v){
 v=(v-vec3(uFrame.yz,0.))/max(.001,uFrame.x*uPlant.y);
 if(uBotMotion.w>=0.||uStudioPerspective>.5){
  v.xy=rot(uRotation.z)*v.xy;v.xz=rot(uBotMotion.w>=0.?-uRotation.y:uRotation.y)*v.xz;v.yz=rot(uRotation.x)*v.yz;
 }else{
  v.xz=rot(-uRotation.y)*v.xz;v.yz=rot(-uRotation.x)*v.yz;v.xy=rot(-uRotation.z)*v.xy;
 }
 return v/plantAxes();
}
`;

export const BOTANICAL_SECTION_GLSL=`
float botanicalSectionOpacity(vec3 p){
 if(uGeometryEnabled.y<=0.)return 1.;
 float section=geometrySection(p),edge=max(.0001,fwidth(section));
 if(max(uGeometryHole.x,uGeometryCut.x)>.001)edge+=.24*uGeometryDetail.y;
 return 1.-smoothstep(0.,edge,section);
}
`;

export const BOTANICAL_TANGENT_GLSL=`
vec3 botanicalAnchorTangent(float value){
 vec2 p=vec2(mod(value,1024.),floor(value/1024.))/1023.*2.-1.;
 vec3 t=vec3(p,1.-dot(abs(p),vec2(1.)));
 if(t.z<0.)t.xy=(1.-abs(t.yx))*mix(vec2(-1.),vec2(1.),step(0.,t.xy));
 return normalize(t);
}
`;

export function botanicalRootCount(owner,s){
 const surface=owner.studioLayer?.webAttachment||owner.studioLayer?.attachment;
 return (s.botAttach??1)>0?botanicalSupportCount(s,!!surface):0;
}

export function bindBotanicalSpace(owner,program,s){
 owner.u(program,'uPlant',s.botAttach??1,s.structWeaveReach??1,(s.stemRadius??.09)/.09,botanicalRootCount(owner,s));
 const veilCamera=s.pLiving===4?(s.pVeilFromForm&&!s.pVeilSourceKind?s.pVeilMorph:1):-1;
 owner.u(program,'uBotMotion',s.filWind||0,s.stemBend||0,owner.botanicalPhase*Math.PI*2,veilCamera);
}
