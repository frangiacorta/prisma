// Live decks are rendered in separate WebGL contexts. Preserve fractional
// channels through the canvas-to-texture transfer where the browser supports it.
const contexts=new WeakMap();
export function enableDeckPrecision(gl){
 contexts.set(gl.canvas,gl);
 if(typeof gl.drawingBufferStorage!=='function'||!gl.getExtension('EXT_color_buffer_float'))return;
 gl.drawingBufferStorage(gl.RGBA16F,gl.canvas.width,gl.canvas.height);
}
export function deckCanvasIsFloat(canvas){
 const context=contexts.get(canvas);
 return !!context&&context.drawingBufferFormat===context.RGBA16F;
}
export function canvasColorFormat(gl){
 return gl.drawingBufferFormat!=null&&gl.drawingBufferFormat===gl.RGBA16F?gl.RGBA16F:gl.RGBA8;
}
export function canvasColorType(gl){
 return canvasColorFormat(gl)===gl.RGBA16F?gl.HALF_FLOAT:gl.UNSIGNED_BYTE;
}
export function allocateCanvasColor(gl,w,h){
 gl.texImage2D(gl.TEXTURE_2D,0,canvasColorFormat(gl),w,h,0,gl.RGBA,canvasColorType(gl),null);
}
// Byte exports use the same top-down layout as the original deck renderers.
// The live transfer uses textures and never calls this conversion.
export function readFloatCanvasBytes(gl){
 const {width,height}=gl.canvas,pixels=new Float32Array(width*height*4),bytes=new Uint8Array(pixels.length);
 const read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
 try{gl.readPixels(0,0,width,height,gl.RGBA,gl.FLOAT,pixels);}
 finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);}
 const stride=width*4;
 for(let y=0;y<height;y++)for(let x=0;x<stride;x++){
  const value=pixels[(height-y-1)*stride+x];
  bytes[y*stride+x]=Math.round(255*Math.max(0,Math.min(1,value)));
 }
 return bytes;
}
