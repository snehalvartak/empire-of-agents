import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

test('factual feedback changes only Bramble’s next model request, not the trace',t=>{
 const dir=mkdtempSync(join(tmpdir(),'island-sparse-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const adapter=join(dir,'adapter.mjs');
 writeFileSync(adapter,`export async function makeDecider(){
   return async (system,observation,turn,schema)=>{
     console.log(JSON.stringify({system,obs:JSON.parse(observation),schema}));
     return JSON.stringify({thought:'Fixture action',action:turn===2?{type:'gather_nearest',data:{}}:
        turn===4?{type:'move',data:{dx:-1,dy:0}}:{type:'wait',data:{}}});
   };
 }`);
 function run(name,extra){
  const out=join(dir,name+'.json');
  const stdout=execFileSync(process.execPath,['scripts/autonomy-run.mjs','--adapter',adapter,'--out',out,
    '--layout','split','--condition','neutral-readable','--addresses','observed','--reach','facts',
    '--minimal-interface','--bramble-sparse-opening','--turns','4',...extra],{encoding:'utf8'});
  return {trace:JSON.parse(readFileSync(out,'utf8')),requests:stdout.trim().split('\n').map(s=>JSON.parse(s))};
 }
 const base=run('base',[]), factual=run('factual',['--bramble-factual-gather-feedback']);
 assert.equal(base.trace.feedbackVariant,undefined);
 assert.equal(factual.trace.feedbackVariant,'bramble-factual-gather-v1');
 assert.deepEqual(factual.trace.frames,base.trace.frames);
 assert.deepEqual(factual.requests.slice(0,3),base.requests.slice(0,3));
 const expected=structuredClone(base.requests[3]);
 assert.deepEqual(expected.obs.recent,[{label:'gather_nearest',result:"Nothing can be gathered within arm's reach. March toward a resource first (goto)."}]);
 expected.obs.recent[0].result="Nothing can be gathered within arm's reach.";
 assert.deepEqual(factual.requests[3],expected);
 assert.match(factual.trace.frames[2].moves[0].message,/March toward/);
});
