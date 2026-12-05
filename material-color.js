// The photo stage already receives display RGB in each renderer.
export const PHOTO_GAMMA_GLSL=`
vec3 photoGamma(vec3 color, float gammaValue, float useLuma){
 vec3 rgb=max(color,vec3(0.));
 if(gammaValue==1.)return rgb;
 float exponent=1./max(.1,gammaValue);
 if(useLuma<.5)return pow(rgb,vec3(exponent));
 float luma=dot(rgb,vec3(.2126,.7152,.0722));
 if(luma<=0.)return vec3(0.);
 return rgb*(pow(luma,exponent)/luma);
}
`;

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
