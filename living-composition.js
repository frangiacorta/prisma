// Shared by Forme and Particelle. Changing workspace never changes the geometry.
export const usesParticleSurface=s=>s?.engine==='particles'||s?.pLiving>0;
export const supportsParticleFields=usesParticleSurface;
export function livingWeights(s){
 if(!(s.pLiving>0))return {core:1,structure:0};
 const x=Math.max(0,Math.min(1,s.pLivingBlend??.5));
 return {core:Math.min(1,2*(1-x)),structure:Math.min(1,2*x)};
}
// The depth image is a detached copy: sampling the active depth attachment is
// undefined in WebGL. Attenuate hidden particles instead of cutting them off.
export const livingOcclusionGLSL=`
uniform highp sampler2D uLivingDepth;
uniform vec2 uLivingDepthSize;
uniform float uLivingOcclusion,uStudioOcclusion;
uniform highp sampler2D uStudioDepth;
uniform float uStudioLens;
float livingVisibility(float z){
 vec2 uv=gl_FragCoord.xy/uLivingDepthSize;
 float visibility=1.;
 if(uLivingOcclusion>0.){
  float depth=texture(uLivingDepth,uv).r;
  visibility-=uLivingOcclusion*smoothstep(.0002,.0012,gl_FragCoord.z-depth);
 }
 if(uStudioOcclusion>0.){
  vec2 screen=(uv-.5)*uLivingDepthSize/min(uLivingDepthSize.x,uLivingDepthSize.y)*3.4;
  vec2 distorted=screen;
  for(int i=0;i<3;i++)distorted=screen/max(.25,1.+uStudioLens*dot(distorted,distorted)*.18);
  uv=.5+distorted*min(uLivingDepthSize.x,uLivingDepthSize.y)/uLivingDepthSize/3.4;
  vec4 sampleDepth=texture(uStudioDepth,uv);
  float nearest=16.-32.*dot(sampleDepth.rg,vec2(1.,1./255.));
  visibility*=1.-sampleDepth.b*smoothstep(.003,.032,nearest-z);
 }
 return visibility;
}`;
// Use the relaxed, constrained surface, so attached grains follow its actual
// folds rather than a second approximation of the particle field.
export const livingAttachmentGLSL=`
uniform highp sampler2D uAttachedSurface;
uniform ivec2 uAttachedSize;
uniform float uSurfaceBind;
uniform float uAttachedBundles;
vec3 attachedAt(ivec2 q){q.x=(q.x+uAttachedSize.x)%uAttachedSize.x;q.y=clamp(q.y,0,uAttachedSize.y-1);return texelFetch(uAttachedSurface,q,0).xyz;}
vec3 attachedPosition(vec4 seed,float phase){
 vec3 p=position(seed,phase);if(uSurfaceBind<=0.)return p;
 vec2 coord=seed.xy;
 if(uAttachedBundles>0.){float g=uAttachedBundles;coord.x=(floor(coord.x*g)+fract(coord.x*g)*(1.-g/float(uAttachedSize.x)))/g;}
 vec2 uv=coord*vec2(uAttachedSize-ivec2(0,1));ivec2 i=ivec2(floor(uv));vec2 f=fract(uv);
 vec3 surface=mix(mix(attachedAt(i),attachedAt(i+ivec2(1,0)),f.x),mix(attachedAt(i+ivec2(0,1)),attachedAt(i+ivec2(1,1)),f.x),f.y);
 return sceneBarriers(mix(p,surface,uSurfaceBind),seed,phase);
}`;

export const supportsManualFields=s=>!!s;


