# Replicate the carry-state comparison on seed 42

Seed 17 had zero deposit selections across 48 actor-turns. Alder's nearest
recorded position was 8 Manhattan tiles from the Town Center in both runs;
Bramble's was 14 in baseline and 16 with carry facts. Actual deposit reach
is one tile. The result does not distinguish ignoring deposit from failing
to navigate into range. The earlier seed-42 runs had a 10-turn budget and
did not include the carry-facts condition, so cannot answer that question.

Run a fresh pair with the same Qwen2.5 3B Instruct Q4_K_M file (SHA-256
`626b4a6678b86442240e33df819e00132d3ba7dddfe1cdc4fbb18e0a9615c62d`).
Set the CPU adapter environment as in [CHECKPOINTS.md](CHECKPOINTS.md).
Run the two processes sequentially to avoid memory pressure. From the repo:

```bash
set -e
mkdir -p ../empire-seed42
common=(--adapter ./local-gguf-adapter.mjs --model Qwen2.5-3B-Instruct-Q4_K_M
  --turns 24 --seed 42 --condition neutral-readable --layout split
  --addresses observed --reach facts)
node scripts/autonomy-run.mjs "${common[@]}" \
  --checkpoint ../empire-seed42/baseline.chk --out ../empire-seed42/baseline.json
node scripts/autonomy-run.mjs "${common[@]}" --carry-facts \
  --checkpoint ../empire-seed42/carry.chk --out ../empire-seed42/carry.json
node scripts/audit-carry-pair.mjs ../empire-seed42/baseline.json ../empire-seed42/carry.json
```

After interruption, repeat only the affected command with `--resume` and
its original runtime environment. The audit uses the shorter committed
prefix if a recording is incomplete; label it as such, never as 24 turns.
Never publish a private checkpoint. New seed-42 results are not yet recorded.

If seed 42 also never reaches a deposit tile, the next clean world contrast
is to place the same Town Center one cardinal step from Alder's unchanged
spawn on a vacant land tile. Keep seed, other objects, starts, prompts and
action grammar fixed. Measure deposit choice after gathering when within
reach. The change would remove the travel prerequisite without assigning a
goal; it still changes the local map and the Center's visibility, so don't
interpret it as an isolated change in the model's reasoning.
