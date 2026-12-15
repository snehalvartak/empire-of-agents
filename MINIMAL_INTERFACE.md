# Minimal interface: prompt-only comparison

The existing neutral prompt assigns no goal but front-loads resource, stockpile,
building and age rules. A model might treat these conspicuous mechanics as an
implicit progression, or it might gather because resources are nearby and useful
regardless. The opt-in `--minimal-interface` removes the three upfront world-rule,
build-cost and age-cost lines. It retains the neutral one-action JSON contract,
the same mechanical argument formats for all actions and the existing object-ID
field explanation. There is no curiosity persona, demonstration, substitute
action or changed permission. State observations and feedback still expose
economy information. This does not recreate Eko's world, prompts or time budget.

Use the same checkpointed CPU setup as [CARRY_REPLICATION.md](CARRY_REPLICATION.md).
Pair a 24-turn no-carry baseline with a new run that adds only
`--minimal-interface` and fresh output/checkpoint names. Keep the same seed,
model, weights, effects version, starting snapshot, observed addresses and
reach facts. The branch does not modify previous traces. First run:

```sh
node --test scripts/minimal-interface.test.mjs
node scripts/audit-minimal-interface.mjs BASELINE.json MINIMAL.json
```

The score counts **recorded end-of-turn positions**, including the spawn in the
distinct count. It does not count intermediate path tiles or infer exploration
intent. It separates movement requests, requests that did not change position,
moves to a previously recorded endpoint, individuals who changed position,
and endpoint territories entered. Action counts include gathering attempts and
failures; the browser replay remains the source for turn outcomes. Incomplete
runs are compared only over their matching recorded prefix.

A second, independent contrast could change only the Town Center's distance
from a villager's unchanged spawn. That tests travel/access rather than prompt
framing. Don't combine these changes in the same comparison. No new model
result is included with this implementation.
