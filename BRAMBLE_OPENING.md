# Bramble: visible gold outside arm's reach

Run this after the prompt-only comparison, not combined with a new prompt.
The model receives normal alternating turns and never chooses when to act.
Each valid wait, failed attempt or movement still consumes its assigned turn.

This opt-in opening moves only `res_62`, a gold mine, from (19,2) to the
vacant Golden Valley tile (18,3). Bramble still spawns at (20,3), can see
the mine, and sees the same address choices. The geography and mechanics
are unchanged; one object occupies a different tile. The relocation takes
Bramble's only initially gatherable object from Chebyshev reach 1 to 2.
A non-gatherable shrub may still be within reach. A single west move is
enough to make the relocated mine gatherable. No new objective, revised
prompt text, companion behavior, or added action permission is used.

Test the executable runner with the fixed adapter:

```sh
node --test scripts/bramble-resource-reach.test.mjs scripts/minimal-interface.test.mjs scripts/autonomy-resume.test.mjs
```

For the matched local-model run, use the same GGUF weights and runtime as
the seed-42 minimal-interface control. Set the adapter environment as in
[CHECKPOINTS.md](CHECKPOINTS.md). Start with fresh checkpoint and replay
paths. The existing minimal-interface control lacks only the new flag
and its output location changes. Do not use the carry-facts recording as
the comparator.

```sh
node scripts/autonomy-run.mjs --adapter ./local-gguf-adapter.mjs \
  --model Qwen2.5-3B-Instruct-Q4_K_M --turns 24 --seed 42 \
  --condition neutral-readable --layout split --addresses observed --reach facts \
  --minimal-interface --bramble-gold-out-of-reach \
  --checkpoint ../empire-seed42/bramble-no-adjacent-gold.chk \
  --out ../empire-seed42/bramble-no-adjacent-gold.json
node scripts/audit-bramble-opening.mjs CONTROL.json ../empire-seed42/bramble-no-adjacent-gold.json
```

Report Bramble's first choice separately, before any of his own action
feedback, and his next three decisions over the common recorded prefix.
Compare choices and engine outcomes, position changes and distinct
turn-end endpoints, not unrecorded path tiles. The two traces can diverge
after their first actions. When a gather fails the normal engine feedback
can suggest movement; later movement is not proof of spontaneous curiosity.
No experimental results are included in this branch documentation.
