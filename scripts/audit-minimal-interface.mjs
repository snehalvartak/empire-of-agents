import { readFileSync } from 'node:fs';

export function compareExploration(baseline, minimal) {
  const matching=['seed','model','condition','layout','addresses','reach','carryFacts','effects','environmentRandom','plannedTurns'];
  if (baseline.promptInterface || minimal.promptInterface!=='minimal-v1' ||
      matching.some(k=>baseline[k]!==minimal[k]) ||
      JSON.stringify(baseline.frames[0]?.snapshot)!==JSON.stringify(minimal.frames[0]?.snapshot))
    throw Error('Expected matched standard/minimal-v1 pair from the same opening.');
  const matchedTurns=Math.min(baseline.frames.length,minimal.frames.length)-1;
  if(matchedTurns<1) throw Error('No paired turns.');
  const movement=new Set(['move','goto','wander']);
  const loc=p=>p.x+','+p.y;
  const score=trace=>{
    const frames=trace.frames.slice(0,matchedTurns+1);
    const villagers=frames[0].snapshot.agents.map(opening=>{
      let last=loc(opening.pos), movementRequests=0, movementNoops=0, positionChangeTurns=0, revisits=0;
      const seen=new Set([last]), territories=new Set([opening.island].filter(Boolean));
      for(const frame of frames.slice(1)){
        const a=frame.snapshot.agents.find(a=>a.id===opening.id), end=loc(a.pos);
        if(frame.actor===opening.name&&movement.has(frame.action?.type)){
          movementRequests++;
          if(end===last) movementNoops++;
        }
        if(end!==last){
          positionChangeTurns++;
          if(seen.has(end)) revisits++;
          seen.add(end);
        }
        if(a.island) territories.add(a.island);
        last=end;
      }
      return {name:opening.name,movementRequests,movementNoops,positionChangeTurns,
        distinctRecordedPositions:seen.size,newRecordedPositions:seen.size-1,
        visitsToPreviouslyRecordedEndpoint:revisits,newEndpointTerritories:[...territories].filter(t=>t!==opening.island)};
    });
    const actions={};
    for(const frame of frames.slice(1)){
      const action=frame.action?.type??'invalid';
      actions[action]=(actions[action]??0)+1;
    }
    return {recordedTurns:trace.frames.length-1,completed:trace.completed,
      actorsWithPositionChange:villagers.filter(v=>v.positionChangeTurns>0).length,villagers,actions};
  };
  return {seed:baseline.seed,matchedTurns,baseline:score(baseline),minimal:score(minimal)};
}

if(process.argv.length!==4) throw Error('Usage: node scripts/audit-minimal-interface.mjs BASELINE.json MINIMAL.json');
const [baseline,minimal]=process.argv.slice(2).map(f=>JSON.parse(readFileSync(f,'utf8')));
console.log(JSON.stringify(compareExploration(baseline,minimal),null,2));
