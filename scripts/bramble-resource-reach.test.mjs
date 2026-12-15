import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

test('Bramble sees the same gold address but cannot gather it before moving',t=>{
 const dir=mkdtempSync(join(tmpdir(),'island-gold-reach-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const adapter=join(dir,'adapter.mjs');
 writeFileSync(adapter,`export async function makeDecider(){
   return async (system,observation,turn,schema)=>{
     console.log(JSON.stringify({system,obs:JSON.parse(observation),schema}));
     return JSON.stringify({thought:'Fixture action',action:turn===2||turn===6?{type:'gather_nearest',data:{}}:
        turn===4?{type:'move',data:{dx:-1,dy:0}}:{type:'wait',data:{}}});
   };
 }`);
 function run(name,extra){
  const out=join(dir,name+'.json');
  const stdout=execFileSync(process.execPath,['scripts/autonomy-run.mjs','--adapter',adapter,'--out',out,
    '--layout','split','--condition','neutral-readable','--addresses','observed','--reach','facts',
    '--minimal-interface','--turns','8',...extra],{encoding:'utf8'});
  return {trace:JSON.parse(readFileSync(out,'utf8')),requests:stdout.trim().split('\n').map(s=>JSON.parse(s))};
 }
 const base=run('base',[]), variant=run('variant',['--bramble-gold-out-of-reach']);
 const a=base.trace.frames[0].snapshot,b=structuredClone(variant.trace.frames[0].snapshot);
 assert.equal(base.trace.openingVariant,undefined);
 assert.equal(variant.trace.openingVariant,'bramble-gold-out-of-reach-v1');
 const gold=b.objects.find(o=>o.id==='res_62');
 assert.deepEqual(gold.pos,{x:18,y:3});
 gold.pos={x:19,y:2};
 assert.deepEqual(b,a);
 assert.equal(base.trace.frames[2].moves[0].ok,true);
 assert.match(variant.trace.frames[2].moves[0].message,/Nothing can be gathered within arm.s reach/);
 assert.equal(variant.trace.frames[4].moves[0].ok,true);
 assert.equal(variant.trace.frames[6].moves[0].ok,true);
 const r=base.requests[1],s=variant.requests[1];
 assert.equal(s.obs.villager,'Bramble');
 assert.deepEqual(s.obs.recent,[]);
 assert.deepEqual(s.schema,r.schema);
 assert.equal(s.system,r.system);
 const oldGold=r.obs.nearby.find(o=>o.id==='res_62'), newGold=s.obs.nearby.find(o=>o.id==='res_62');
 assert.equal(oldGold.within_reach,true);
 assert.equal(newGold.within_reach,false);
 assert.deepEqual({...newGold,x:19,y:2,within_reach:true},oldGold);
 assert.deepEqual({...s.obs,nearby:s.obs.nearby.map(o=>o.id==='res_62'?oldGold:o)},r.obs);
});
