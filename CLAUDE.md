# Strong

Offline gym-log PWA for one person on one iPhone (installed via Safari "Add to Home Screen"). Preact + signals, TypeScript, Vite, IndexedDB via `idb`. No backend.

`PLAN.md` is the product spec: data model, gym-aware comparison rules, screen behaviour. Read it before changing features or the data model.

## Layout

- `src/types.ts`: data model types.
- `src/history.ts`: pure logic (prefill, records, last performance, gym scoping, chart series). Every function expects `sessions` sorted oldest first.
- `src/weeks.ts`: pure weekly-goal / streak logic.
- `src/store.ts`: app state as module-level signals plus every mutation. Each mutation writes IndexedDB, then updates the signal.
- `src/db.ts`: thin IndexedDB wrapper. Stores `gyms`, `exercises`, `sessions` (keyed by `id`) and `meta` (keyed by string: `meta`, `active`).
- `src/backup.ts`: `normalize()` validates backup/seed JSON and fills fields older files lack.
- `src/route.ts`: hash router (`#/name/id`); `app.tsx` maps route names to `src/screens/*`.
- `src/ui.tsx`: generic primitives (dialogs, sheets, icons, number fields). `src/components.tsx`: app-specific shared components.
- `src/format.ts`: display formatting and ISO date helpers.

## Conventions

- Put logic in pure functions in `history.ts` / `weeks.ts` and test them there; screens stay thin.
- Use `confirmDialog` / `promptDialog` / `chooseDialog` / `alertDialog` from `ui.tsx` for any user prompt: native `confirm`/`prompt` misbehave in standalone PWAs.
- The active workout lives in `meta['active']`, so it survives app close. Change it through `updateActive`, which hands you a mutable clone.
- Weighted exercises compare within the same gym; bodyweight and time exercises compare across all gyms. `scopeGym()` encodes this rule.
- Weights are kg; negative weight means assisted.
- Light mode only, English UI, large tap targets.

## Seed data

`data/history.json` is bundled and imported once into an empty database (`meta.seededAt` guards it), so edits to it only reach fresh installs. Tests in `src/history.test.ts` assert against it (e.g. session count), so update them when the seed changes. `data/history-summary.md` is a human-readable view of the same history.

## Commands and deploy

`npm run dev`, `npm test` (vitest), `npm run build` (typecheck + build). Every push to `main` runs tests and build, then deploys to GitHub Pages under base path `/strong/` (`.github/workflows/deploy.yml`).
