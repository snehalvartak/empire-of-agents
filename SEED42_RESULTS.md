# Founding Island: seed 42 paired observations

All three recordings are complete 24-turn runs on local Qwen2.5 3B Instruct Q4_K_M, with split spawns, observed IDs, reach facts and seeded simulation randomness. No assigned goal, action substitutions or movement scripts. They share the exact opening snapshot. Each contrast modifies one condition from the same baseline; do not compare the two variants as if they differed by only one factor.

## Does a less economy-focused opening prompt lead to more exploration?

Removing the three introductory mechanics/cost lines did not produce more movement in seed 42. The same world, state observations, action formats and engine feedback still applied.

| Prompt | Villagers changing position | Position-change turns | New recorded stops, Alder + Bramble | Gathering attempts |
| --- | ---: | ---: | ---: | ---: |
| Original | 2 | 7 | 4 + 1 | 15 |
| Less economic framing | 0 | 0 | 0 + 0 | 20 |

The first ten turns already showed the same direction: original 2 new stops versus minimal 0. The shorter prompt picked gather_nearest 18 times, but also tested pick-up and briefly tried to advance the age. A new stop is an end-of-turn tile not previously recorded for that agent. We did not count tiles crossed mid-path or label any movement as human-like curiosity. Neither condition visited a different named territory. This is one seed and one model, not a general effect.

## Did adding capacity and deposit-distance facts repeat the seed-17 result?

Seed 42's ordinary prompt had zero deposit requests. The carry-facts version requested deposit twice; both were rejected because Alder was not close enough. The first 21 turns after a cloud interruption were verified identical to their saved pre-restart prefix. The last three turns resumed from that private checkpoint. Seed 17 had no requests in either arm. Both seeds and both carry conditions had zero successful deposits. The seed-42 carry variant did not increase movement: 3 position-change turns vs. 7 in its baseline.

## Reproduce or inspect

- [Baseline](public/experiments/seed42-baseline.json) · [Carry facts](public/experiments/seed42-carry.json) · [Shorter prompt](public/experiments/seed42-minimal.json)
- [Carry replication audit](CARRY_REPLICATION.md) · [Prompt comparison audit](MINIMAL_INTERFACE.md)
- The next independent test moves the only immediately gatherable gold out of Bramble's reach without removing it from view. It does not change the prompt or move the Town Center.
