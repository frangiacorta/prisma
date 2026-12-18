import {makeGrowth} from './growth-mesh.js?v=1761fc660e50';
const cache={};
self.onmessage=({data})=>{
 const result=makeGrowth(data,cache);
 self.postMessage(result,[result.normals.buffer,result.vertices.buffer,result.indices.buffer,result.dust.buffer,...(result.field?.swarm?[result.field.swarm.buffer]:[]),...(result.field?[result.field.frames.buffer]:[])]);
};
