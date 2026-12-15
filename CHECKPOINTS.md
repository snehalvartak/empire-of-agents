# Recoverable island runs

The local standalone runner accepts `--checkpoint PATH`. Keep that file outside
`public/`; it is private runner state, not a shareable replay. Use an unused
checkpoint and replay path when starting. To resume, repeat the same command
and environment variables and append `--resume`. Use the same checkout,
Node major version, inference runtime and model weights, and run only one
writer per checkpoint. The runner validates the saved format and argument
configuration, but does not authenticate file contents or verify model bytes
at a reused path.

The checkpoint is replaced atomically after each recorded turn, before writing
the shareable JSON replay. If the process stops between those writes, the
checkpoint is authoritative. It contains the exact world, per-villager
memory/recent actions, shared discoveries, pending respawns, and the world
random-generator state. The next actor is determined by the number of frames
already committed. An in-flight model request may be repeated; completed turns
are not submitted to the model again. If the run has already ended, the replay
can be regenerated from the completed checkpoint.

The new standalone runner seeds simulation randomness separately from inference
sampling. It preserves the draw sequence across restart. Normal interactive
play keeps its existing random source. An older public JSON replay is not a
checkpoint and cannot recover pre-existing randomness or unlogged state.

`node --test scripts/autonomy-resume.test.mjs` deliberately kills one fixture
process midway through a 12-turn run and compares the resumed result byte for
byte with its uninterrupted counterpart. The fixture's raw decisions include
hashes of the prompt, observation and response schema, so comparison checks the
model-facing interface as well as actor order, results and positions. This is
a deterministic fixture, not a claim that independent real inference runs
produce identical fresh decisions.

## Paired carry-state pilot

Use the same 3B GGUF and CPU adapter described in [MODEL_COMPARISON.md](MODEL_COMPARISON.md):
```sh
node scripts/autonomy-run.mjs --adapter ./local-gguf-adapter.mjs \
  --model Qwen2.5-3B-Instruct-Q4_K_M --turns 24 --seed 17 \
  --condition neutral-readable --layout split --addresses observed --reach facts \
  --carry-facts --checkpoint ../empire-long-run/seed17-carry.chk \
  --out ../empire-long-run/seed17-carry.json
```

The control omits `--carry-facts` and uses distinct filenames. The earlier
24-turn completed trace is its recorded control. The new opt-in field reports
remaining slots and, only if visible in the normal nearby list, the same Town
Center's address, Manhattan tile distance (not a path length), and whether
the villager is in physical deposit range. Reach does not imply the villager
has a depositable resource. The baseline already showed the Town Center
coordinates globally; that existing field is left unchanged. The system
prompt, grammar, actions and engine are unchanged. Compare the same number
of recorded turns and keep the full action and failure log. One pair is a
pilot, not a conclusion that the change helps across seeds.
