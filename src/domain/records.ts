import { e1rm, isWorkingSet, volumeLoad, type E1rmFormula } from './metrics';
import type { LoggedSet } from './types';

export type RecordKind = 'rep_max' | 'e1rm' | 'session_volume';

export interface PersonalRecord {
  kind: RecordKind;
  exerciseId: string;
  setId?: string;
  reps?: number;
  valueKg: number;
  previousKg: number | null;
}

/**
 * Personal records set in `sessionId` for one exercise, compared with all earlier sets.
 * - rep_max: heaviest weight at a given rep count (1-10 reps)
 * - e1rm: best estimated 1RM
 * - session_volume: biggest working volume for that exercise in one session
 * Only working sets count. The first-ever session for an exercise produces no records
 * (there is nothing to beat yet).
 */
export function recordsForSession(
  sessionId: string,
  exerciseSets: LoggedSet[],
  formula: E1rmFormula = 'epley',
): PersonalRecord[] {
  const working = exerciseSets.filter(isWorkingSet);
  const current = working.filter((s) => s.sessionId === sessionId);
  const sessionStart = current.reduce((m, s) => (s.loggedAt < m ? s.loggedAt : m), '9999');
  const before = working.filter((s) => s.sessionId !== sessionId && s.loggedAt < sessionStart);
  if (current.length === 0 || before.length === 0) return [];
  const exerciseId = current[0].exerciseId;
  const out: PersonalRecord[] = [];

  // Rep maxes: best current set per rep count vs best earlier at that rep count.
  const bestAt = (sets: LoggedSet[], reps: number) =>
    Math.max(-Infinity, ...sets.filter((s) => s.reps === reps).map((s) => s.weightKg));
  const repCounts = [...new Set(current.map((s) => s.reps))].filter((r) => r >= 1 && r <= 10);
  for (const reps of repCounts.sort((a, b) => a - b)) {
    const now = bestAt(current, reps);
    const prev = bestAt(before, reps);
    // Also beaten if an earlier set did MORE reps at a heavier weight? No: keep it simple and per rep count.
    if (prev !== -Infinity && now > prev) {
      const set = current.find((s) => s.reps === reps && s.weightKg === now)!;
      out.push({ kind: 'rep_max', exerciseId, setId: set.id, reps, valueKg: now, previousKg: prev });
    }
  }

  const bestE = (sets: LoggedSet[]) => {
    let best: { v: number; id: string } | null = null;
    for (const s of sets) {
      const v = e1rm(s.weightKg, s.reps, formula);
      if (v != null && (!best || v > best.v)) best = { v, id: s.id };
    }
    return best;
  };
  const eNow = bestE(current);
  const ePrev = bestE(before);
  if (eNow && ePrev && eNow.v > ePrev.v) {
    out.push({ kind: 'e1rm', exerciseId, setId: eNow.id, valueKg: eNow.v, previousKg: ePrev.v });
  }

  const volNow = volumeLoad(current);
  const prevSessions = new Map<string, LoggedSet[]>();
  for (const s of before) prevSessions.set(s.sessionId, [...(prevSessions.get(s.sessionId) ?? []), s]);
  const volPrev = Math.max(...[...prevSessions.values()].map((ss) => volumeLoad(ss)));
  if (volNow > volPrev) out.push({ kind: 'session_volume', exerciseId, valueKg: volNow, previousKg: volPrev });

  return out;
}
