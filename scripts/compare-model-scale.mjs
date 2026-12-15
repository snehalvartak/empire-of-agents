import { readFileSync } from 'node:fs';
import { summarizeRun } from './resource-references.mjs';

export function matchup(a,b) {
  const config = r=>[r.condition,r.layout,r.addresses,r.reach,r.effects,r.seed,r.plannedTurns];
  const opening = r=>{
    const s=structuredClone(r.frames[0].snapshot);
    for(const actor of s.agents) delete actor.model;
    return JSON.stringify(s);
  };
  if(!a.completed || !b.completed || a.frames.length!==a.plannedTurns+1 || b.frames.length!==b.plannedTurns+1) throw Error('The full recordings are required.');
  if (a.model===b.model || JSON.stringify(config(a))!==JSON.stringify(config(b)) || opening(a)!==opening(b) || JSON.stringify(a.environment)!==JSON.stringify(b.environment)) {
    throw Error('A matched comparison requires two model labels and identical condition, seed, world and turn budget.');
  }
  return Object.fromEntries([a,b].map(r=>{
    const turns=r.frames.slice(1);
    const positionChangedTurns=turns.filter((f,i)=>f.snapshot.agents.some(a=>{
      const before=r.frames[i].snapshot.agents.find(b=>b.id===a.id);
      return before&&(a.pos.x!==before.pos.x||a.pos.y!==before.pos.y);
    })).length;
    const depositTurns=turns.filter(f=>f.moves?.some(m=>m.ok&&m.type==='deposit')).length;
    const visited=Object.fromEntries(r.frames[0].snapshot.agents.map(a=>[a.name,new Set(r.frames.map(f=>{
      const {x,y}=f.snapshot.agents.find(v=>v.id===a.id).pos;return x+':'+y;
    })).size]));
    return [r.model,{...summarizeRun(r.frames,r.plannedTurns),positionChangedTurns,depositTurns,visited:JSON.stringify(visited)}];
  }));
}

if (process.argv[1] && new URL(import.meta.url).pathname===process.argv[1]) {
  const paths=process.argv.slice(2);
  if(paths.length!==2) throw Error('Provide two complete model-run JSON paths.');
  console.table(matchup(...paths.map(x=>JSON.parse(readFileSync(x,'utf8')))));
}
