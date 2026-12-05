import {CELLULAR_DEFAULTS,CELLULAR_FIELD_KEYS,cellularBounds,prepareCellularField} from './cellular-form.js?v=65960eda48d0';
import {FRACTAL_DEFAULTS,FRACTAL_KEYS,fractalBounds,fractalField} from './fractal-form.js?v=65960eda48d0';

const width=48,height=24,maxRadius=4,textureUnit=16;
const tau=Math.PI*2;
const radialDirections=Array.from({length:width*height},(_,index)=>{
 const azimuth=((index%width+.5)/width-.5)*tau;
 const polar=(Math.floor(index/width)+.5)/height*Math.PI;
 return [Math.sin(polar)*Math.cos(azimuth),Math.cos(polar),Math.sin(polar)*Math.sin(azimuth)];
});
const volumeSources=[
 {keys:CELLULAR_FIELD_KEYS,defaults:CELLULAR_DEFAULTS,amount:'cellMorph',bounds:cellularBounds,prepare:prepareCellularField},
 {keys:FRACTAL_KEYS,defaults:FRACTAL_DEFAULTS,amount:'fractalAmount',bounds:fractalBounds,prepare:s=>(base,p)=>fractalField(s,base,p)}
];

// Find a bounded outer radial envelope. The full implicit field still owns
// internal cavities, disconnected islands and the exact surface normals.
function envelope(field,direction,limit){
 const point=[0,0,0];
 const inside=radius=>{
  for(let axis=0;axis<3;axis++)point[axis]=direction[axis]*radius;
  return field(radius-1,point)<=0;
 };
 let upper=limit,lower=.25;
 for(let i=1;i<=8;i++){
  const radius=limit-(limit-.25)*i/8;
  if(inside(radius)){lower=radius;break;}
  upper=radius;
 }
 for(let i=0;i<4;i++){
  const radius=(lower+upper)*.5;
  if(inside(radius))lower=radius;
  else upper=radius;
 }
 return (lower+upper)*.5;
}

export class GeometryShapeProfiles{
 constructor(gl){
  this.gl=gl;
  this.keys=[];
  this.pixels=new Float32Array(width*height*4);
 }
 update(state){
  let changed=false;
  for(const [index,source] of volumeSources.entries()){
   if(!(state[source.amount]>0))continue;
   const data=source.keys.map(key=>state[key]??source.defaults[key]);
   data[source.keys.indexOf(source.amount)]=1;
   const key=data.join('|');
   if(key===this.keys[index])continue;
   const profile=Object.fromEntries(source.keys.map((name,i)=>[name,data[i]]));
   const field=source.prepare(profile),limit=Math.min(maxRadius,source.bounds(profile));
   for(const [i,direction] of radialDirections.entries())this.pixels[i*4+index]=envelope(field,direction,limit);
   this.keys[index]=key;
   changed=true;
  }
  if(petalStrength(state)>0){
   const values=Object.fromEntries(Object.entries(petalDefaults).map(([name,value])=>[name,state[name]??value]));
   const key=Object.values(values).join('|');
   if(key!==this.keys[2]){
    for(const [i,direction] of radialDirections.entries())this.pixels[i*4+2]=petalEnvelope(values,direction);
    this.keys[2]=key;
    changed=true;
   }
  }
  return changed;
 }
 bind(state,location,placeholder){
  if(location==null)return;
  const gl=this.gl;
  const changed=this.update(state);
  gl.activeTexture(gl.TEXTURE0+textureUnit);
  if(changed){
   if(!this.texture){
    this.texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,this.texture);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,width,height);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   }else gl.bindTexture(gl.TEXTURE_2D,this.texture);
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RGBA,gl.FLOAT,this.pixels);
  }else gl.bindTexture(gl.TEXTURE_2D,this.texture||placeholder);
  gl.uniform1i(location,textureUnit);
 }
 dispose(){if(this.texture)this.gl.deleteTexture(this.texture);}
}

