import {botanicalVertex,bindBotanicalPose} from './botanical-renderer.js?v=8ebd98b0900c';
import {BOTANICAL_GROWTH_KEYS} from './botanical-model.js?v=8ebd98b0900c';

const fragment=`#version 300 es
precision mediump float;
out vec4 color;
void main(){color=vec4(0.);}`;

const recordSize=16;
function representativeRecords(graph,wanted,depth,leaves){
 const stems=[],organs=[];
 for(let offset=0;offset<graph.stems.length;offset+=recordSize){
  if(graph.stemForks&&graph.stemForks[offset/4+3]>depth)continue;
  if(graph.stems[offset+8]>=.0012)stems.push(offset);
 }
 for(let offset=0;offset<graph.organs.length;offset+=recordSize){
  if(graph.organForks&&graph.organForks[offset/4+3]>depth)continue;
  if((leaves||graph.organs[offset+12]<=1.5)&&graph.organs[offset+8]>=(leaves?.001:.009))organs.push(offset);
 }
 const count=Math.max(1,wanted),data=new Float32Array(count*recordSize),forks=new Float32Array(count*4);
 const stemCount=Math.min(stems.length,Math.max(1,Math.round(count*(leaves?.45:.76))));
 const copy=(source,sourceForks,offsets,n,out)=>{
  if(!offsets.length)return;
  for(let i=0;i<n;i++){
   const offset=offsets[Math.min(offsets.length-1,Math.floor((i+.5)*offsets.length/n))];
   data.set(source.subarray(offset,offset+recordSize),(i+out)*recordSize);
   if(sourceForks)forks.set(sourceForks.subarray(offset/4,offset/4+4),(i+out)*4);
  }
 };
 copy(graph.stems,graph.stemForks,stems,stemCount,0);
 if(organs.length)copy(graph.organs,graph.organForks,organs,count-stemCount,stemCount);
 else copy(graph.stems,graph.stemForks,stems,count-stemCount,stemCount);
 if(leaves&&leaves.records.length){
  const blades=[];
  for(let i=0;i<leaves.records.length;i+=recordSize)if(leaves.forks[i/4+3]<=depth)blades.push(i);
  if(blades.length){
   const n=Math.min(count-stemCount,Math.round(count*.18));
   copy(leaves.records,leaves.forks,blades,n,count-n);
  }
 }
 return {data,forks};
}

export class BotanicalWebAnchors{
 constructor(owner,common,program){
  this.owner=owner;this.gl=owner.gl;
  const gl=this.gl;
  this.ownsProgram=!program;
  this.program=program||owner.program(botanicalVertex(common,{anchors:true}),fragment,['point','pigment']);
  this.vao=gl.createVertexArray();this.records=gl.createBuffer();this.forks=gl.createBuffer();
  this.feedback=gl.createTransformFeedback();this.output=gl.createBuffer();
  this.texture=gl.createTexture();
 }
 configure(graph,seed,shoots,wanted,depth=0,leaves){
  const samples=Math.ceil(wanted/shoots);
  const orders=Math.min(3,Math.max(0,Math.round(depth)));
  const key=`${seed}/${shoots}/${samples}/${orders}`;
  if(key===this.key)return;
  const gl=this.gl;
  this.count=samples*shoots;this.multiplicity=leaves?4:1;
  gl.bindVertexArray(this.vao);
  const selected=representativeRecords(graph,samples,orders,leaves);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.records);
  gl.bufferData(gl.ARRAY_BUFFER,selected.data,gl.STATIC_DRAW);
  for(let i=0;i<4;i++){
   gl.enableVertexAttribArray(i);
   gl.vertexAttribPointer(i,4,gl.FLOAT,false,recordSize*4,i*16);
   gl.vertexAttribDivisor(i,shoots);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,this.forks);
  gl.bufferData(gl.ARRAY_BUFFER,selected.forks,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(5);gl.vertexAttribPointer(5,4,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(5,shoots);
  gl.disableVertexAttribArray(4);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.output);
  gl.bufferData(gl.ARRAY_BUFFER,this.count*this.multiplicity*32,gl.DYNAMIC_COPY);
  gl.bindBuffer(gl.ARRAY_BUFFER,null);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,this.count*2,this.multiplicity,0,gl.RGBA,gl.FLOAT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  this.key=key;
 }
 sample(state,phase,roots,{rest=false,beforeRead}={}){
  const gl=this.gl,o=this.owner,p=this.program;
  if(rest&&beforeRead?.captured?.has(this.output))return beforeRead.captured.get(this.output);
  let frame=state;
  if(rest){
   frame={...state,cut:0,hole:0};
   for(const key of BOTANICAL_GROWTH_KEYS)frame[key]=1;
  }
  bindBotanicalPose(o,p,frame,phase,roots);
  gl.bindVertexArray(this.vao);
  gl.uniform1i(o.loc(p,'uMistAnchors'),+(this.multiplicity>1));
  gl.vertexAttrib2f(4,.5,0);
  gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,this.feedback);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,this.output);
  gl.enable(gl.RASTERIZER_DISCARD);
  gl.beginTransformFeedback(gl.POINTS);
  gl.drawArraysInstanced(gl.POINTS,0,this.multiplicity,this.count);
  gl.endTransformFeedback();
  gl.disable(gl.RASTERIZER_DISCARD);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
  gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);
  gl.bindVertexArray(null);
  if(rest){
   const buffer=this.output,read=()=>{
    const coords=new Float32Array(this.count*8);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    try{gl.getBufferSubData(gl.ARRAY_BUFFER,0,coords);}finally{gl.bindBuffer(gl.ARRAY_BUFFER,null);}
    return coords;
   };
   beforeRead?.(gl,buffer,()=>beforeRead.captured.set(buffer,read()));
   return read();
  }
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,this.output);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,this.count*2,this.multiplicity,gl.RGBA,gl.FLOAT,0);
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);
  return this.texture;
 }
 dispose(){
  const gl=this.gl;
  if(this.ownsProgram){this.owner.pendingPrograms.delete(this.program);gl.deleteProgram(this.program.program);}
  gl.deleteVertexArray(this.vao);gl.deleteTransformFeedback(this.feedback);
  for(const buffer of [this.records,this.forks,this.output])gl.deleteBuffer(buffer);
  gl.deleteTexture(this.texture);
 }
}
