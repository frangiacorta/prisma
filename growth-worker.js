import {makeGrowth} from './growth-mesh.js?v=efbe35b14b66';
self.onmessage=({data})=>{
 const result=makeGrowth(data);
 self.postMessage(result,[result.normals.buffer,result.vertices.buffer,result.indices.buffer,result.dust.buffer,...(result.field?.swarm?[result.field.swarm.buffer]:[]),...(result.field?[result.field.frames.buffer]:[])]);
};
