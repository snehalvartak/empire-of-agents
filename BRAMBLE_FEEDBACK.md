# Sparse opening: test one feedback hint

Repeat the completed seed-42 sparse run from [BRAMBLE_SPARSE.md](BRAMBLE_SPARSE.md).
Add only `--bramble-factual-gather-feedback`, with new output/checkpoint
paths. Keep `--bramble-sparse-opening --minimal-interface`. The experimental
arm projects one exact `gather_nearest` failure line differently in Bramble's
model observation. It keeps “Nothing can be gathered within arm's reach.”
and removes “March toward a resource first (goto).” It does not remove the
underlying failure, rewrite the archived transcript, or alter other advice,
Alder's observation, world, action schema or scheduler.

```sh
node --test scripts/bramble-factual-feedback.test.mjs scripts/bramble-sparse-opening.test.mjs
node scripts/audit-bramble-factual-feedback.mjs SPARSE.json FACTUAL.json
```

Compare Bramble's first action, next action after the first matching failure,
first movement and new turn-end positions over the common recorded prefix.
A first-action difference happens before exposure to this treatment and
cannot be attributed to it. If the relevant failure never occurs, there is
no treatment exposure. This tests one hint in one world and one model, not
whether all hints drive exploration. No model results are included here.
