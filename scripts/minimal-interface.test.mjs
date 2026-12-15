import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { ACTION_DEFS } from '../src/sim/actions.ts';

test('minimal interface removes only upfront framing with a fixed model adapter', t => {
  const dir=mkdtempSync(join(tmpdir(),'island-interface-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const adapter=join(dir,'adapter.mjs');
  writeFileSync(adapter,`export async function makeDecider() {
    return async (system,observation,turn,schema)=>{
      console.log(JSON.stringify({system,observation,turn,schema}));
      return JSON.stringify({thought:'Stand still',action:{type:'wait',data:{}}});
    };
  }`);
  function run(name,opts){
    const out=join(dir,name+'.json');
    const output=execFileSync(process.execPath,['scripts/autonomy-run.mjs','--adapter',adapter,'--out',out,
      '--condition','neutral-readable','--addresses','observed','--reach','facts','--layout','split','--turns','2',...opts],
      {encoding:'utf8'});
    return {requests:output.trim().split('\n').map(line=>JSON.parse(line)),replay:JSON.parse(readFileSync(out,'utf8'))};
  }
  const baseline=run('base',[]), minimal=run('minimal',['--minimal-interface']);
  assert.equal(baseline.replay.promptInterface,undefined);
  assert.equal(minimal.replay.promptInterface,'minimal-v1');
  assert.deepEqual(minimal.replay.frames,baseline.replay.frames);
  for (const [i,request] of minimal.requests.entries()){
    const original=baseline.requests[i];
    const remove=/^(Coordinates are grid tiles\.|Building costs \(|Age costs \()/;
    assert.equal(original.system.split('\n').filter(line=>remove.test(line)).length,3);
    assert.equal(request.system,original.system.split('\n').filter(line=>!remove.test(line)).join('\n'));
    for(const {catalog} of Object.values(ACTION_DEFS))
      assert.ok(request.system.includes(catalog.split(/\s\s+/)[0]));
    assert.deepEqual({...request,system:original.system},original);
  }
});
