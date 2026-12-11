# LiftLog

A gym tracker built around one idea: **never type a set, and a busy week doesn't end your progress.**

Phases 1 and 2 (core logger and coach rules) are done, coach chat works with an optional server, and Phase 3 (voice) has started. The rep-counting and plate-reading logic is written and tested; the camera part comes next. The full spec is the [build prompt](https://claude.ai/artifact/NEj5n9wFHMREroHHteiuoe).

## Try it on your phone (about 5 minutes)

You need [Node.js](https://nodejs.org) (version 20 or newer) on your computer and the free **Expo Go** app on your phone (App Store or Google Play).

```bash
git clone https://github.com/axstrod/LiftLog.git
cd LiftLog
npm install
npx expo start
```

A QR code appears in the terminal. On iPhone, scan it with the Camera app; on Android, scan it from inside Expo Go. Your phone and computer must be on the same Wi-Fi. If they can't connect, run `npx expo start --tunnel` instead.

Phase 1 only uses libraries that are built into Expo Go, so no Xcode or Android Studio is needed yet. The camera features in later phases will need a development build (`npx expo run:ios` / `run:android`, or `eas build --profile development`).

## What works now

- **Logging:** start an empty workout or a saved one; weight and reps pre-filled from last time; one-tap **Repeat**; set types (warm-up, working, drop, to failure); optional RPE; tap a set to edit or delete it.
- **Automatic warm-up tagging:** sets under 60% of your heaviest set are tagged warm-up and excluded from your stats (you can override).
- **"Bench taken" swap:** swap any exercise for one with the same movement and muscles on different equipment; your sets and reps carry over.
- **Plates:** per-side plates shown under the weight for barbell lifts; plate calculator with a warm-up ramp; edit your bar, collars and plate inventory (kg or lb).
- **Programs:** paste a program as text ("Bench 3x5 @8") and it becomes saved workouts, or start from a full-body, upper/lower or push/pull/legs split; or save any finished workout. A **20-minute version** of each workout for busy days.
- **Rest timer:** starts after every set (2 min compound, 90 s isolation), keeps running in the background with a notification.
- **Progress:** weekly summary that leads with consistency, estimated 1RM changes, sets per muscle against the 10-set guide, bodyweight 7-day average, and a comeback card after missed days or a long break.
- **Exercise history:** estimated 1RM and volume charts, heaviest set at each rep count, trend per week, every session.
- **Personal records** shown in the workout summary (no pop-ups or badges).
- **Coach hints:** first-set weight suggestion from last session (double progression), next-set adjustment when RPE is outside the plan's target, a plateau card after 3+ weeks without a new best, and **coach notes** on Progress (what to try for each stalled lift, based on how hard your sets were; strength for your bodyweight).
- **Ask the coach (optional):** chat that explains your numbers using Claude. Needs the small server in [`server/coach`](server/coach/README.md) with your own API key; replies that contain numbers the app didn't calculate are flagged.
- **Say it:** type or dictate (keyboard mic) "100 for 8", "same again rpe 9", "undo" or "bench is taken" to log without the steppers.
- **Your data:** stored on the phone (SQLite); free CSV and JSON export, and JSON import.

## Development

```bash
npm test          # 100+ unit tests (formulas, plate maths, storage, program and voice parsers, coach rules)
npm run typecheck
npx eslint src
```

- `src/domain/` – pure training logic. Every formula follows Part 3 of the spec. Don't add formulas that aren't in it.
- `src/data/` – SQLite storage (`db.ts`), exercise library, export/import. Tests run the same code against sql.js.
- `src/app/` – screens (Expo Router). `src/ui/` – shared components. `src/state/` – small Zustand stores.

All weights are stored in kilograms; pounds are display only. See `DECISIONS.md` for choices made where the spec was silent.
