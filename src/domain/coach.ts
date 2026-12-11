/**
 * Coaching rules (spec Part 3). Deterministic: the language model may explain these
 * results but never computes or invents numbers.
 */
import { bestE1rm, isWorkingSet, rirOf, weekStart, type E1rmFormula } from './metrics';
import type { LoggedSet } from './types';
import { roundTo } from './units';

/** Rule 2: ~2% load change per 0.5 RPE outside the target range (Helms et al. 2018). */
export const PCT_PER_HALF_RPE = 0.02;
/** Rule 4: no new best e1RM for this many consecutive weeks = stall. */
export const STALL_WEEKS = 3;

export interface Suggestion {
  kind: 'increase' | 'hold' | 'decrease';
  weightKg: number;
  reason: string;
}

/**
 * Rule 3, double progression: if every working set last session reached the top of the
 * rep range at or below the target RPE (or RPE not logged), add the smallest increment.
 */
export function doubleProgression(
  lastSessionSets: LoggedSet[],
  range: { repMin: number; repMax: number; targetRpe?: number | null },
  incrementKg: number,
): Suggestion | null {
  const working = lastSessionSets.filter(isWorkingSet);
  if (working.length === 0) return null;
  const top = Math.max(...working.map((s) => s.weightKg));
  const atTop = working.filter((s) => s.weightKg === top);
  const allHitTop = atTop.every((s) => s.reps >= range.repMax);
  const easyEnough = atTop.every((s) => range.targetRpe == null || s.rpe == null || s.rpe <= range.targetRpe);
  if (allHitTop && easyEnough) {
    return { kind: 'increase', weightKg: top + incrementKg, reason: `All sets reached ${range.repMax} reps last time` };
  }
  return { kind: 'hold', weightKg: top, reason: `Aim for ${range.repMax} reps on every set before adding weight` };
}

/**
 * Rule 2: next-set load from the RPE of the set just done. Returns null when inside the range.
 * The result is rounded to `stepKg` (what the user's plates can make).
 */
export function rpeAdjustment(loadKg: number, actualRpe: number, target: { low: number; high: number }, stepKg: number): Suggestion | null {
  let halfSteps = 0;
  if (actualRpe > target.high) halfSteps = -Math.round((actualRpe - target.high) / 0.5);
  else if (actualRpe < target.low) halfSteps = Math.round((target.low - actualRpe) / 0.5);
  if (halfSteps === 0) return null;
  const raw = loadKg * (1 + halfSteps * PCT_PER_HALF_RPE);
  let next = roundTo(raw, stepKg);
  if (next === loadKg) next = loadKg + Math.sign(halfSteps) * stepKg; // always move at least one step
  return {
    kind: halfSteps > 0 ? 'increase' : 'decrease',
    weightKg: next,
    reason: `RPE ${actualRpe} was ${halfSteps > 0 ? 'below' : 'above'} your target of ${target.low}-${target.high}`,
  };
}

/**
 * Rule 4: stalled if the best e1RM has not improved for STALL_WEEKS consecutive training
 * weeks after the week of the all-time best. Needs at least STALL_WEEKS + 1 weeks of data.
 */
export function isStalled(sets: LoggedSet[], formula: E1rmFormula = 'epley'): boolean {
  const weeks = new Map<string, LoggedSet[]>();
  for (const s of sets.filter(isWorkingSet)) weeks.set(weekStart(s.loggedAt), [...(weeks.get(weekStart(s.loggedAt)) ?? []), s]);
  const ordered = [...weeks.entries()].sort(([a], [b]) => a.localeCompare(b));
  if (ordered.length < STALL_WEEKS + 1) return false;
  let best = -Infinity;
  let weeksSinceBest = 0;
  for (const [, ss] of ordered) {
    const v = bestE1rm(ss, formula) ?? -Infinity;
    if (v > best) {
      best = v;
      weeksSinceBest = 0;
    } else weeksSinceBest += 1;
  }
  return weeksSinceBest >= STALL_WEEKS;
}

/** Average logged RIR of working sets, or null (shown to explain effort). */
export function averageRir(sets: LoggedSet[]): number | null {
  const v = sets
    .filter(isWorkingSet)
    .map(rirOf)
    .filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

/**
 * Acceptance check for the coach chat: every number in the model's reply must appear
 * in the metrics JSON it was sent. Returns the numbers that do not.
 * Numbers are compared after rounding to 1 decimal; small integers 0-10 are allowed
 * (counts like "3 sets", "2 sessions" in plain explanations, RPE values).
 */
export function numbersNotInPayload(reply: string, payload: unknown): string[] {
  const allowed = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === 'number') {
      allowed.add(roundTo(v, 0.1).toString());
      allowed.add(Math.round(v).toString());
    } else if (typeof v === 'string') {
      for (const m of v.match(/-?\d+(?:\.\d+)?/g) ?? []) allowed.add(roundTo(parseFloat(m), 0.1).toString());
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(payload);
  const found = reply.replace(/(\d),(\d{3})/g, '$1$2').match(/-?\d+(?:\.\d+)?/g) ?? [];
  return [...new Set(found)].filter((n) => {
    const x = parseFloat(n);
    if (Number.isInteger(x) && Math.abs(x) <= 10) return false;
    return !allowed.has(roundTo(x, 0.1).toString()) && !allowed.has(roundTo(Math.abs(x), 0.1).toString());
  });
}
