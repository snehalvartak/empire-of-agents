import test from 'node:test';
import assert from 'node:assert/strict';
import { matchup } from './compare-model-scale.mjs';
const snapshot=(model,x=0)=>({civ:{age:1},agents:[{id:'a',name:'A',model,pos:{x,y:0}}]});
const record=(model,seed=1)=>({completed:true,plannedTurns:1,seed,model,layout:'split',condition:'neutral-readable',addresses:'observed',reach:'facts',effects:'v1',
 environment:{}, frames:[{snapshot:snapshot(model)},{snapshot:snapshot(model,1),moves:[{ok:true,type:'deposit',events:[{type:'move'}]}]}]});
test('only model label differs; deposits and changed tiles are counted separately',()=>{
 const m=matchup(record('a'),record('b'));
 assert.equal(m.a.depositTurns,1);
 assert.equal(m.a.moved,1);
 assert.equal(m.a.positionChangedTurns,1);
 assert.equal(m.a.visited,'{"A":2}');
 assert.throws(()=>matchup(record('a'),record('b',2)),/matched comparison/);
 assert.throws(()=>matchup(record('a'),{...record('b'),completed:false}),/full recordings/);
});