// Material coordinates of a connected mesh. Sample the final relaxed grid
// after contact, not position(seed) on the unrelated free cloud.
export const wovenGrainGLSL=`
uniform vec4 uWovenGrains; // attached fraction, skin, warp, weft
uniform float uWovenWidth;
uniform vec4 uWovenGrid; // strand count, thickness, pore radius, pore count
vec3 wovenColumn(ivec2 cell,float t){
 vec3 a=attachedAt(cell-ivec2(0,1)),b=attachedAt(cell);
 vec3 c=attachedAt(cell+ivec2(0,1)),d=attachedAt(cell+ivec2(0,2));
 return .5*((2.*b)+(-a+c)*t+(2.*a-5.*b+4.*c-d)*t*t+(-a+3.*b-3.*c+d)*t*t*t);
}
vec3 wovenCorner(ivec2 cell,float side,out vec3 n){
 vec3 dx=attachedAt(cell+ivec2(1,0))-attachedAt(cell-ivec2(1,0));
 vec3 dy=attachedAt(cell+ivec2(0,1))-attachedAt(cell-ivec2(0,1));
 n=normalize(cross(dx,dy)+vec3(.000001))*side;
 return attachedAt(cell)+n*(uWovenGrid.y*.5*uFrame.x);
}
vec3 wovenGrain(inout vec4 seed,out vec3 normal,out float density,out vec2 offset){
 offset=vec2(0.);
 vec2 uv=seed.xy;
 float skin=uWovenGrains.y,warp=uWovenGrains.z,weft=uWovenGrains.w;
 float choice=seed.z*(skin+warp+weft);
 bool thread=choice>=skin,transverse=choice>=skin+warp;
 if(thread){
  float strands=transverse?max(1.,floor(.65*uWovenGrid.x+.5)):max(1.,uWovenGrid.x);
  float strand=(floor(uv.x*strands)+.5)/strands;
  uv=transverse?vec2(uv.y,strand):vec2(strand,uv.y);
 }
 vec2 grid=uv*vec2(uAttachedSize-ivec2(0,1));
 ivec2 ij=ivec2(floor(grid));vec2 f=fract(grid);
 vec3 p;
 if(thread){
  // Identical periodic spline and lock to individual longitudinal/cross threads.
  p=mix(wovenColumn(ij,f.y),wovenColumn(ij+ivec2(1,0),f.y),f.x);
  vec3 dx=attachedAt(ij+ivec2(1,0))-attachedAt(ij-ivec2(1,0));
  vec3 dy=attachedAt(ij+ivec2(0,1))-attachedAt(ij-ivec2(0,1));
  normal=normalize(cross(dx,dy)+vec3(.000001));
  vec3 tangent=(transverse?dx:dy)*.5;
  vec2 line=(clipNdc(project(p+tangent))-clipNdc(project(p-tangent)))*uResolution;
  float side=fract(seed.x*(transverse?max(1.,floor(.65*uWovenGrid.x+.5)):max(1.,uWovenGrid.x)))*2.-1.;
  offset=vec2(-line.y,line.x)/max(.00001,length(line))*side*max(0.,uWovenWidth*uResolution.y/1080.-1.);
 }else{
  // Use the diagonal from makeLivingTopology, including both faces of
  // a thick membrane. Bilinear interpolation would bridge sharp folds.
  float side=uWovenGrid.y>0.&&fract(seed.z+seed.w*13.)<.5?-1.:1.;
  vec3 na,nb,nc;
  vec3 a=wovenCorner(ij,side,na);
  vec3 b=wovenCorner(ij+(f.x>f.y?ivec2(1,0):ivec2(0,1)),side,nb);
  vec3 c=wovenCorner(ij+ivec2(1),side,nc);
  vec3 weights=vec3(1.-max(f.x,f.y),abs(f.x-f.y),min(f.x,f.y));
  p=mat3(a,b,c)*weights;
  normal=normalize(mat3(na,nb,nc)*weights+vec3(.000001));
 }
 seed=vec4(uv,.5,.5);
 float hole=length((fract(uv*vec2(uWovenGrid.w,uWovenGrid.w*.65))-.5)*2.);
 density=!thread&&uWovenGrid.z>0.&&hole<uWovenGrid.z?0.:min(1.,skin+warp+weft);
 return dynamicsContact(sceneBarriers(p,seed,uPhase));
}
`;
