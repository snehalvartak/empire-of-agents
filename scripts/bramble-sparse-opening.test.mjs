import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

test('sparse opening omits only locally visible objects and leaves walking usable',t=>{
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
    '--minimal-interface','--turns','4',...extra],{encoding:'utf8'});
  return {trace:JSON.parse(readFileSync(out,'utf8')),requests:stdout.trim().split('\n').map(s=>JSON.parse(s))};
 }
 const base=run('base',[]), sparse=run('sparse',['--bramble-sparse-opening']);
 const a=structuredClone(base.trace.frames[0].snapshot), b=sparse.trace.frames[0].snapshot;
 const blocked=new Set(base.requests[1].obs.nearby.map(o=>o.id));
 assert.equal(blocked.size,16);
 a.objects=a.objects.filter(o=>!blocked.has(o.id));
 assert.deepEqual(b,a);
 assert.deepEqual(base.trace.environment,sparse.trace.environment);
 assert.deepEqual(base.requests[0],sparse.requests[0]);
 const c=base.requests[1], s=sparse.requests[1];
 assert.deepEqual(s.obs.nearby,[]);
 const schema=structuredClone(c.schema);
 const property=schema.properties.action.properties.data.properties;
 assert.deepEqual(property.object_id.enum,[...blocked].sort());
 property.object_id={type:'null'};
 assert.deepEqual(s.schema,schema);
 assert.equal(s.system,c.system);
 assert.deepEqual({...c.obs,nearby:[]},s.obs);
 assert.equal(base.trace.frames[2].moves[0].ok,true);
 assert.match(sparse.trace.frames[2].moves[0].message,/Nothing can be gathered within arm.s reach/);
 assert.equal(base.trace.frames[4].moves[0].ok,true);
 assert.equal(sparse.trace.frames[4].moves[0].ok,true);
 assert.deepEqual(sparse.trace.frames[4].snapshot.agents[1].pos,base.trace.frames[4].snapshot.agents[1].pos);
 assert.equal(sparse.trace.openingVariant,'bramble-no-visible-objects-v1');
});
