import type { LoggedSet, SetType } from './types';
import { roundTo } from './units';

/** App convention: a set under 60% of the session's heaviest set of that exercise is pre-tagged warm-up. */
export const WARMUP_THRESHOLD = 0.6;

export function suggestSetType(weightKg: number, sessionSetsForExercise: Pick<LoggedSet, 'weightKg'>[]): SetType {
  const heaviest = Math.max(weightKg, ...sessionSetsForExercise.map((s) => s.weightKg));
  return heaviest > 0 && weightKg < heaviest * WARMUP_THRESHOLD ? 'warmup' : 'working';
}

/**
 * Re-evaluate tags after a heavier set arrives: sets the user has not manually
 * tagged are re-suggested against the new heaviest weight.
 */
export function retagSession<T extends Pick<LoggedSet, 'weightKg' | 'setType'> & { userTagged?: boolean }>(
  sets: T[],
): T[] {
  const heaviest = Math.max(0, ...sets.map((s) => s.weightKg));
  return sets.map((s) => {
    if (s.userTagged || s.setType === 'drop' || s.setType === 'failure') return s;
    const t: SetType = heaviest > 0 && s.weightKg < heaviest * WARMUP_THRESHOLD ? 'warmup' : 'working';
    return { ...s, setType: t };
  });
}

export interface WarmupStep {
  weightKg: number;
  reps: number;
}

/**
 * Warm-up ramp toward a working weight (app convention, not a published protocol):
 * empty bar x 10, then 40% x 5, 60% x 3, 80% x 2, rounded to `stepKg`, skipping
 * steps at or below the bar or duplicate weights.
 */
export function warmupRamp(workingKg: number, barKg = 20, stepKg = 2.5): WarmupStep[] {
  const steps: WarmupStep[] = [{ weightKg: barKg, reps: 10 }];
  for (const [pct, reps] of [
    [0.4, 5],
    [0.6, 3],
    [0.8, 2],
  ] as const) {
    const w = roundTo(workingKg * pct, stepKg);
    if (w > steps[steps.length - 1].weightKg && w < workingKg) steps.push({ weightKg: w, reps });
  }
  return workingKg > barKg ? steps : [];
}
