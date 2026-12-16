import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
if(process.argv.length!==4) throw Error('Usage: node scripts/audit-bramble-factual-feedback.mjs SPARSE.json FACTUAL.json');
const [sparse,factual]=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f,'utf8')));
const match=['seed','model','condition','layout','addresses','reach','carryFacts','promptInterface','effects','environmentRandom','plannedTurns','openingVariant'];
if(match.some(k=>sparse[k]!==factual[k])||sparse.openingVariant!=='bramble-no-visible-objects-v1'||
    sparse.feedbackVariant||factual.feedbackVariant!=='bramble-factual-gather-v1'||
    !isDeepStrictEqual(sparse.frames[0]?.snapshot,factual.frames[0]?.snapshot)) throw Error('Unmatched sparse pair.');
const common=Math.min(sparse.frames.length,factual.frames.length)-1;
const score=run=>{
 const frames=run.frames.slice(0,common+1), actor=frames[0].snapshot.agents.find(a=>a.name==='Bramble');
 const at=f=>f.snapshot.agents.find(a=>a.id===actor.id).pos;
 const same=(a,b)=>a.x===b.x&&a.y===b.y;
 const entries=[];
 for(let turn=1;turn<frames.length;turn++){
  const f=frames[turn];if(f.actor!==actor.name)continue;
  entries.push({turn,choice:f.action,position:at(f),moved:!same(at(f),at(frames[turn-1])),
    noNearbyGatherable:f.moves.some(m=>!m.ok&&m.message==="Nothing can be gathered within arm's reach. March toward a resource first (goto).")});
 }
 if(!entries.length)throw Error('No paired Bramble turns');
 const failIndex=entries.findIndex(e=>e.noNearbyGatherable);
 return {completed:run.completed,recordedTurns:run.frames.length-1, first:entries[0],
  firstMatchingFailure:entries[failIndex]??null,firstTurnAfterMatchingFailure:failIndex<0?null:entries[failIndex+1]??null,
  firstMovement:entries.find(e=>e.moved)??null,newEndpoints:new Set(entries.map(e=>e.position.x+','+e.position.y)
   .filter(p=>p!==actor.pos.x+','+actor.pos.y)).size,entries};
};
console.log(JSON.stringify({seed:sparse.seed,comparedTurns:common,standard:score(sparse),factual:score(factual)},null,2));
