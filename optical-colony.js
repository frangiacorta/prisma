// Compress a lattice of live trajectories once per frame. Bilinear taps
// then interpolate each pair of Z slices even on WebGL2 without float32 filtering.
export const sampleWarp=`#version 300 es
precision highp float;precision highp int;
uniform sampler2D agents,origin;
uniform vec4 shape;
uniform vec2 influence;
out vec4 displacement;
void main(){
 vec3 i=vec3(mod(floor(gl_FragCoord.x),8.),floor(gl_FragCoord.y),floor(gl_FragCoord.x/8.))-4.;
 float h=fract(dot(i,vec3(.12363,.72631,.36783))+.4712);
 int id=min(int(h*shape.x),int(shape.x)-1);
 ivec2 at=ivec2(id%1024,id/1024);
 vec3 q=mix(texelFetch(agents,at,0).xyz,texelFetch(origin,at,0).xyz,shape.y);
 float angle=shape.w*q.y;float c=cos(angle),s=sin(angle);q.xz=mat2(c,-s,s,c)*q.xz;
 vec3 offset=q-vec3(0.,shape.z,0.);
 displacement=vec4(influence.x*(1.-.85*influence.y)*.65*offset/(1.+length(offset)),1.);
}`;
export function advectOpticalSurface(shader,source){
 if(!source._colonySurface)return shader;
 return shader.replace(/vec3 transform\(vec3 p\)\{([^{}]*)return p;\}/,`${advectGLSL}
vec3 transform(vec3 p){$1 return advectCoordinates(p);}`);
}
const warpTextures=new WeakMap();
export const opticalField=g=>warpTextures.get(g);
export function warpField(f,compile,screen){
 const g=f.g,d=f.frame,prog=f.warpProgram??=compile(g,screen,sampleWarp);
 if(!f.warp){if(!f.compiled)prog.check();f.warp=f.target(64,8);warpTextures.set(g,f.warp[0]);}
 g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);
 g.bindVertexArray(f.empty);g.bindFramebuffer(g.FRAMEBUFFER,f.warp.fb);g.viewport(0,0,64,8);g.useProgram(prog.p);
 g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,(f.replay?.a||f.particles[f.index])[0]);
 g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,(f.replay?.b||f.start)[0]);
 g.uniform1i(prog.at('agents'),0);g.uniform1i(prog.at('origin'),1);
 g.uniform4f(prog.at('shape'),d.n,d.back,d.fit,d.turn);
 g.uniform2f(prog.at('influence'),d.mix,d.bind);
 g.drawArrays(g.TRIANGLES,0,3);
 g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindVertexArray(null);g.activeTexture(g.TEXTURE0);
 return f.warp[0];
}
export const advectGLSL=`uniform highp sampler2D uAgentWarp;
vec3 advectCoordinates(vec3 p){
 vec3 f=clamp(1.6*p+4.,0.,7.),cell=floor(f);
 vec3 q=cell+smoothstep(vec3(0.),vec3(1.),fract(f));
 vec2 uv=(q.xy+.5+vec2(cell.z*8.,0.))/vec2(64.,8.);
 return p-mix(textureLod(uAgentWarp,uv,0.).xyz,textureLod(uAgentWarp,uv+vec2(.125,0.),0.).xyz,q.z-cell.z);
}`;
