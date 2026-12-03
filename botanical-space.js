export const BOTANICAL_SPACE_GLSL=`
uniform vec3 uPlant;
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

export function bindBotanicalSpace(owner,program,s){
 owner.u(program,'uPlant',s.botAttach??1,s.structWeaveReach??1,(s.stemRadius??.09)/.09);
 const veilCamera=s.pLiving===4?(s.pVeilFromForm&&!s.pVeilSourceKind?s.pVeilMorph:1):-1;
 owner.u(program,'uBotMotion',s.filWind||0,s.stemBend||0,owner.botanicalPhase*Math.PI*2,veilCamera);
}
