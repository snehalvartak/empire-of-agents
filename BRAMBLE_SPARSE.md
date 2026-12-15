# Bramble: no initially visible objects

The reachable-gold contrast kept an object field in view. Here the opt-in
`--bramble-sparse-opening` omits all 16 objects in Bramble's ordinary
four-tile Chebyshev viewing radius at the split spawn. These objects are
four gold mines, three trees, two shrubs, three flowers, three sheep and
one deer. The rest of the opening is identical: spawns, terrain, roads,
Town Center, clocks and saved ID counter. No objects are removed from
Alder's initial view. Ground paths do not use ordinary objects as blockers.

Bramble still sees his position and the existing world facts, including
global Town Center coordinates. Only the local object list starts empty.
The normal observed-address schema naturally offers no string object IDs
on that turn; it keeps the same action types and does not supply invented
addresses. Non-addressed actions such as move, goto, wander, wait and
gather_nearest remain selectable. No orientation hint or forced choice is added.
Omitting the objects also changes future resource availability, so the
first decision is the cleanest read. It is not an empty map or a clean
measure of trait-level curiosity.

Use the same 24-turn seed-42 minimal-interface control as
[BRAMBLE_OPENING.md](BRAMBLE_OPENING.md). For a matched variant add
`--bramble-sparse-opening` **instead of** `--bramble-gold-out-of-reach`.
Keep the same node, model, environment, flags and seed, with fresh
checkpoint and output paths. Compare only the common recorded prefix.

```sh
node --test scripts/bramble-sparse-opening.test.mjs scripts/bramble-resource-reach.test.mjs scripts/minimal-interface.test.mjs scripts/autonomy-resume.test.mjs
node scripts/audit-bramble-opening.mjs CONTROL.json SPARSE.json
```

The audit verifies that the first snapshot differs only in the expected
object list. It separates Bramble's first choice, before his own action
feedback, from the next three decisions. No local-model result is included.
