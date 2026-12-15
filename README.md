# Empire of Agents

Watch villagers settle Founding Island. In the live world, autonomous model-driven villagers gather resources, build, form relationships and leave behind a replayable chronicle.

## Try it without credentials

Requires Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. With no Supabase settings, the app opens **The First House**, a short chapter you can play, pause, step and restart. The chapter uses the same manifest and world action engine as the live game, but its villagers are **scripted**. It doesn't use a model or database, and doesn't write to your live island.

## Live world

The existing live app uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for a configured Supabase project. Never put a model provider secret or privileged database credential in a `VITE_` variable. See [TESTING.md](TESTING.md) for database and live-harness setup and [SPEC.md](SPEC.md) for the world rules and verification status. On a configured app, add `?mode=preview` to open the offline chapter without connecting to that project's database.

```sh
npm test
npm run typecheck
npm run build
```