const petalDefaults={
 petalLength:1.05,petalWidth:.24,petalOpen:.65,petalCurl:0,petalInflate:.6,petalSharp:0,
 petalCount:12,petalCoverage:0,petalRows:5,petalPhase:0,petalBlend:0,petalRoot:0,
 petalRandom:0,petalDisorder:0,petalWander:0,petalCoil:0,petalReentry:0,petalKnots:0,
 petalRidges:0,petalFlow:0,petalFlowPhase:0,petalOrbitPhase:0,petalWeave:0,petalWeaveTurns:2,petalDirectionSpread:0
};
const petalStrength=s=>(s.petalAmount||0)*(s.petalGrowth??1);
export const geometryShapeProfileActive=s=>(s.cellMorph||0)>0||(s.fractalAmount||0)>0||petalStrength(s)>0;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const mix=(from,to,t)=>from+(to-from)*t;
const fract=value=>value-Math.floor(value);
function smoothstep(start,end,value){
 const t=clamp((value-start)/(end-start),0,1);
 return t*t*(3-2*t);
}
function petalEnvelope(s,n){
 let azimuth=Math.atan2(n[2],n[0])-s.petalPhase*Math.PI/180-s.petalOrbitPhase*tau;
 const polar=Math.acos(clamp(n[1],-1,1))/Math.PI;
 const row=Math.floor(polar*s.petalRows+.5),wave=azimuth*2+polar*8;
 const thread=s.petalFlowPhase*tau+polar*5;
 const wander=s.petalWander*(.5*Math.sin(wave)+.3*Math.sin(azimuth*7-row));
 const coil=s.petalCoil*(polar-.5)*3;
 const weave=.24*s.petalWeave*Math.sin(azimuth*s.petalWeaveTurns+polar*tau*2);
 const flow=.22*s.petalFlow*Math.sin(thread);
 const irregularity=.35*s.petalDisorder*Math.sin(row*2.7+azimuth*5);
 azimuth+=wander+coil+weave+flow+irregularity+s.petalCurl*(polar-.5);
 const column=azimuth*s.petalCount/tau+row*.5*s.petalCoverage;
 const tip=2*Math.abs(fract(column+.5)-.5);
 const rowDistance=2*Math.abs(fract(polar*s.petalRows+.5)-.5);
 const spread=mix(.25,1.15,s.petalDirectionSpread);
 const width=clamp(s.petalWidth*(1.55+1.6*s.petalInflate)+.38*s.petalRoot,.035,.92);
 const edge=mix(.26,.06,s.petalSharp)+s.petalBlend*.20;
 const blades=1-smoothstep(width,width+edge,tip);
 const crownHeight=.43-.24*s.petalOpen;
 const crown=1-smoothstep(width*.33,width*.33+edge*.34,Math.abs(polar-crownHeight)*spread);
 const band=1-smoothstep(width,width+edge,rowDistance);
 const profile=blades*mix(crown,band,s.petalCoverage);
 const periodColumn=((Math.floor(column+.5)%s.petalCount)+s.petalCount)%s.petalCount;
 const lengthVariation=1+.38*s.petalRandom*Math.sin(periodColumn*37.12+row*13.4);
 const ridge=1+.14*s.petalRidges*Math.cos(20*tip+thread);
 const knots=1+.25*s.petalKnots*Math.cos(6*Math.PI*polar+wave);
 const reentry=1-s.petalReentry*smoothstep(.22,.96,Math.abs(2*polar-1));
 return s.petalLength*profile*lengthVariation*ridge*knots*reentry;
}
export function geometryShapeProfileUniforms(s,u){
 u('uGeometryShapeAmount',s.cellMorph||0,s.fractalAmount||0,petalStrength(s));
}

export const geometryShapeProfilesGLSL=`
uniform sampler2D uGeometryProfiles;
uniform vec3 uGeometryShapeAmount;
vec3 geometryApplyShapeProfiles(vec3 p){
 if(!any(greaterThan(uGeometryShapeAmount,vec3(0))))return p;
 float r=length(p);
 if(r<.00001)return p;
 vec3 n=p/r;
 vec2 uv=vec2(atan(n.z,n.x)/TAU+.5,acos(clamp(n.y,-1.,1.))/3.14159265);
 vec3 shapes=textureLod(uGeometryProfiles,uv,0.).rgb;
 float profile=1.+dot(uGeometryShapeAmount,shapes-vec3(1.,1.,0.));
 return p*clamp(profile,.15,4.);
}
`;
