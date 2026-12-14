export const veilDomainGLSL=`
// The generated sheets and their source use different Euler conventions.
// Undo the convention that actually generated each grid, in reverse order.
vec3 veilLocal(vec3 p){
 vec3 q=(p-vec3(uFrame.yz,0.))/max(.001,uFrame.x);
 q.xy=rot(uRotation.z)*q.xy;
 q.xz=rot((uVeilSourceKind>0.||uVeilFromForm<.5?-1.:1.)*uRotation.y)*q.xz;
 q.yz=rot(uRotation.x)*q.yz;
 vec3 size=vec3(uForm.xy,max(.06,uForm.z*uForm.w));
 if(uVeilSourceKind>0.||uVeilFromForm<.5)size=vec3(uForm.xy,uForm.z)*pow(max(.001,uForm.w),1./3.);
 return q/max(size,vec3(.001));
}
vec3 veilPoint(vec3 p,out vec3 local){
 float morph=uVeilSourceKind>0.?smoothstep(0.,1.,uVeilMorph):uVeilMorph;
 bool world=uVeilSourceKind>0.||uVeilFromForm<.5;
 local=veilLocal(p);
 vec3 target=connectedProfile(geometryWarp(geometryProfile(local),uWarp,uSeed));
 vec3 size=world?vec3(uForm.xy,uForm.z)*pow(max(.001,uForm.w),1./3.):vec3(uForm.xy,max(.06,uForm.z*uForm.w));
 vec3 delta=(target-local)*size*uFrame.x;
 delta.yz=rot(-uRotation.x)*delta.yz;
 delta.xz=rot((world?1.:-1.)*uRotation.y)*delta.xz;
 delta.xy=rot(-uRotation.z)*delta.xy;
 local=mix(local,target,morph);
 vec3 moved=p+morph*delta;
 // The projected source already includes its own displacement. Hand over
 // to the live field in the same proportion as the new sheet unfolds.
 vec4 guideSeed=vec4(.5);
 vec3 field=guidePosition(moved+scenePointOffset(moved),guideSeed,uPhase);
 return constrainedDynamics(mix(moved,field,morph),guideSeed,uPhase);
}
`;
