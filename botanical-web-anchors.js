import {botanicalVertex,bindBotanicalPose} from './botanical-renderer.js?v=1d44264ea5e3';
import {BOTANICAL_GROWTH_KEYS} from './botanical-model.js?v=1d44264ea5e3';

const fragment=`#version 300 es
precision mediump float;
out vec4 color;
void main(){color=vec4(0.);}`;

const recordSize=16;
function representativeRecords(graph,wanted){
 const stems=[],organs=[];
 for(let offset=0;offset<graph.stems.length;offset+=recordSize){
  if(graph.stems[offset+8]>=.0012)stems.push(offset);
 }
 for(let offset=0;offset<graph.organs.length;offset+=recordSize){
  if(graph.organs[offset+12]<=1.5&&graph.organs[offset+8]>=.009)organs.push(offset);
 }
 const count=Math.max(1,wanted),data=new Float32Array(count*recordSize);
 const stemCount=Math.min(stems.length,Math.max(1,Math.round(count*.76)));
 const copy=(source,offsets,n,out)=>{
  if(!offsets.length)return;
  for(let i=0;i<n;i++){
   const offset=offsets[Math.min(offsets.length-1,Math.floor((i+.5)*offsets.length/n))];
   data.set(source.subarray(offset,offset+recordSize),(i+out)*recordSize);
  }
 };
 copy(graph.stems,stems,stemCount,0);
 copy(organs.length?graph.organs:graph.stems,organs.length?organs:stems,count-stemCount,stemCount);
 return data;
}

export class BotanicalWebAnchors{
 constructor(owner,common,program){
  this.owner=owner;this.gl=owner.gl;
  const gl=this.gl;
  this.ownsProgram=!program;
  this.program=program||owner.program(botanicalVertex(common,{anchors:true}),fragment,['point','pigment']);
  this.vao=gl.createVertexArray();this.records=gl.createBuffer();
  this.feedback=gl.createTransformFeedback();this.output=gl.createBuffer();
  this.texture=gl.createTexture();
 }
 configure(graph,seed,shoots,wanted){
  const samples=Math.ceil(wanted/shoots);
  const key=`${seed}/${shoots}/${samples}`;
  if(key===this.key)return;
  const gl=this.gl;
  this.count=samples*shoots;
  gl.bindVertexArray(this.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.records);
  gl.bufferData(gl.ARRAY_BUFFER,representativeRecords(graph,samples),gl.STATIC_DRAW);
  for(let i=0;i<4;i++){
   gl.enableVertexAttribArray(i);
   gl.vertexAttribPointer(i,4,gl.FLOAT,false,recordSize*4,i*16);
   gl.vertexAttribDivisor(i,shoots);
  }
  gl.disableVertexAttribArray(4);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.output);
  gl.bufferData(gl.ARRAY_BUFFER,this.count*32,gl.DYNAMIC_COPY);
  gl.bindBuffer(gl.ARRAY_BUFFER,null);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,this.count*2,1,0,gl.RGBA,gl.FLOAT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  this.key=key;
 }
 sample(state,phase,roots,{rest=false}={}){
  const gl=this.gl,o=this.owner,p=this.program;
  let frame=state;
  if(rest){
   frame={...state,cut:0,hole:0,structSlices:0,structRadial:0,structLayers:0,structFibres:0,
    botBranching:1,botBloom:1,botLeaves:1,botBloomDelay:0,filWind:0};
   for(const key of BOTANICAL_GROWTH_KEYS)frame[key]=1;
  }
  bindBotanicalPose(o,p,frame,phase,roots);
  gl.bindVertexArray(this.vao);
  gl.vertexAttrib2f(4,.5,0);
  gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,this.feedback);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,this.output);
  gl.enable(gl.RASTERIZER_DISCARD);
  gl.beginTransformFeedback(gl.POINTS);
  gl.drawArraysInstanced(gl.POINTS,0,1,this.count);
  gl.endTransformFeedback();
  gl.disable(gl.RASTERIZER_DISCARD);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
  gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);
  gl.bindVertexArray(null);
  if(rest){
   const coords=new Float32Array(this.count*8);
   gl.bindBuffer(gl.ARRAY_BUFFER,this.output);
   gl.getBufferSubData(gl.ARRAY_BUFFER,0,coords);
   gl.bindBuffer(gl.ARRAY_BUFFER,null);
   return coords;
  }
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,this.output);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,this.count*2,1,gl.RGBA,gl.FLOAT,0);
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);
  return this.texture;
 }
 dispose(){
  const gl=this.gl;
  if(this.ownsProgram){this.owner.pendingPrograms.delete(this.program);gl.deleteProgram(this.program.program);}
  gl.deleteVertexArray(this.vao);gl.deleteTransformFeedback(this.feedback);
  for(const buffer of [this.records,this.output])gl.deleteBuffer(buffer);
  gl.deleteTexture(this.texture);
 }
}
