// Studio color pickers store sRGB. Shading and palette interpolation use linear light.
export function linearRgb(hex){
 return [1,3,5].map(offset=>{
  const channel=parseInt(hex.slice(offset,offset+2),16)/255;
  return channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4;
 });
}
