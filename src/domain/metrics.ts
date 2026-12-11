/**
 * Coach metrics. Pure functions only; every formula here is specified (with sources)
 * in the build prompt, Part 3. Do not add formulas that are not in the spec.
 */
import type { Exercise, LoggedSet, Muscle } from './types';

export type E1rmFormula = 'epley' | 'brzycki';

/** Highest rep count the e1RM formulas are used for (estimates degrade above 10 reps). */
export const MAX_E1RM_REPS = 10;
/** Effort adjustment is applied only when RIR <= this (RIR estimates are ~1 rep accurate at 0-3 RIR). */
export const MAX_ADJUST_RIR = 3;

export function isWorkingSet(s: Pick<LoggedSet, 'setType'>): boolean {
  return s.setType !== 'warmup';
}

/** RIR from a logged set: explicit RIR wins, otherwise derived from RPE on the RIR-based scale (RIR = 10 - RPE). */
export function rirOf(s: Pick<LoggedSet, 'rir' | 'rpe'>): number | null {
  if (s.rir != null) return s.rir;
  if (s.rpe != null) return 10 - s.rpe;
  return null;
}

/**
 * Effective load in kg. For bodyweight exercises the load is bodyweight + added weight
 * (a negative weight means machine assistance).
 */
export function effectiveLoadKg(
  s: Pick<LoggedSet, 'weightKg'>,
  exercise?: Pick<Exercise, 'usesBodyweight'>,
  bodyweightKg?: number | null,
): number {
  if (exercise?.usesBodyweight && bodyweightKg != null) return bodyweightKg + s.weightKg;
  return s.weightKg;
}

/**
 * Estimated one-rep max.
 *  Epley:   w * (1 + r / 30)
 *  Brzycki: w * 36 / (37 - r)
 * r = 1 returns w. Returns null for r < 1 or r > 10 (outside the reliable range) or w <= 0.
 */
export function e1rm(weightKg: number, reps: number, formula: E1rmFormula = 'epley'): number | null {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return null;
  if (!Number.isInteger(reps) || reps < 1 || reps > MAX_E1RM_REPS) return null;
  if (reps === 1) return weightKg;
  return formula === 'epley' ? weightKg * (1 + reps / 30) : (weightKg * 36) / (37 - reps);
}

/**
 * Effort-adjusted e1RM: uses reps + RIR as the reps-to-failure, only when RIR <= 3,
 * and caps reps + RIR at 10. Falls back to the plain e1RM otherwise.
 */
export function effortAdjustedE1rm(s: Pick<LoggedSet, 'weightKg' | 'reps' | 'rir' | 'rpe'>, formula: E1rmFormula = 'epley'): number | null {
  const rir = rirOf(s);
  if (rir == null || rir < 0 || rir > MAX_ADJUST_RIR) return e1rm(s.weightKg, s.reps, formula);
  if (s.reps < 1) return null;
  const toFailure = Math.min(s.reps + Math.round(rir), MAX_E1RM_REPS);
  return e1rm(s.weightKg, toFailure, formula);
}

/** Best (highest) e1RM across working sets, or null if none qualify. */
export function bestE1rm(
  sets: LoggedSet[],
  formula: E1rmFormula = 'epley',
  opts: { effortAdjusted?: boolean; exercise?: Pick<Exercise, 'usesBodyweight'>; bodyweightKg?: number | null } = {},
): number | null {
  let best: number | null = null;
  for (const s of sets) {
    if (!isWorkingSet(s)) continue;
    const load = effectiveLoadKg(s, opts.exercise, opts.bodyweightKg);
    const v = opts.effortAdjusted ? effortAdjustedE1rm({ ...s, weightKg: load }, formula) : e1rm(load, s.reps, formula);
    if (v != null && (best == null || v > best)) best = v;
  }
  return best;
}

/** Volume load (tonnage) = sum of weight x reps over working sets only. */
export function volumeLoad(
  sets: LoggedSet[],
  opts: { exercise?: Pick<Exercise, 'usesBodyweight'>; bodyweightKg?: number | null } = {},
): number {
  return sets.filter(isWorkingSet).reduce((sum, s) => sum + effectiveLoadKg(s, opts.exercise, opts.bodyweightKg) * s.reps, 0);
}

export function totalSets(sets: LoggedSet[]): number {
  return sets.length;
}

export function workingSets(sets: LoggedSet[]): number {
  return sets.filter(isWorkingSet).length;
}

/**
 * Hard sets: working sets with RIR <= 4 (RPE >= 6) when effort was logged;
 * working sets with no effort logged all count. (App convention.)
 */
export function hardSets(sets: LoggedSet[]): number {
  return sets.filter((s) => {
    if (!isWorkingSet(s)) return false;
    const rir = rirOf(s);
    return rir == null || rir <= 4;
  }).length;
}

/** Relative intensity, % of the current best e1RM. */
export function relativeIntensity(weightKg: number, bestE1rmKg: number): number | null {
  if (bestE1rmKg <= 0) return null;
  return (weightKg / bestE1rmKg) * 100;
}

/** Relative strength = best e1RM / bodyweight (7-day average). */
export function relativeStrength(bestE1rmKg: number, bodyweightAvgKg: number): number | null {
  if (bodyweightAvgKg <= 0) return null;
  return bestE1rmKg / bodyweightAvgKg;
}

/**
 * Working sets per muscle: 1 per set for the primary muscle, 0.5 per set for each
 * secondary muscle (app convention).
 */
export function setsPerMuscle(sets: LoggedSet[], exercisesById: Record<string, Exercise>): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {};
  for (const s of sets) {
    if (!isWorkingSet(s)) continue;
    const ex = exercisesById[s.exerciseId];
    if (!ex) continue;
    out[ex.primaryMuscle] = (out[ex.primaryMuscle] ?? 0) + 1;
    for (const m of ex.secondaryMuscles) out[m] = (out[m] ?? 0) + 0.5;
  }
  return out;
}

/** The phone's local calendar date of a timestamp, as YYYY-MM-DD. */
export function localDate(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Monday of the local week containing `iso`, as YYYY-MM-DD. Local, not UTC, so a
 * Sunday-evening workout in California stays in that week.
 */
export function weekStart(iso: string): string {
  const d = new Date(iso);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  return localDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() - day));
}

/**
 * Progress trend: slope of the least-squares line through (day, value) points, in units per week.
 * Returns null with fewer than 2 distinct days.
 */
export function trendPerWeek(points: { date: string; value: number }[]): number | null {
  if (points.length < 2) return null;
  const xs = points.map((p) => new Date(p.date).getTime() / 86_400_000);
  const ys = points.map((p) => p.value);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  if (den === 0) return null;
  return (num / den) * 7;
}
