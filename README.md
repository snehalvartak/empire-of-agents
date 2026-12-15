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
