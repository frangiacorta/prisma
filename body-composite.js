// The surface writes shaded color and its first visible intersection. Particle
// fragments read the latter while drawing into their own light buffer.
import {allocateCanvasColor} from './playground-deck-buffer.js?v=8ebd98b0900c';
export class BodyComposite{
 constructor(gl){this.gl=gl;}
 target(width,height){
  if(this.framebuffer&&this.width===width&&this.height===height)return this;
  this.release();this.width=width;this.height=height;
  const g=this.gl;this.framebuffer=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,this.framebuffer);
  this.textures=[g.createTexture(),g.createTexture()];
  this.textures.forEach((texture,i)=>{
   g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,texture);
   if(i===0)allocateCanvasColor(g,width,height);
   else g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,width,height,0,g.RGBA,g.UNSIGNED_BYTE,null);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
   g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0+i,g.TEXTURE_2D,texture,0);
  });
  g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE){
   g.bindFramebuffer(g.FRAMEBUFFER,null);this.release();
   throw Error('Composizione dei livelli non disponibile.');
  }
  g.bindFramebuffer(g.FRAMEBUFFER,null);
  return this;
 }
 get color(){return this.textures[0];}
 get depth(){return this.textures[1];}
 // A single colour target + hardware depth avoids a second compilation of
 // the complete optical shader at the first MRT draw on ANGLE/D3D11.
 beginDepth(){
  const g=this.gl;
  if(!this.precise){
   this.precise=g.createTexture();
   g.activeTexture(g.TEXTURE0);const bound=g.getParameter(g.TEXTURE_BINDING_2D);
   g.bindTexture(g.TEXTURE_2D,this.precise);
   g.texStorage2D(g.TEXTURE_2D,1,g.DEPTH_COMPONENT32F,this.width,this.height);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);
   g.bindTexture(g.TEXTURE_2D,bound);
   this.single=g.createFramebuffer();this.pack=g.createFramebuffer();
   g.bindFramebuffer(g.FRAMEBUFFER,this.pack);
   g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.depth,0);
   g.bindFramebuffer(g.FRAMEBUFFER,this.single);
   g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.color,0);
   g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,this.precise,0);
  }else g.bindFramebuffer(g.FRAMEBUFFER,this.single);
  g.enable(g.DEPTH_TEST);g.depthFunc(g.ALWAYS);g.depthMask(true);
 }
 captureColor(){
  const g=this.gl;
  g.bindFramebuffer(g.READ_FRAMEBUFFER,null);
  g.activeTexture(g.TEXTURE0);
  g.bindTexture(g.TEXTURE_2D,this.color);
  g.copyTexSubImage2D(g.TEXTURE_2D,0,0,0,0,0,this.width,this.height);
 }
 release(){
  if(!this.framebuffer)return;
  const g=this.gl;for(const texture of this.textures)g.deleteTexture(texture);g.deleteFramebuffer(this.framebuffer);
  if(this.precise){
   g.deleteTexture(this.precise);g.deleteFramebuffer(this.single);g.deleteFramebuffer(this.pack);
   this.precise=this.single=this.pack=null;
  }
  this.framebuffer=null;this.textures=null;
 }
}
