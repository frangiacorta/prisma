import fs from 'node:fs'; import {WASI} from 'node:wasi';
let wasi=new WASI({version:'preview1',args:['naga','hit.spv','hit.wgsl'],env:{},preopens:{'.':process.cwd()}});
wasi.start((await WebAssembly.instantiate(fs.readFileSync('node_modules/naga-wasi-cli/wasi/naga.wasm'),wasi.getImportObject())).instance);