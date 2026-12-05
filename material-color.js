// Studio color pickers store sRGB. Shading and palette interpolation use linear light.
export function linearRgb(hex){
 return [1,3,5].map(offset=>{
  const channel=parseInt(hex.slice(offset,offset+2),16)/255;
  return channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4;
 });
}

// Interpolate editable sRGB swatches; conversion to linear light happens in shading.
export function mixSwatches(a,b,t){
 return '#'+[1,3,5].map(i=>{
  const left=parseInt(a.slice(i,i+2),16),right=parseInt(b.slice(i,i+2),16);
  return Math.round(left+(right-left)*t).toString(16).padStart(2,'0');
 }).join('');
}
