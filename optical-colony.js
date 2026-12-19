// Filter the live velocity and mass atlas once, before rendering the layers.
// Every slice is a separate tile. No sampling across tile boundaries.
export const sampleWarp=`#version 300 es
precision highp float;precision highp int;
uniform sampler2D agents,origin,flux;
uniform vec4 shape;
uniform vec2 influence;
uniform vec4 ruleFlow;
out vec4 displacement;
void main(){
 ivec2 id=ivec2(gl_FragCoord.xy);
 vec3 i=vec3(id.x%64,id.y%64,id.x/64+8*(id.y/64));
 vec3 p=(i-31.5)/24.;
 float fit=abs(shape.z)>.1?3.9:1.28;
 vec3 q=p/fit+vec3(0.,shape.z,0.);
 float angle=q.y*shape.w;float c=cos(angle),s=sin(angle);
 q.xz=mat2(c,s,-s,c)*q.xz;
 float res=float(textureSize(flux,0).x)/16.;
 vec3 at=clamp((q*.5+.5)*res-.5,vec3(0.),vec3(res-1.));
 vec4 field=vec4(0.);
 float stride=res/128.;
 for(int j=0;j<8;j++){
  vec3 b=vec3(j&1,(j>>1)&1,j>>2);
  vec3 tap=clamp(at+(b-.5)*stride,vec3(0.),vec3(res-1.));
  float z=floor(tap.z+.5);
  vec2 uv=tap.xy+.5+res*vec2(mod(z,16.),floor(z/16.));
  field+=textureLod(flux,uv/vec2(textureSize(flux,0)),0.)*.125;
 }
 field.xz=mat2(c,-s,s,c)*field.xz;
 float density=field.w/(.08+field.w);
 vec3 drift=field.xyz/(.015+field.w);
 vec3 vector=.25*drift/(.014+length(drift))+.082*density*p;
 float edge=1.-smoothstep(.90,1.,max(max(abs(q.x),abs(q.y)),abs(q.z)));
 // A low frequency component follows continuous trajectories even between streams.
 vec3 local=p*1.6,cell=floor(local),t=smoothstep(vec3(0.),vec3(1.),fract(local)),sway=vec3(0.);
 for(int j=0;j<8;j++){
  vec3 b=vec3(j&1,(j>>1)&1,j>>2);
  int index=int(fract(dot(cell+b,vec3(.12363,.72631,.36783))+.4712)*shape.x);
  ivec2 pixel=ivec2(index%1024,index/1024);
  vec3 a=mix(texelFetch(agents,pixel,0).xyz,texelFetch(origin,pixel,0).xyz,shape.y);
  vec3 w=mix(1.-t,t,b);
  sway+=w.x*w.y*w.z*(a-vec3(0.,shape.z,0.));
 }
 // Project the same Fourier rule through the sparse parts of the field.
 // Bounded strains keep the contour legible even with strong adhesion.
 vec3 strain=ruleFlow.xyz*p-.333333*dot(ruleFlow.xyz,vec3(1.))*p;
 strain+=ruleFlow.w*vec3(p.y,-p.x,p.x)*sin(2.4*p.z+p.y);
 vec3 flow=(.56*sway+vector*edge*(1.-shape.y))*(1.-.72*influence.y);
 displacement=vec4(influence.x*(flow+.29*strain*(1.-.55*influence.y)),density*edge);
}`;
// In a live distance atlas, move the field once per voxel. The high quality
// output still traces the transport at each ray sample.
export function advectBakedField(shader){
 const marker='vec3 p=mix(uFieldMin,uFieldMax,index/(n-1.));';
 if(!shader.includes(marker))throw Error('Coordinate del campo non disponibili');
 return shader.replace('uniform float uFieldEncoding,uBakeRadius;',sharedWarpGLSL+nativeVolume+
  'uniform vec3 uWarpAxes;\nuniform float uFieldEncoding,uBakeRadius;')
  .replace(marker,marker+'p=advectCoordinates(p*uWarpAxes)/uWarpAxes;');
}
export function advectOpticalSurface(shader,source){
 if(!source._colonySurface)return shader;
 return shader.replace(/vec3 transform\(vec3 p\)\{([^{}]*)return p;\}/,`${sharedWarpGLSL}${nativeVolume}
vec3 transform(vec3 p){$1 return advectCoordinates(p);}`);
}
// Preserve local strands at the simulation resolution. The smoothed field
// supplies large-scale motion, independent of the number of grid cells.
const nativeVolume=`
uniform highp sampler2D uNativeFlow;
uniform vec4 uFlowFit;
vec3 advectCoordinates(vec3 p){
 vec3 q=p/uFlowFit.x+vec3(0.,uFlowFit.y,0.);
 float a=q.y*uFlowFit.z,c=cos(a),s=sin(a);
 q.xz=mat2(c,s,-s,c)*q.xz;
 vec3 offset=colonyTransport(p).xyz;
 float edge=1.-smoothstep(.88,1.,max(max(abs(q.x),abs(q.y)),abs(q.z)));
 if(edge>0.){
  vec2 size=vec2(textureSize(uNativeFlow,0));float n=size.x/16.;
  vec3 u=clamp((q*.5+.5)*n-.5,vec3(0.),vec3(n-1.));
  float z=floor(u.z),k=min(z+1.,n-1.);
  vec2 uv=u.xy+.5;
  vec4 v=mix(textureLod(uNativeFlow,(uv+n*vec2(mod(z,16.),floor(z/16.)))/size,0.),
             textureLod(uNativeFlow,(uv+n*vec2(mod(k,16.),floor(k/16.)))/size,0.),fract(u.z));
  v.xz=mat2(c,-s,s,c)*v.xz;
  offset+=uFlowFit.w*edge*(.012*v.xyz/(.03+length(v.xyz))+.009*p*v.w/(.02+v.w));
 }
 return p-offset;
}
`;
const warpTextures=new WeakMap(),nativeFields=new WeakMap();
export function bindNativeField(g,loc){
 const f=nativeFields.get(g);if(!f||!loc.uNativeFlow)return;
 const d=f.frame;
 g.activeTexture(g.TEXTURE0+22);g.bindTexture(g.TEXTURE_2D,f.volume[0]);g.uniform1i(loc.uNativeFlow,22);
 g.uniform4f(loc.uFlowFit,Math.abs(d.fit)>.1?3.9:1.28,d.fit,d.turn,d.mix*(1.-.85*d.bind)*(1.-d.back));
}

