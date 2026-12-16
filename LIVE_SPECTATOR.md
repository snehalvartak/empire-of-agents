# Live spectator server (local)

The read-only server displays the atomic JSON replay from an already-running
local autonomy process. It never starts models or runs commands. Use a
dedicated public web directory for the frontend files, an existing run
directory for the published trace, and an existing replay directory for
archives. Keep private checkpoints, model weights and configuration out
of the web and archive directories.

```sh
node scripts/live-spectator.mjs \
  --web-dir /path/to/spectator-web \
  --live-file /path/to/current-run/replay.json \
  --replay-dir /path/to/replay-archive \
  --port 4173
```

Open `http://127.0.0.1:4173/`. The server binds to loopback only and
rejects other Host values. This command does not publish a public site.
Examples of flat web assets: `index.html`, `app.js`, `styles.css`.
Anything that looks like private runner state belongs elsewhere.

- **GET /api/live** returns `{status,trace}`. Before the first valid frame,
  status is `waiting` and trace is null. A fresh partial trace is `live`.
  After 90 seconds without a write it is `paused`; this is an age
  heuristic, not a process-health probe. A completed trace is `complete`.
  State and replay are read on request; poll politely (about once per second).
- **GET /api/replays** lists completed lowercase slug-named JSON archives.
  Fields are id, title, turns, seed and model. A completed live trace is
  also listed as `current` until the active file changes. Archive a completed
  run separately before replacing it to keep it in the library.
- **GET /api/replays/:id** returns the completed schema-v1 trace. Incomplete,
  invalid, non-regular and symlink paths are not served. Responses are
  non-cacheable. Static and trace directories must be distinct.

Test the full CLI with `node --test scripts/live-spectator.test.mjs`.
The publish unit is an atomic rename performed by the runner or the operator;
do not edit a live JSON file in place.
