# Seed 42: what Bramble did with no immediately gatherable object

Both arms ran for 24 total turns with local Qwen2.5 3B Instruct Q4_K_M and the same shorter interface prompt, seed, two spawns, visible-address constraints, observations and feedback. The variant moved Bramble's only initially gatherable gold mine one tile beyond arm's reach. It remained visible at the same object address; the Town Center and every other initial object and agent were unchanged. This tests a visible but unreachable resource, not a vacant island or a removed action.

| Bramble's choices | Gold in reach | Gold visible but out of reach |
| --- | --- | --- |
| First personal turn, before his own action feedback | Tried to pick up a tree (rejected) | Tried to gather nearest (no reachable resource) |
| Next three personal turns | Gathered one gold, tried to pick a flower, then tried to gather again | Tried to gather on all three; all rejected |
| Full recording | No position change | No position change; 11 attempted gathers, then one rejected pick-up |

The simulator schedules every turn in alternating order. The model chooses an action and could choose to wait or move instead; neither an action outcome nor exploration is forced. The variant kept attempting to gather even after the normal feedback suggested moving closer. No resource was gathered by Bramble in the variant. This is one matched seed and model; it does not establish behavior for an empty environment or for other agents.

[Control recording](https://github.com/snehalvartak/empire-of-agents/blob/f522d68aff06f611a83aa3b707685520d5bff82d/public/experiments/seed42-minimal.json) · [Variant recording](public/experiments/seed42-bramble.json) · [How to reproduce](BRAMBLE_OPENING.md).