export const opticalField=g=>warpTextures.get(g);
export function warpField(f,compile,screen){
 nativeFields.set(f.g,f);const g=f.g,d=f.frame,prog=f.warpProgram??=compile(g,screen,sampleWarp);
 if(!f.warp){if(!f.compiled)prog.check();f.warp=f.target(512,512);}
 warpTextures.set(g,f.warp[0]);
 g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);
 g.bindVertexArray(f.empty);g.bindFramebuffer(g.FRAMEBUFFER,f.warp.fb);g.viewport(0,0,512,512);g.useProgram(prog.p);
 g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,(f.replay?.a||f.particles[f.index])[0]);
 g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,(f.replay?.b||f.start)[0]);
 g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,f.volume[0]);g.uniform1i(prog.at('flux'),2);
 g.uniform1i(prog.at('agents'),0);g.uniform1i(prog.at('origin'),1);
 g.uniform4f(prog.at('shape'),d.n,d.back,d.fit,d.turn);
 g.uniform2f(prog.at('influence'),d.mix,d.bind);
 g.uniform4fv(prog.at('ruleFlow'),d.ruleFlow);
 g.drawArrays(g.TRIANGLES,0,3);
 g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindVertexArray(null);g.activeTexture(g.TEXTURE0);
 return f.warp[0];
}
export const sharedWarpGLSL=`
uniform highp sampler2D uAgentWarp;
vec4 colonyTransport(vec3 p){
 vec3 f=clamp(24.*p+31.5,0.,63.);
 vec2 uv=f.xy+.5;
 float z=floor(f.z),k=min(63.,z+1.);
 vec2 a=uv+64.*vec2(mod(z,8.),floor(z/8.));
 vec2 b=uv+64.*vec2(mod(k,8.),floor(k/8.));
 return mix(textureLod(uAgentWarp,a/512.,0.),textureLod(uAgentWarp,b/512.,0.),fract(f.z));
}
`;
export const advectGLSL=sharedWarpGLSL+'\nvec3 advectCoordinates(vec3 p){return p-colonyTransport(p).xyz;}\n';
