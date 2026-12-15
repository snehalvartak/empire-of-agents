# Founding Island: did clearer inventory facts help?

This is a paired 24-turn pilot using local Qwen2.5 3B Instruct Q4_K_M, seed 17, a seeded environment, separate starts, and no assigned goal. The added fields describe remaining capacity and exact deposit reach to a visible Town Center. The system prompt, action choices, observation radius, and mechanics did not change. The baseline started from the same exact opening frame, was interrupted after turn 16, and resumed from its checkpoint. No actions were substituted.

| Observation | Accepted turns | Turns with a position change | Full-inventory rejections | Successful deposits |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 8/24 | 4 | 10 | 0 |
| Added carrying facts | 7/24 | 2 | 13 | 0 |

Alder moved once with the new fields and not at all without them. Bramble moved fewer times with the new fields. Both agents ended with full inventories in both trials. Neither stockpile changed, and the world remained in the Dark Age. Bramble once selected the same endpoint twice; only an actual change of position counts in the table. This is one seed, not a general result about helpful observation fields or exploratory model behavior.

## Review it locally

1. From this repository, run `node scripts/export-autonomy-demo.mjs Founding-Island-Replay.html`.
2. Open the exported HTML in a desktop browser. No server, model, keys or internet are needed to watch. Choose one of the two 24-turn runs and use Play, Previous, Next or the scrubber. Failed decisions remain in the chronicle. A chat file preview is not a browser and may not run this HTML.
3. For the recorded data, see the [baseline](public/experiments/long-run-seed17.json) and [carry facts](public/experiments/long-run-seed17-carry.json). [Recovery and run instructions](CHECKPOINTS.md#paired-carry-state-pilot) cover repeating the model run with separately installed weights and runtime.

This is a spectator experiment, not a playable multiplayer game or a reproduction of the longer Eko study.
