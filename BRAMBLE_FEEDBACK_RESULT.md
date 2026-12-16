# One sentence in Bramble's failure feedback

This completed seed-42 pair uses the same local Qwen2.5 3B Instruct Q4_K_M model,
24 alternating turns, split starts, and a sparse opening around Bramble.
The action choices, mechanics, and initial observations were unchanged.
After an exact `gather_nearest` failure, both versions tell Bramble that
nothing can be gathered within arm's reach. Only the standard version adds:
“March toward a resource first (goto).” The experiment removes that
sentence from Bramble's next model observation, not from the replay's
archived engine message. See [the setup](BRAMBLE_FEEDBACK.md).

| Bramble | Standard advice | Factual only |
|---|---:|---:|
| First two choices (turns 2 and 4) | Gather, gather | Gather, gather |
| First position change | Turn 8, east to (21,3) | None |
| Distinct new turn-end positions, excluding spawn | 4 | 0 |
| Gather failures with nothing in reach | 6 of 12 personal turns | 12 of 12 personal turns |

Bramble first moved on turn 8 with the suggestion and stayed at spawn without it.
The first action was before exposure; the second action was after the first
failure. The four positions count recorded endpoints, not unrecorded path tiles.
This one matched pilot does not establish a general effect or measure curiosity.

Reproduce the audit from the two schema-v1 traces:

```sh
node scripts/audit-bramble-factual-feedback.mjs \
  public/experiments/seed42-sparse.json public/experiments/long-run-seed42-factual.json
```

The [standard trace](public/experiments/seed42-sparse.json) and
[factual-only trace](public/experiments/long-run-seed42-factual.json) contain
public turn data only. Model weights, private checkpoints and runtime
state are not included.
