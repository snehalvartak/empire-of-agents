import test from 'node:test';
import assert from 'node:assert/strict';
import { seedObjects, step, STARTING_VILLAGERS } from '../src/sim/world.ts';
import { carryObservation, nearbyObjects, observedAddressSchema, startingLocations } from './observation-addresses.mjs';

test('split spawn separates villages and preserves a navigable map',()=>{
 const cast=startingLocations(STARTING_VILLAGERS,'split');
 assert.equal(cast[0].territory,'forest');
 assert.equal(cast[1].territory,'valley');
 assert.ok(Math.max(Math.abs(cast[0].pos.x-cast[1].pos.x),Math.abs(cast[0].pos.y-cast[1].pos.y))>4);
 assert.deepEqual(startingLocations(STARTING_VILLAGERS,'together').map(a=>a.pos),STARTING_VILLAGERS.map(a=>a.pos));
 const old=cast[1].pos;
 const world={tick:1,nextId:1,objects:seedObjects(),civ:{age:1,wood:0,food:0,gold:0,stone:0},agents:cast.map((a,i)=>({...a,id:'a'+i,island:a.territory,inventory:[]}))};
 assert.equal(step(world,'a1',{type:'goto',data:{x:6,y:6}}).ok,true);
 assert.notDeepEqual(world.agents[1].pos,old);
});
test('grammar only supplies observed addresses, including objects not in reach',()=>{
 const schema={properties:{action:{properties:{type:{enum:['gather','wait','goto']},data:{type:'object',additionalProperties:true}}}}};
 const agent={pos:{x:20,y:3}},objects=[{id:'tree',pos:{x:20,y:3}},{id:'rock',pos:{x:24,y:3}},{id:'out',pos:{x:25,y:3}}];
 const constrained=observedAddressSchema(schema,nearbyObjects({objects},agent));
 assert.deepEqual(constrained.properties.action.properties.data.properties.object_id.enum,['rock','tree']);
 assert.deepEqual(constrained.properties.action.properties.type,schema.properties.action.properties.type);
 assert.equal(schema.properties.action.properties.data.properties,undefined);
});

test('runner rejects an unknown address rather than silently substituting an object',async()=>{
 const {mkdtempSync,writeFileSync,readFileSync,rmSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const {execFileSync}=await import('node:child_process');
 const dir=mkdtempSync(join(tmpdir(),'empire-address-'));
 try{
  const adapter=join(dir,'fake.mjs'), out=join(dir,'world.json');
  writeFileSync(adapter,`export function makeDecider(){return async ()=>JSON.stringify({thought:'I intend to gather',action:{type:'gather',data:{object_id:'not-on-the-map'}}})}`);
  execFileSync(process.execPath,['scripts/autonomy-run.mjs','--turns','2','--layout','split','--condition','neutral-readable','--addresses','observed','--adapter',adapter,'--out',out],{stdio:'pipe'});
  const run=JSON.parse(readFileSync(out,'utf8'));
  assert.equal(run.completed,true);
  for(const frame of run.frames.slice(1)){
   assert.equal(frame.action.data.object_id,'not-on-the-map');
   assert.equal(frame.moves[0].ok,false);
   assert.match(frame.moves[0].message,/No action was substituted/);
   assert.ok(frame.snapshot.agents.every(a=>a.inventory.length===0));
  }
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('the world permits local walking and wandering but rejects open water and occupied tiles',()=>{
 const cast=startingLocations(STARTING_VILLAGERS,'split');
 const world={tick:1,nextId:1,objects:seedObjects(),civ:{age:1,wood:0,food:0,gold:0,stone:0},agents:cast.map((a,i)=>({...a,id:'a'+i,island:a.territory,inventory:[]}))};
 const a=world.agents[0];
 assert.equal(step(world,a.id,{type:'move',data:{dx:1,dy:0}}).ok,true);
 const before=a.pos;
 assert.equal(step(world,a.id,{type:'wander',data:{}}).ok,true);
 assert.equal(Math.abs(a.pos.x-before.x)+Math.abs(a.pos.y-before.y),1);
 const onLand=a.pos;
 assert.match(step(world,a.id,{type:'goto',data:{x:16,y:1}}).message,/open water/);
 assert.equal(step(world,a.id,{type:'goto',data:{x:20,y:3}}).ok,false);
 assert.deepEqual(a.pos,onLand);
});

test('reach marks adjacent and diagonal objects without dropping farther objects',async()=>{
 const {annotateReach}=await import('./observation-addresses.mjs');
 const objects=[{id:'near',kind:'tree',x:4,y:4},{id:'far',kind:'berry_bush',x:5,y:3}];
 const visible=annotateReach(objects,{pos:{x:3,y:3}});
 assert.deepEqual(visible,[
   {...objects[0],within_reach:true},{...objects[1],within_reach:false}
 ]);
 assert.equal(objects[0].within_reach,undefined);
});

test('carry facts use exact deposit reach and disclose no unseen center address',()=>{
 const center={id:'center',kind:'town_center',pos:{x:5,y:5}};
 const world={ objects:[center] };
 const actor={pos:{x:4,y:4},inventory:['cube','wood']};
 const facts=a=>carryObservation(world,a,nearbyObjects(world,a));
 assert.deepEqual(facts(actor),{remaining_carry_slots:0,visible_town_center:{
  id:'center',x:5,y:5,manhattan_distance:2,within_deposit_reach:false,
 }});
 assert.deepEqual(facts({...actor,pos:{x:4,y:5},inventory:['cube']}),{remaining_carry_slots:1,visible_town_center:{
  id:'center',x:5,y:5,manhattan_distance:1,within_deposit_reach:true,
 }});
 assert.deepEqual(facts({pos:{x:10,y:5},inventory:[]}),{remaining_carry_slots:2});
});

test('runner adds only carry facts to the model observation when opted in',async()=>{
 const {mkdtempSync,writeFileSync,readFileSync,rmSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const {execFileSync}=await import('node:child_process');
 const dir=mkdtempSync(join(tmpdir(),'empire-carry-'));
 try{
  const adapter=join(dir,'fake.mjs');
  writeFileSync(adapter,`export function makeDecider(){return async (system,obs,turn,schema)=>{
   console.log(JSON.stringify({system,obs:JSON.parse(obs),turn,schema}));
   return JSON.stringify({thought:'Still here',action:{type:'wait',data:{}}});
  }}`);
  const run=(name,args)=>{
   const out=join(dir,name+'.json');
   const stdout=execFileSync(process.execPath,['scripts/autonomy-run.mjs','--turns','2','--layout','split',
    '--condition','neutral-readable','--addresses','observed','--reach','facts','--adapter',adapter,'--out',out,...args],
   {stdio:'pipe',encoding:'utf8'});
   return {requests:stdout.trim().split('\n').map(JSON.parse),replay:JSON.parse(readFileSync(out,'utf8'))};
  };
  const baseline=run('baseline',[]), intervention=run('carry',['--carry-facts']);
  assert.equal(baseline.replay.carryFacts,undefined);
  assert.equal(intervention.replay.carryFacts,true);
  assert.deepEqual(intervention.replay.frames,baseline.replay.frames);
  for (let i=0;i<2;i++) {
   const changed=intervention.requests[i];
   assert.equal(changed.obs.carry_facts.remaining_carry_slots,2);
   if(i===1) assert.equal(changed.obs.carry_facts.visible_town_center,undefined);
   delete changed.obs.carry_facts;
   assert.deepEqual(changed,baseline.requests[i]);
  }
 } finally { rmSync(dir,{recursive:true,force:true}); }
});
