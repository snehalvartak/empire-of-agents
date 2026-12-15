import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { STARTING_VILLAGERS, nextIdFor, seedObjects, step } from '../src/sim/world.ts';
import { startingLocations } from './observation-addresses.mjs';
import { applyHeadlessResult } from './headless-effects.mjs';

function setup(layout) {
  const objects=seedObjects();
  const w={tick:1,objects,nextId:nextIdFor(objects),civ:{wood:0,stone:0,food:0,gold:0,age:1},
    agents:startingLocations(STARTING_VILLAGERS,layout).map((a,i)=>({...a,id:'villager'+i,island:a.territory,inventory:[]}))};
  return [w,...w.agents];
}
function execute(w,a,action){
  const result=step(w,a.id,action);
  applyHeadlessResult(w,a,action,result);
  return result;
}

test('travel records the reached territory; accepted training earns shared XP and levels',()=>{
  const [w,a,b]=setup('split');
  assert.equal(execute(w,b,{type:'goto',data:{x:6,y:6}}).ok,true);
  assert.equal(b.island,'forest');
  assert.equal(execute(w,b,{type:'goto',data:{x:16,y:1}}).ok,false);
  assert.equal(b.island,'forest');
  for(let i=0;i<2;i++)assert.equal(execute(w,b,{type:'train',data:{ability:'harvest'}}).ok,true);
  assert.deepEqual(b.traits.harvest,{level:2,xp:0});
  assert.equal(a.traits,undefined);
});

test('real chat plus gift updates both sides; failed exchange changes neither',()=>{
  const [w,a,b]=setup('together');
  assert.equal(execute(w,a,{type:'chat',data:{agent_id:b.id,message:'Hello there'}}).ok,true);
  assert.equal(b.inbox[0].message,'Hello there');
  a.inventory.push('wood');
  assert.equal(execute(w,a,{type:'gift',data:{agent_id:b.id,item:'wood'}}).ok,true);
  assert.deepEqual(b.inventory,['wood']);
  assert.deepEqual([a.relationships[0].strength,b.relationships[0].strength],[3,3]);
  assert.equal(execute(w,a,{type:'gift',data:{agent_id:b.id,item:'wood'}}).ok,false);
  assert.deepEqual([a.relationships[0].strength,b.relationships[0].strength],[3,3]);
});

test('replaying genuine recorded decisions preserves outcomes and adds previously missing skill state',()=>{
  const dir=mkdtempSync(join(tmpdir(),'empire-effects-'));
  try{
    const prior=resolve('public/experiments/split-observed.json');
    const original=JSON.parse(readFileSync(prior,'utf8')), adapter=join(dir,'replay.mjs'), out=join(dir,'replayed.json');
    writeFileSync(adapter,`import {readFileSync} from 'node:fs'; export function makeDecider(){const r=JSON.parse(readFileSync(${JSON.stringify(prior)},'utf8'));return async (_s,_o,n)=>r.frames[n].raw;}`);
    execFileSync(process.execPath,['scripts/autonomy-run.mjs','--turns','10','--layout','split','--condition','neutral-readable','--addresses','observed','--model',original.model,'--adapter',adapter,'--out',out],{stdio:'pipe'});
    const replay=JSON.parse(readFileSync(out,'utf8'));
    assert.deepEqual(replay.frames.map(f=>f.line),original.frames.map(f=>f.line));
    const trained=replay.frames.find(f=>f.actor==='Bramble'&&f.action?.type==='train');
    assert.ok(trained);
    assert.equal(trained.snapshot.agents.find(a=>a.name==='Bramble').traits[trained.action.data.ability].xp,2);
    assert.equal(replay.effects,'shared-xp-territory-bonds-v1');
  }finally{rmSync(dir,{recursive:true,force:true});}
});
