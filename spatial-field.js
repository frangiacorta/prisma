import {linearRgb} from './material-color.js?v=aa2b274c2d0f';

// Coordinates are object-relative distances after stretching, before the final
// rotation, translation and uniform scene scale. The same point receives the
// same mask in a volume, on a surface and at an instance root.
export const SPATIAL_DEFAULTS={
 fieldPattern:0,fieldX:0,fieldY:0,fieldZ:0,fieldRadius:1.5,fieldSoftness:.65,
 fieldAngle:0,fieldTilt:0,fieldSeed:42,fieldGrainSize:0,fieldFiberLength:0,fieldDensity:0,fieldTint:0,fieldShift:0,fieldTwist:0
};
export const SPATIAL_META={
 fieldPattern:['Profilo del campo',0,2,1],fieldX:['Centro X del campo',-6,6,.001],fieldY:['Centro Y del campo',-6,6,.001],
 fieldZ:['Centro Z del campo',-6,6,.001],fieldRadius:['Estensione del campo 3D',.02,8,.001],fieldSoftness:['Sfumatura del campo',0,1,.01],
 fieldAngle:['Azimut del campo',-180,180,.1],fieldTilt:['Elevazione del campo',-90,90,.1],fieldSeed:['Seme del campo',0,9999,1],
 fieldGrainSize:['Diametro locale dei granelli',-1,1,.01],fieldFiberLength:['Lunghezza locale dei filamenti',-1,1,.01],
 fieldDensity:['Densità locale del volume',-1,1,.01],fieldTint:['Tinta locale dalla palette',-1,1,.01],
 fieldShift:['Spostamento lungo il campo',-1,1,.001],fieldTwist:['Torsione nel campo',-180,180,1]
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function smooth(a,b,x){
 const t=clamp((x-a)/(b-a),0,1);
 return t*t*(3-2*t);
}
function noiseCorner(x,y,z,seed){
 let h=Math.imul(x,0x9e3779b1)^Math.imul(y,0x85ebca77)^Math.imul(z,0xc2b2ae3d)^Math.imul(seed,0x27d4eb2d);
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
 return ((h^(h>>>16))>>>8)/16777216;
}
export function spatialFieldValue(point,s={}){
 const radius=Math.max(.02,s.fieldRadius??1.5),soft=Math.max(.0001,clamp(s.fieldSoftness??.65,0,1));
 const x=(point[0]-(s.fieldX??0))/radius,y=(point[1]-(s.fieldY??0))/radius,z=(point[2]-(s.fieldZ??0))/radius;
 const pattern=Math.round(s.fieldPattern??0);
 if(pattern===0)return 1-smooth(1-soft,1,Math.hypot(x,y,z));
 const az=(s.fieldAngle??0)*Math.PI/180,el=(s.fieldTilt??0)*Math.PI/180;
 const along=x*Math.cos(az)+y*Math.sin(az),a=along*Math.cos(el)+z*Math.sin(el);
 if(pattern===1)return smooth(-soft,soft,a);
 const b=y*Math.cos(az)-x*Math.sin(az),c=z*Math.cos(el)-along*Math.sin(el);
 const ix=Math.floor(a),iy=Math.floor(b),iz=Math.floor(c),seed=Math.round(s.fieldSeed??42);
 const fx=smooth(0,1,a-ix),fy=smooth(0,1,b-iy),fz=smooth(0,1,c-iz);
 let value=0;
 for(let k=0;k<2;k++)for(let j=0;j<2;j++)for(let i=0;i<2;i++)
  value+=noiseCorner(ix+i,iy+j,iz+k,seed)*(i?fx:1-fx)*(j?fy:1-fy)*(k?fz:1-fz);
 return smooth(.5-.5*soft,.5+.5*soft,value);
}
export const spatialFieldScale=(mask,amount)=>1+mask*amount*(amount>0?3:1);

export const spatialFieldGLSL=`
#ifndef PRISMA_SPATIAL_FIELD
#define PRISMA_SPATIAL_FIELD
uniform highp vec4 uSpatialCenterRadius,uSpatialShape,uSpatialOrientation,uSpatialAmounts;
uniform highp vec3 uSpatialFirst,uSpatialLast;
highp mat2 spatialRotation(highp float angle){return mat2(cos(angle),-sin(angle),sin(angle),cos(angle));}
highp vec3 spatialFieldLocalFromWorld(highp vec3 p,highp vec3 angles,highp vec3 origin,highp float scale,bool cloudPose){
 p=(p-origin)/max(.0001,scale);
 if(cloudPose){
  p.xz=spatialRotation(-angles.y)*p.xz;p.yz=spatialRotation(-angles.x)*p.yz;p.xy=spatialRotation(-angles.z)*p.xy;
 }else{
  p.xy=spatialRotation(angles.z)*p.xy;p.xz=spatialRotation(angles.y)*p.xz;p.yz=spatialRotation(angles.x)*p.yz;
 }
 return p;
}
highp float spatialNoiseCorner(highp ivec3 cell){
 highp uvec3 v=uvec3(cell);
 highp uint h=(v.x*0x9e3779b1u)^(v.y*0x85ebca77u)^(v.z*0xc2b2ae3du)^(uint(uSpatialShape.z)*0x27d4eb2du);
 h=(h^(h>>16u))*0x7feb352du;h=(h^(h>>15u))*0x846ca68bu;
 return float((h^(h>>16u))>>8u)*(1./16777216.);
}
highp mat3 spatialBasis(){
 highp vec4 orientation=uSpatialOrientation;
 return mat3(vec3(orientation.xy*orientation.z,orientation.w),vec3(-orientation.y,orientation.x,0.),vec3(-orientation.xy*orientation.w,orientation.z));
}
highp float spatialFieldInBasisSoft(highp vec3 p,highp float soft){
 if(uSpatialShape.x<.5)return 1.-smoothstep(1.-soft,1.,length(p));
 if(uSpatialShape.x<1.5)return smoothstep(-soft,soft,p.x);
 highp ivec3 cell=ivec3(floor(p));highp vec3 f=fract(p);f=f*f*(3.-2.*f);
 highp float value=0.;
 for(int k=0;k<2;k++)for(int j=0;j<2;j++)for(int i=0;i<2;i++)
  value+=spatialNoiseCorner(cell+ivec3(i,j,k))*(i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y)*(k==0?1.-f.z:f.z);
 return smoothstep(.5-.5*soft,.5+.5*soft,value);
}
highp float spatialFieldValue(highp vec3 localPosition){
 highp vec3 p=(localPosition-uSpatialCenterRadius.xyz)/uSpatialCenterRadius.w;
 return spatialFieldInBasisSoft(uSpatialShape.x<.5?p:p*spatialBasis(),max(.0001,uSpatialShape.y));
}
highp float spatialFieldScale(highp float mask,highp float amount){return 1.+mask*amount*(amount>0.?3.:1.);}
highp vec3 spatialFieldColor(highp vec3 base,highp float mask){
 return mix(base,uSpatialAmounts.w>0.?uSpatialLast:uSpatialFirst,abs(uSpatialAmounts.w)*mask);
}
#endif
`;
const uniformsByProgram=new WeakMap();
export function setSpatialFieldUniforms(gl,program,s){
 let u=uniformsByProgram.get(program);
 if(!u){
  const loc=name=>gl.getUniformLocation(program,name);
  u={amounts:loc('uSpatialAmounts'),center:loc('uSpatialCenterRadius'),shape:loc('uSpatialShape'),
   orientation:loc('uSpatialOrientation'),first:loc('uSpatialFirst'),last:loc('uSpatialLast'),active:false};
  uniformsByProgram.set(program,u);
 }
 if(u.amounts===null&&u.center===null)return;
 const grain=s.fieldGrainSize||0,fiber=s.fieldFiberLength||0,density=s.fieldDensity||0,tint=s.fieldTint||0;
 const deform=!s._undeformedSource&&(s.fieldShift||s.fieldTwist);
 if(!(grain||fiber||density||tint||deform)){
  if(u.active)gl.uniform4f(u.amounts,0,0,0,0);
  u.active=false;return;
 }
 u.active=true;
 gl.uniform4f(u.amounts,grain,fiber,density,tint);
 gl.uniform4f(u.center,s.fieldX||0,s.fieldY||0,s.fieldZ||0,Math.max(.02,s.fieldRadius??1.5));
 gl.uniform4f(u.shape,Math.round(s.fieldPattern||0),s.fieldSoftness??.65,Math.round(s.fieldSeed??42),0);
 if(s.fieldPattern||deform){
  const a=(s.fieldAngle||0)*Math.PI/180,e=(s.fieldTilt||0)*Math.PI/180;
  gl.uniform4f(u.orientation,Math.cos(a),Math.sin(a),Math.cos(e),Math.sin(e));
 }
 if(tint&&(u.first!==null||u.last!==null)){
  const first=s.palette?.[0]||'#ffffff',last=s.palette?.at(-1)||first;
  if(u.firstColor!==first){gl.uniform3fv(u.first,linearRgb(first));u.firstColor=first;}
  if(u.lastColor!==last){gl.uniform3fv(u.last,linearRgb(last));u.lastColor=last;}
 }
}
