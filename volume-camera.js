// The volume, its surface and its grains share the same ray for a given pixel.
// Travel is measured from the original view to the scene's z=0 plane.
export function activeVolumeTravel(s){
 const manual=Number.isFinite(s.pVolumeDolly)?s.pVolumeDolly:0;
 // Flow advances the lens from its takeover position. Live controls and
 // automation can still move it relative to that position on the same frame.
 const depth=Number.isFinite(s.flowCameraDepth)
  ?s.flowCameraDepth+(Number.isFinite(s.flowCameraOrigin)?manual-s.flowCameraOrigin:0)
  :manual;
 return Math.min(2,Math.max(0,depth));
}

export const volumeCameraGLSL=`
vec4 volumeCameraLens(vec2 size,float ortho,float travel){
 float studio=step(.5,ortho);
 float convergence=smoothstep(0.,.42,travel);
 // A free cloud surrounding a body starts with its historical perspective
 // lens, then converges to the same eye and film gate as the body source.
 float gate=ortho<0.?convergence:studio;
 float perspective=mix(1.,convergence,studio);
 float focalDistance=mix(7.5,4.42,gate);
 vec2 plane=mix(vec2(size.x/size.y,1.)*7.5/2.6,1.7*size/min(size.x,size.y),gate);
 return vec4(plane/focalDistance,perspective,focalDistance);
}
void volumeCameraRay(vec2 screen,vec2 size,float ortho,float travel,out vec3 origin,out vec3 ray){
 if(travel<=0.){
  origin=ortho>.5?vec3(screen*size/min(size.x,size.y)*1.7,12.):vec3(0.,0.,7.5);
  ray=ortho>.5?vec3(0.,0.,-1.):normalize(vec3(screen*vec2(size.x/size.y,1.)/2.6,-1.));
  return;
 }
 vec4 lens=volumeCameraLens(size,ortho,travel);
 // At rest the studio's parallel rays start well in front of large shapes.
 // As they converge, slide this extra segment back along the same ray.
 float extra=step(.5,ortho)*(12.-4.42)*(1.-lens.z)*(1.-lens.z);
 origin=vec3(screen*lens.xy*((1.-lens.z)*lens.w-extra*lens.z),lens.w*(1.-travel)+extra);
 ray=normalize(vec3(screen*lens.xy*lens.z,-1.));
}
vec2 volumeCameraNdcScale(vec3 world,vec2 size,float ortho,float travel){
 vec4 lens=volumeCameraLens(size,ortho,travel);
 float aperture=lens.w*(1.-lens.z*travel)-lens.z*world.z;
 return 1./(max(.002,aperture)*lens.xy);
}
vec3 volumeViewDirection(vec3 world,vec2 size,float ortho,float travel){
 vec4 lens=volumeCameraLens(size,ortho,travel);
 float depth=lens.w*(1.-lens.z*travel)-lens.z*world.z;
 return normalize(vec3(-world.xy*lens.z,max(.002,depth)));
}
vec4 volumeCameraProject(vec3 world,vec2 size,float ortho,float travel){
 vec4 lens=volumeCameraLens(size,ortho,travel);
 float extra=step(.5,ortho)*(12.-4.42)*(1.-lens.z)*(1.-lens.z);
 float eye=lens.w*(1.-travel)+extra;
 float distance=eye-world.z;
 float parallel=(1.-lens.z)*lens.w-extra*lens.z;
 float aperture=parallel+lens.z*distance;
 // Near/far clip distances, including vertices that have passed the eye.
 const float front=.002,back=40.;
 float nearW=parallel+lens.z*front,farW=parallel+lens.z*back;
 float clipDepth=(nearW+farW)*(distance-front)/(back-front)-nearW;
 return vec4(world.xy/lens.xy,clipDepth,aperture);
}
`;
