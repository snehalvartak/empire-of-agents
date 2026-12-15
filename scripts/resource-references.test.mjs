import test from 'node:test';
import assert from 'node:assert/strict';
import {presentNearby,summarizeRun} from './resource-references.mjs';

test('readable object encodings preserve count, order and exact values',()=>{
  const objects=[{id:'r1',kind:'tree',pos:{x:1,y:2}},{id:'r2',kind:'rock',pos:{x:8,y:9}}];
  const baseline=presentNearby(objects,false);
  assert.deepEqual(presentNearby(objects,true).map(o=>[o.kind,o.id,o.x,o.y]),baseline);
  assert.deepEqual(presentNearby([],true),[]);
});
test('limit counts only the matched window and separates model and engine failures',()=>{
  const s={civ:{age:1}};
  const frames=[
    {snapshot:s},
    {snapshot:s,moves:[{ok:true,events:[{type:'move'}]}]},
    {snapshot:s,moves:[{ok:false,message:'No resource with that id exists here'}]},
    {snapshot:s,moves:[],invalid:true},
    {snapshot:s,moves:[{ok:true,events:[]}]},
  ];
  assert.deepEqual(summarizeRun(frames,3),{turns:3,accepted:1,rejected:1,invalid:1,unknownObject:1,outOfReach:0,moved:1,finalAge:1});
});
