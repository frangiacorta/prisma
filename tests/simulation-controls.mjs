// Run with Node. These addresses are a project file format, not UI strings.
import assert from 'node:assert/strict';
import {newCreation,normalizeCreation} from '../creative-model.js';
import {SIM_SECTIONS,ULTRA_PARAMS,colonyDefaults,parameters} from '../ultra.js';
import {parameterCatalog,writeParameter,readParameter} from '../playground-model.js';
import {routeTarget,routeValue} from '../parameter-routing.js';
const source=newCreation();
source.ultra=colonyDefaults({enabled:true,rtx:true});
source.filLength=1;
const catalog=parameterCatalog(source);
assert.equal(new Set(ULTRA_PARAMS.map(o=>o.ultra.at(-1))).size,ULTRA_PARAMS.length,'Ambiguous animation keys');
const unique=key=>{
 const rows=catalog.filter(e=>e.path===key);
 assert.equal(rows.length,1,key);
 return rows[0];
};
const legacy='mix bind contain follow mod turn radius length bend tip power sky emit gain shutter'.split(' ').map(k=>'ultra.'+k);
for(const key of [...legacy,...Object.keys(source.ultra.config.physics).map(k=>'ultra.config.physics.'+k),'ultra.enabled'])unique(key);
for(const name of 'sceneGrains pCount pSize pVolumeContinuity pVolumeDensity pTrailLength pTrailOpacity pTrailWidth exposure roughness metal transparency emission iridescence scale rotateX rotateY rotateZ positionX positionY focusDepth focusBlur'.split(' '))unique(name);
for(const [key,min,max,step] of [['emission',0,4,.01],['exposure',-4,4,.01],['rotateX',-180,180,.1],['rotateY',-180,180,.1],['rotateZ',-180,180,.1],['positionX',-2,2,.001],['positionY',-2,2,.001]]){
 const row=unique(key);
 assert.ok(row.min<=min&&row.max>=max&&row.step<=step,key);
}
for(const e of ULTRA_PARAMS){
 const p=unique(e.path);
 assert.equal(SIM_SECTIONS.find(s=>s.id===e.section)?.group,p.group,e.path);
 const initial=readParameter(source,p.path);
 const other={...source,ultra:{...source.ultra}};
 const value=initial===p.max?p.min:p.max;
 assert.equal(writeParameter(other,p,value),true,p.path);
 assert.equal(readParameter(source,p.path),initial,'Changed the other deck');
 const saved=normalizeCreation(JSON.parse(JSON.stringify(other)));
 assert.equal(routeValue(saved,routeTarget(e.path)),value,e.path);
 assert.ok(Number.isFinite(readParameter(saved,e.path)));
 parameters(saved,1);
}
console.log('Verified simulation controls',ULTRA_PARAMS.length,'sections',SIM_SECTIONS.length);
