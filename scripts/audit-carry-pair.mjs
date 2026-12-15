import { readFileSync } from 'node:fs';
export function auditPair(baseline, carry) {
  const fail = reason => { throw Error('Unmatched runs: '+reason); };
  for (const k of ['seed','model','condition','layout','addresses','reach','effects','environmentRandom','plannedTurns']) if (baseline[k] !== carry[k]) fail(k);
  if (baseline.carryFacts || carry.carryFacts !== true) fail('baseline/carry labels');
  if (JSON.stringify(baseline.frames[0]?.snapshot) !== JSON.stringify(carry.frames[0]?.snapshot)) fail('opening snapshot');
  const matchedTurns = Math.min(baseline.frames.length,carry.frames.length)-1;
  if (matchedTurns < 1) fail('no paired turns');
  const summarize = trace => {
    const agents = trace.frames[0].snapshot.agents;
    const turns = trace.frames.slice(1, matchedTurns + 1);
    return {
      recordedTurns:trace.frames.length-1, completed:trace.completed,
      depositRequests:turns.filter(f=>f.action?.type==='deposit').length,
      acceptedDeposits:turns.filter(f=>f.moves.some(m=>m.ok&&m.type==='deposit')).length,
      villagers:agents.map((agent,index)=>{
        const own = turns.filter(f=>f.actor===agent.name);
        const states = [trace.frames[0],...turns].map(({snapshot})=>{
          const position=snapshot.agents.find(a=>a.id===agent.id).pos;
          const tc=snapshot.objects.find(o=>o.kind==='town_center')?.pos;
          return {position,distance:tc?Math.abs(position.x-tc.x)+Math.abs(position.y-tc.y):Infinity};
        });
        const nearest = Math.min(...states.map(s=>s.distance));
        return {name:agent.name, startsWithinDepositReach:states[0].distance<=1,
          nearestTownCenter: Number.isFinite(nearest)?nearest:null,
          movementTurns:states.slice(1).filter((s,i)=>s.position.x!==states[i].position.x||s.position.y!==states[i].position.y).length,
          fullInventoryRejections:own.filter(f=>f.moves.some(m=>!m.ok&&m.message.includes('carrying enough'))).length,
        };
      })
    };
  };
  return {seed:baseline.seed,matchedTurns,baseline:summarize(baseline),carry:summarize(carry)};
}

if (process.argv.length !== 4) throw Error('Usage: node scripts/audit-carry-pair.mjs BASELINE.json CARRY.json');
const [baseline,carry] = process.argv.slice(2).map(f=>JSON.parse(readFileSync(f,'utf8')));
console.log(JSON.stringify(auditPair(baseline,carry),null,2));
