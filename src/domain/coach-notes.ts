/**
 * Coach notes for the Progress tab: deterministic, rule-based observations across all
 * lifts. The same object is the facts payload a language model may later explain
 * (it must not add numbers: see numbersNotInPayload).
 */
import { averageRir, isStalled } from './coach';
import { bestE1rm, isWorkingSet, relativeStrength, type E1rmFormula } from './metrics';
import type { Exercise, LoggedSet } from './types';
import { roundTo } from './units';

/** Only lifts trained within this many days are considered. */
export const RECENT_DAYS = 28;
/** Deload suggestion when a stalled lift is also trained very hard (app convention). */
export const DELOAD_FACTOR = 0.9;

export interface StalledLift {
  exerciseId: string;
  name: string;
  bestE1rmKg: number;
  avgRir: number | null;
  /** What to try: based on how hard recent sets were. */
  advice: 'deload' | 'push_harder' | 'change_reps';
  deloadKg: number | null;
}

export interface CoachNotes {
  stalled: StalledLift[];
  /** Best e1RM / bodyweight for big lifts, when bodyweight is known. */
  relativeStrength: { exerciseId: string; name: string; ratio: number }[];
}

const BIG_LIFTS = new Set(['horizontal_press', 'squat', 'hinge', 'vertical_press']);

export function coachNotes(
  now: string,
  sets: LoggedSet[],
  exercises: Exercise[],
  opts: { formula?: E1rmFormula; bodyweightKg?: number | null } = {},
): CoachNotes {
  const formula = opts.formula ?? 'epley';
  const cutoff = Date.parse(now) - RECENT_DAYS * 86_400_000;
  const byExercise = new Map<string, LoggedSet[]>();
  for (const s of sets) if (isWorkingSet(s)) byExercise.set(s.exerciseId, [...(byExercise.get(s.exerciseId) ?? []), s]);

  const stalled: StalledLift[] = [];
  const rel: CoachNotes['relativeStrength'] = [];
  for (const ex of exercises) {
    const ss = byExercise.get(ex.id);
    if (!ss?.length || !ss.some((s) => Date.parse(s.loggedAt) >= cutoff)) continue;
    const best = bestE1rm(ss, formula);
    if (best == null) continue;

    if (isStalled(ss, formula)) {
      const recent = ss.filter((s) => Date.parse(s.loggedAt) >= cutoff);
      const rir = averageRir(recent);
      const advice: StalledLift['advice'] = rir != null && rir <= 1 ? 'deload' : rir != null && rir >= 3 ? 'push_harder' : 'change_reps';
      const topWeight = Math.max(...recent.map((s) => s.weightKg));
      stalled.push({
        exerciseId: ex.id,
        name: ex.name,
        bestE1rmKg: roundTo(best, 0.1),
        avgRir: rir == null ? null : roundTo(rir, 0.1),
        advice,
        deloadKg: advice === 'deload' ? roundTo(topWeight * DELOAD_FACTOR, 0.5) : null,
      });
    }

    if (opts.bodyweightKg && BIG_LIFTS.has(ex.movementPattern) && !ex.usesBodyweight) {
      const r = relativeStrength(best, opts.bodyweightKg);
      if (r != null) rel.push({ exerciseId: ex.id, name: ex.name, ratio: roundTo(r, 0.01) });
    }
  }
  rel.sort((a, b) => b.ratio - a.ratio);
  return { stalled, relativeStrength: rel };
}
