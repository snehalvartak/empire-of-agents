/** Label the same information without recommending any object or action. */
export function presentNearby(objects, readable) {
  return objects.map(o => readable
    ? {id:o.id, kind:o.kind, x:o.pos.x, y:o.pos.y}
    : [o.kind,o.id,o.pos.x,o.pos.y]);
}

export function summarizeRun(frames, limit) {
  const turns = frames.slice(1,limit+1);
  let accepted=0, unknownObject=0, rejected=0, invalid=0, moved=0, outOfReach=0;
  for (const f of turns) {
    if (f.invalid) invalid++;
    const moves=f.moves;
    if (moves.length && moves.every(m=>m.ok)) accepted++;
    if (moves.some(m=>!m.ok)) rejected++;
    if (moves.some(m=>!m.ok && /no resource with that id|object address not in/i.test(m.message))) unknownObject++;
    if (moves.some(m=>!m.ok && ['gather','gather_nearest','pick_up'].includes(m.type) && /beyond arm.s reach|march onto or beside it first|nothing can be gathered within arm.s reach/i.test(m.message))) outOfReach++;
    if (moves.some(m=>m.ok && m.events.some(e=>e.type==='move'))) moved++;
  }
  return {turns:turns.length,accepted,rejected,invalid,unknownObject,outOfReach,moved,
    finalAge:turns[turns.length-1]?.snapshot.civ.age??frames[0].snapshot.civ.age};
}
