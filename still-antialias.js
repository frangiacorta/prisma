// Supersample subpixel geometry before applying pixel-sized finishing filters.
// Cap intermediate float color and depth buffers even on a large monitor.
import {canvasColorFormat} from './playground-deck-buffer.js?v=efbe35b14b66';
export function stillRasterSize(w,h,samples){
 const scale=Math.min(2,Math.sqrt(samples),4096/Math.max(w,h),Math.sqrt(4194304/(w*h)));
 return scale>1.05?[Math.round(w*scale),Math.round(h*scale)]:null;
}

export function resolveStillRaster(gl,canvas,w,h){
 const fbo=gl.createFramebuffer(),color=gl.createRenderbuffer();
 try{
  gl.bindRenderbuffer(gl.RENDERBUFFER,color);gl.renderbufferStorage(gl.RENDERBUFFER,canvasColorFormat(gl),w,h);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo);gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,color);
  if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Superficie di rifinitura non disponibile.');
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);gl.disable(gl.SCISSOR_TEST);
  gl.blitFramebuffer(0,0,canvas.width,canvas.height,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.LINEAR);
  canvas.width=w;canvas.height=h;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
  gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
 }finally{
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
  gl.deleteFramebuffer(fbo);gl.deleteRenderbuffer(color);gl.viewport(0,0,w,h);
 }
}
