import {makeGrowth} from './growth-mesh.js?v=e3d1562128f8';
const cache={};
self.onmessage=({data})=>{
 const result=makeGrowth(data,cache);
 self.postMessage(result,[result.normals.buffer,result.vertices.buffer,result.indices.buffer,result.dust.buffer,...(result.field?.swarm?[result.field.swarm.buffer]:[]),...(result.field?[result.field.frames.buffer]:[])]);
};
