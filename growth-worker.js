import {makeGrowth} from './growth-mesh.js?v=56856eb9f2f4';
const cache={};
self.onmessage=({data})=>{
 const result=makeGrowth(data,cache);
 self.postMessage(result,[result.normals.buffer,result.vertices.buffer,result.indices.buffer,result.dust.buffer,...(result.field?.swarm?[result.field.swarm.buffer]:[]),...(result.field?[result.field.frames.buffer]:[])]);
};
