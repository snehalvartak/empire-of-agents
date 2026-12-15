import { objectWithinReach, territoryAt } from '../src/sim/world.ts';

/** The separated start changes only Bramble's spawn. Both still use the same world and rules. */
export function startingLocations(cast, layout) {
  return cast.map((v, i) => {
    const pos = layout==='split' && i===1 ? {x:20,y:3} : {...v.pos};
    const territory = territoryAt(pos);
    if (!territory) throw Error('A test spawn must be on land.');
    return {...v,pos,territory};
  });
}

export function nearbyObjects(world,agent) {
  return world.objects.filter(o=>Math.max(Math.abs(o.pos.x-agent.pos.x),Math.abs(o.pos.y-agent.pos.y))<=4);
}

/** A grammar constraint on an address, not an action recommendation. No kind/reach filtering. */
export function observedAddressSchema(schema,objects) {
  const result=structuredClone(schema);
  const ids=[...new Set(objects.map(o=>o.id))].sort();
  result.properties.action.properties.data.properties={
    object_id:ids.length ? {type:'string',enum:ids} : {type:'null'},
  };
  return result;
}

/** State only: no sorting, filtering, or estimate of whether the action itself is valid. */
export function annotateReach(objects, actor) {
  return objects.map(o=>({...o, within_reach:objectWithinReach(actor.pos,{x:o.x,y:o.y})}));
}

/** Carry and location facts only. Distance counts tiles by axis, not a land path. */
export function carryObservation(world, actor, visibleObjects) {
  const center = world.objects.find(o => o.kind === 'town_center');
  const facts = { remaining_carry_slots: Math.max(0, 2 - actor.inventory.length) };
  if (center && visibleObjects.some(o => o.id === center.id)) {
    const distance = Math.abs(actor.pos.x - center.pos.x) + Math.abs(actor.pos.y - center.pos.y);
    facts.visible_town_center = {
      id: center.id, x: center.pos.x, y: center.pos.y,
      manhattan_distance: distance, within_deposit_reach: distance <= 1,
    };
  }
  return facts;
}
