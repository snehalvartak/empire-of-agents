import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

if(process.argv.length!==4) throw Error('Usage: node scripts/audit-bramble-opening.mjs CONTROL.json NO-ADJACENT-GOLD.json');
const [control,variant]=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f,'utf8')));
const matching=['seed','model','condition','layout','addresses','reach','carryFacts','promptInterface','effects','environmentRandom','plannedTurns'];
const opening=structuredClone(variant.frames[0]?.snapshot);
const gold=opening?.objects.find(o=>o.id==='res_62'&&o.kind==='gold_mine');
if(!gold||gold.pos.x!==18||gold.pos.y!==3||control.openingVariant||
 variant.openingVariant!=='bramble-gold-out-of-reach-v1'||matching.some(k=>control[k]!==variant[k]))
 throw Error('Expected matched control and Bramble opening variant.');
gold.pos={x:19,y:2};
if(!isDeepStrictEqual(opening,control.frames[0]?.snapshot)) throw Error('Opening snapshots differ in more than gold placement.');
const matchedTurns=Math.min(control.frames.length,variant.frames.length)-1;
function select(trace){
 const before=trace.frames[0].snapshot.agents.find(a=>a.name==='Bramble');
 if(!before) throw Error('Bramble missing.');
 const endpoints=new Set([before.pos.x+','+before.pos.y]);
 const samples=[];
 for(let i=1;i<=matchedTurns&&samples.length<4;i++){
  const frame=trace.frames[i];
  if(frame.actor!=='Bramble')continue;
  const here=frame.snapshot.agents.find(a=>a.id===before.id).pos;
  const prev=trace.frames[i-1].snapshot.agents.find(a=>a.id===before.id).pos;
  const key=here.x+','+here.y;
  samples.push({turn:i,personalTurn:samples.length+1,action:frame.action?.type??'invalid',
   outcomes:frame.moves.map(m=>({type:m.type,ok:m.ok,message:m.message})),
   positionChanged:here.x!==prev.x||here.y!==prev.y,newEndpoint:!endpoints.has(key),endpoint:here});
  endpoints.add(key);
 }
 return {firstDecisionBeforeOwnFeedback:samples[0]??null,
  nextThreeDecisions:samples.slice(1),distinctEndpointsIncludingSpawn:endpoints.size};
}
const out={seed:control.seed,matchedTurns,baseline:select(control),variant:select(variant)};
if(!out.baseline.firstDecisionBeforeOwnFeedback||!out.variant.firstDecisionBeforeOwnFeedback) throw Error('No paired Bramble turns.');
console.log(JSON.stringify(out,null,2));
