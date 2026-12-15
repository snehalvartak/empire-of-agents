import { applyActionExperience, refreshActorTerritory } from '../src/sim/action-effects.ts';
import { applyBondDelta, bondExchange } from '../src/sim/bonds.ts';

export function applyHeadlessResult(world, actor, action, result) {
  refreshActorTerritory(actor);
  applyActionExperience(actor, action, result.ok);
  const exchange=bondExchange(result);
  const other=exchange && world.agents.find(x=>x.id===exchange.withId);
  if (!other) return;
  const asMap=(a)=>new Map((a.relationships??[]).map(r=>[r.withName,{...r}]));
  const left=asMap(actor),right=asMap(other);
  applyBondDelta(left,right,actor,other,exchange.delta,exchange.lastMessage);
  actor.relationships=[...left.values()].sort((a,b)=>b.strength-a.strength);
  other.relationships=[...right.values()].sort((a,b)=>b.strength-a.strength);
}
