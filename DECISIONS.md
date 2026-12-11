# Decisions

Choices made where the spec was silent or where reality differed. Newest first.

- **2026-12-11 · Coach notes for stalled lifts.** A lift trained in the last 4 weeks with no new best e1RM for 3 weeks gets one suggestion based on recent effort: average RIR ≤ 1 → one lighter week at ~90% of the recent top weight (app convention); RIR ≥ 3 → train closer to failure first; otherwise or RIR unknown → change the rep range. Strength-for-bodyweight is shown for barbell-style big lifts only (not dips or pull-ups, whose load already includes bodyweight).
- **2026-12-11 · Plain SQL instead of Drizzle ORM.** The schema is small, and a thin `Db` interface lets the exact same storage code run in Jest via sql.js. Revisit if migrations get complex.
- **2026-12-11 · No chart library yet.** `src/ui/mini-chart.tsx` draws simple bars with Views, so Phase 1 runs in Expo Go with no native modules. Replace with react-native-skia charts when the dev build arrives for the camera work.
- **2026-12-11 · Plate calculator uses an exact search, not greedy.** Greedy fails with limited inventories (e.g. only two 20s). Ties prefer fewer plates, then heavier plates (25+15 over 20+20). Maths runs in 10 g units, matching calibrated-plate tolerance and absorbing lb↔kg rounding.
- **2026-12-11 · Warm-up ramp (bar ×10, 40% ×5, 60% ×3, 80% ×2)** is an app convention, labelled as such.
- **2026-12-11 · Personal records** are per rep count (1–10), best e1RM, and best session volume per exercise. A first-ever session sets no records.
- **2026-12-11 · Comeback rules:** "missed" = 2+ days past the user's usual gap between sessions (median of recent gaps); "long break" = 14+ days, suggest ~90% loads. One reminder is scheduled after each finished workout (fixed notification id, so only one is ever pending), for 9 AM on the day the user would count as missed, never sooner than 3 days. Can be turned off in Settings.
- **2026-12-11 · Session plan state** (exercises added before any set is logged, swaps, template targets) lives in a Zustand store and is written through to `workout_session.plan` (migration v2), so it survives an app restart.
- **2026-12-11 · Voice before speech recognition.** The Say-it bar parses text with the deterministic grammar in `src/domain/voice.ts`. In Expo Go it works with the keyboard's dictation mic. On-device speech recognition (e.g. expo-speech-recognition) needs a development build and is the next step.
- **2026-12-11 · Coach RPE range.** A template's target RPE X is treated as the range X-1 to X for next-set load adjustments.
- **2026-12-11 · Swap ranking:** same movement pattern and primary muscle; exercises you've done before first, then different equipment from the one that's taken.
- **2026-12-11 · Rep counter is pure and camera-agnostic.** `src/domain/rep-counter.ts` takes (time, bar height) samples. It pivots on the bottom for lifts that start at the top (bench, squat, OHP) and on the top for floor-start lifts (deadlift, row). Tuned only on synthetic bar paths so far; the 0.95 precision / 0.98 recall targets must be checked against real recorded sets from the gym.
