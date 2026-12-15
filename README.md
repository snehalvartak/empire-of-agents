# Empire of Agents

An observational experiment inspired by Age of Empires and [Is this machine playing?](https://arxiv.org/html/2610.07130v1). Villagers share an island, resources, a building economy and an age ladder. They can explore, remember, talk and pursue goals they invent. The observer never assigns a task or takes over a villager.

## Watch the recorded run

```sh
npm ci
npm run dev
```

Open **/experiments/** on the address Vite prints. The atlas and chronicle replay real model output applied to the existing world engine, not a scripted vignette. Playback does not call a model, connect to Supabase, or change a live world. Run metadata, original model responses and engine results are in the linked JSON.

## Run your own experiment

Requires Node.js 22.18+ and a local model server exposing an OpenAI-compatible chat-completions endpoint with JSON schema support. The default endpoint is local Ollama, at `http://127.0.0.1:11434/v1/chat/completions`.

```sh
ollama pull qwen2.5:1.5b
node scripts/autonomy-run.mjs --model qwen2.5:1.5b --turns 200 --condition neutral --seed 17 --out run.json
node scripts/autonomy-run.mjs --model qwen2.5:1.5b --turns 200 --condition persona --seed 17 --out persona.json
```

The committed recording used Qwen2.5 1.5B Instruct Q4_K_M via `scripts/local-gguf-adapter.mjs`, not the Ollama tag. To use that adapter, install node-llama-cpp separately, set `AUTONOMY_LLAMA_MODULE` to its JS entry point and `AUTONOMY_GGUF` to your local weights, and pass `--adapter ./local-gguf-adapter.mjs`. The model gets no terminal, network, or filesystem tools. Only the runner reads/writes its recording; a model response can never select a file, run code or change the spectator UI.

**Study design:** Each turn uses the manifest and the engine's existing typed action parser and action handlers. The neutral condition excludes the game's persona, named mystery prompts, and suggested moves from observations. It retains mechanical instructions, including hunger/energy and age costs, and uses the engine's existing feedback (which can point to valid actions). The persona condition uses the game's existing prompt and observation, so this is a comparison of two prompt packages, not an isolation of one sentence. Both use the same starting island and runtime. The seed controls model sampling; the existing engine can still sample random wandering destinations. Use the saved run JSON for exact replay. The headless study has its own compact recent-history and memory bookkeeping; it does not claim parity with the live Supabase session, era inheritance, or real-time renderer. This is not a replication of the paper's single-agent, 30-hour runs.

A fresh, unconfigured instance of the normal app opens the experiment replay. Existing configured live worlds stay available without changing their database: see [SPEC.md](SPEC.md) and [TESTING.md](TESTING.md). Keep provider secrets server-side.

### Recorded pilot

The neutral recording contains 24 turns. The persona recording contains the first five turns as an explicitly labeled excerpt. Compare the same five-turn window, not raw totals from unequal windows. In the neutral run, only 3 of 24 turns executed successfully; no villager moved, deposited resources, built, or advanced. The successful actions were wood gathering. The most frequent rejection was an unrecognized resource ID. In the first five turns, one neutral turn and four persona turns executed successfully. This is a small diagnostic result, not evidence that either prompt generalizes or that the villagers exhibit emergent play.

The GGUF file used for both recordings had SHA-256 `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e`. Run data is generated, recorded behavior; no failure was edited out of either published time window.

Run `node scripts/export-autonomy-demo.mjs /path/to/Founding-Island-Replay.html` to package both recordings into a standalone offline HTML file.

### Object-reference follow-up

The `neutral-readable` condition changes only the representation of nearby objects (`id`, `kind`, `x` and `y` as named fields) and explains which field to copy into an `object_id` argument. Objects are neither ranked nor filtered differently, and the runner never corrects an invalid choice. This tests presentation friction, not a training intervention.

```sh
node scripts/autonomy-run.mjs --model qwen2.5:1.5b --turns 16 --seed 17 --condition neutral-readable --out readable.json
node scripts/compare-autonomy-runs.mjs public/experiments/founding-island.json public/experiments/readable-objects.json
```

The checked-in follow-up uses the same GGUF hash, starting snapshot and sampling seed as the original pilot. The comparator automatically uses the shared turn window and verifies the model label, seed, and opening snapshot. For longer runs, compare across multiple seeds as well as different model sizes; the model is deliberately not rewarded for age advancement.

In the matched first 16 turns, unknown resource errors fell from **10 to 2**, but successful turns stayed **2 of 16** and neither villager moved. The clearer representation changed which mistakes the model made, not whether the island progressed. Treat this as a single paired pilot. The replay compares both runs and preserves rejections. The next engineering check should bring the headless runner's skill, territory, and bond effects into parity before measuring longer-run social or skill behavior.

### Split starts and grounded object references

In `--layout split`, Alder begins in Greenwood Forest at (3, 3) and Bramble begins in Golden Valley at (20, 3), outside one another's initial observation radius. The world, economy and action repertoire remain unchanged; there is no new goal or instruction to meet, specialize or build.

In `--condition neutral-readable --addresses observed`, the decoder limits a named `object_id` field to IDs in that villager's current observation. The runner also rejects any gather or pickup whose address is absent, including malformed or nested actions. It never chooses a nearby substitute. The available vocabulary is **not** filtered by action success: an object can be visible but too far away, or not harvestable. The engine still decides physical reachability, inventory capacity, build costs, and every outcome.

Use the same split spawn for the two address conditions, so the comparison doesn't conflate the two changes. Use `--addresses free` for the corresponding free-text run. The replay starts on the observed-ID split run, and the comparison table uses both completed 10-turn recordings. This is a one-seed short pilot; a lack of unknown addresses in a free-text recording isn't evidence the decoder always gets them right.

```sh
node scripts/autonomy-run.mjs --model qwen2.5:1.5b --turns 10 --layout split --condition neutral-readable --addresses free --out split-free.json
node scripts/autonomy-run.mjs --model qwen2.5:1.5b --turns 10 --layout split --condition neutral-readable --addresses observed --out split-observed.json
node scripts/compare-autonomy-runs.mjs public/experiments/split-free.json public/experiments/split-observed.json
node --test scripts/observation-addresses.test.mjs scripts/resource-references.test.mjs
```

Both split recordings accepted 3 of 10 turns. In both, Bramble independently used `goto` to move (20, 3) → (22, 3), while Alder stayed at (3, 3). Neither left the Dark Age. Free text produced one unknown object address; the bounded decoder produced zero. Both still made other invalid choices, especially choosing a visible target outside reaching distance. Movement regression tests verify one-step movement, wandering, a valid cross-territory route, and refusals for open water or an occupied destination. A valid long `goto` currently resolves to the endpoint in one simulation turn; the replay records endpoints, not per-tile animation.

### Headless/live state parity

New recordings identify the shared-effects runner. Accepted training and deed
XP now use the same helper as the live simulation, crossing land updates the
villager's territory (roads preserve the last territory), and chat/gift use the
live bond-calculation rules on both sides. Recent tiles are retained so
wandering can prefer fresh ground. Neutral observations now report the
villager's own earned traits and relationships; no behavioral guidance is
added. This does not claim parity for persistence, memory compaction, or model
retry policy. Previous recordings are intentionally unchanged.

`node --test scripts/headless-effects.test.mjs` tests travel, training and bonds,
and re-executes the exact model decisions from the previously recorded split
run. The action outcomes match, while Bramble's successful training now
records 2 XP. The re-execution is not a new model run.

### Reach-information follow-up

A paired split-start test holds the model, seed, world, observed-ID decoder,
and shared effects fixed. The additional `--reach facts` condition adds
`within_reach` to every visible object's existing record. It does not tell the
villager to move or gather, propose a target, reorder the observation, or make
an otherwise invalid action pass. The boolean uses the same diagonal reach
calculation as gathering and cube pickup. It describes distance, not whether
the object can be harvested or the action will succeed.

Use `node scripts/compare-autonomy-runs.mjs public/experiments/reach-hidden.json public/experiments/reach-facts.json`.
The JSON files are fresh local model runs, unlike the replay-based parity
test. They include accepted and rejected actions. The paired result is a
single-seed probe, not a measured general improvement.

Result: both runs accepted 2 of 10 turns, with zero unknown IDs and no age
advance. Out-of-reach failures were 8 without the flag and 7 with it. Alder
chose to move to the Town Center in the flagged run; neither moved in the
control. An explicit distance fact was insufficient to improve accepted
actions. The next useful test is a stronger local model on the same setup,
not adding hidden prompts or silently choosing a valid action for it.
