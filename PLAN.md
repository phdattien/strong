# Strong — gym log PWA

Personal gym logger for one person on one iPhone. Installed from Safari via "Add to Home Screen".

## Stack

- Preact + TypeScript, built with Vite
- IndexedDB for all data, fully offline (service worker caches the app)
- Hosted on GitHub Pages from the public repo `phdattien/strong`, deployed by a GitHub Actions workflow on every push to `main`
- No backend, no accounts, no sync

## Data model

- **Gym**: `id`, `name`
- **Exercise**: `id`, `name`, `defaultType` (`reps` | `time`)
- **Session**: `id`, `date`, `gymId`, optional `startedAt` / `endedAt`, optional `dateEstimated`, ordered list of exercises, each with ordered sets
- **Set**:
  - `reps`: `reps` *or* `repsRight` + `repsLeft`, optional `weight`
  - `time`: `seconds`, optional `weight`
  - optional `note` (e.g. band color, "fast")
- Units: kg only. Displayed with a dot: `22.5kg`. Negative weight = assisted.

## Gym-aware history

- Weighted exercises compare only against sessions at the **same gym** (last time, records, charts default to the current gym).
- Bodyweight and time exercises compare across **all gyms**.
- Never done at this gym → fields empty, faded hint "Last at Padera: 40kg × 6".

## Screens

Bottom tabs: **Home**, **History**, **Settings**.

1. **Home** — big "Start workout", gym picker (defaults to last gym, can add a gym inline), backup reminder if no export in 14 days. Below it, **past workouts at the selected gym** (the active workout's gym while one runs), newest first, each spelled out with every exercise and its sets (repeated identical sets collapsed, e.g. `22.5kg × 8 ×3`), a search that keeps only workouts containing a matching exercise and highlights it, and "Do this workout again". Each gym has its own color (chips, start button, cards).
2. **Workout** — live logging:
   - Add exercise: type-ahead search over own exercises, most used at this gym first; "Create" if no match.
   - Set rows prefilled from the same set number last time at this gym; extra sets copy the previous set in this workout; new exercise starts empty.
   - − / + steppers (2.5kg weight, 1 rep) or type directly; right/left reps for one-sided sets; optional note per set; ✓ to log.
   - 🏆 badge the moment a set beats a record.
   - Rest timer auto-starts on ✓, default 2:00, ±15s, pinned on top, timestamp-based (correct after unlocking the phone). Visual only.
   - "Finish" → summary: duration, set count, new records.
   - Active workout survives closing the app; only one at a time.
3. **History** — list of sessions; tap to view/edit; "Repeat" starts a new workout with the same exercises, prefilled from latest numbers at the current gym.
4. **Exercise** — history, records and a line chart, filtered by gym:
   - weighted: heaviest set per session; records = heaviest weight, most reps at each weight (per gym)
   - bodyweight: reps; record = most reps (all gyms)
   - time: seconds; record = longest hold (all gyms)
5. **Settings** — rename / merge / delete exercises and gyms; export backup (JSON to Files/iCloud), import backup.

Everything is editable (sets, exercises, sessions, including imported history). Deletes confirm with an in-app prompt.

## First launch

`data/history.json` is bundled into the app and imported automatically the first time the app opens with an empty database. A flag records that the seed ran so it never re-imports.

## Look

Light mode only. English UI. Large tap targets for sweaty hands. App name **Strong**, dumbbell icon.

## Out of scope for v1

Routine templates, free-text set entry, multi-device sync, sounds/vibration, HealthKit.
