import {makeGrowth} from './growth-mesh.js?v=0ed022db8ea9';
const cache={};
self.onmessage=({data})=>{
 const result=makeGrowth(data,cache);
 self.postMessage(result,[result.normals.buffer,result.vertices.buffer,result.indices.buffer,result.dust.buffer,...(result.field?.swarm?[result.field.swarm.buffer]:[]),...(result.field?[result.field.frames.buffer]:[])]);
};
