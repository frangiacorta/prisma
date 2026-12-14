import {prepareBotanicalGeometry} from './botanical-renderer.js?v=e71ee69b83e2';

self.onmessage=({data})=>{
 const result=prepareBotanicalGeometry(data),buffers=new Set();
 function collect(value){
  if(ArrayBuffer.isView(value))buffers.add(value.buffer);
  else if(value&&typeof value==='object')Object.values(value).forEach(collect);
 }
 collect(result);
 self.postMessage(result,[...buffers]);
};
