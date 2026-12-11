/**
 * Weekly coach summary: deterministic numbers the coach screen shows and later sends
 * to the language model as JSON. Leads with consistency (spec Part 3, rule 7).
 */
import { bestE1rm, setsPerMuscle, volumeLoad, weekStart, workingSets, type E1rmFormula } from './metrics';
import type { Exercise, LoggedSet, Muscle } from './types';

export const WEEKLY_SET_TARGET = 10; // Schoenfeld et al. 2017: >= 10 weekly sets per muscle

export interface SessionLite {
  id: string;
  startedAt: string;
}

export interface LiftChange {
  exerciseId: string;
  name: string;
  bestE1rmKg: number;
  previousBestE1rmKg: number | null;
}

export interface WeeklySummary {
  weekStart: string;
  sessions: number;
  sessionsLast4WeeksAvg: number;
  workingSets: number;
  volumeKg: number;
  volumeLastWeekKg: number;
  volumeChangePct: number | null;
  setsPerMuscle: Partial<Record<Muscle, number>>;
  musclesUnderTarget: Muscle[];
  liftChanges: LiftChange[];
}

const DAY = 86_400_000;

function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

export function weeklySummary(
  now: string,
  sessions: SessionLite[],
  sets: LoggedSet[],
  exercises: Exercise[],
  opts: { formula?: E1rmFormula; goal?: 'strength' | 'muscle' | 'general' } = {},
): WeeklySummary {
  const ws = weekStart(now);
  const prevWs = addDays(ws, -7);
  const inWeek = (iso: string, start: string) => weekStart(iso) === start;
  const byId = Object.fromEntries(exercises.map((e) => [e.id, e]));

  const weekSets = sets.filter((s) => inWeek(s.loggedAt, ws));
  const lastWeekSets = sets.filter((s) => inWeek(s.loggedAt, prevWs));
  const sessionsThisWeek = sessions.filter((s) => inWeek(s.startedAt, ws)).length;
  const fourWeeksAgo = addDays(ws, -28);
  const prior4 = sessions.filter((s) => {
    const w = weekStart(s.startedAt);
    return w >= fourWeeksAgo && w < ws;
  }).length;

  const volumeKg = volumeLoad(weekSets);
  const volumeLastWeekKg = volumeLoad(lastWeekSets);
  const perMuscle = setsPerMuscle(weekSets, byId);
  const trained = Object.keys(perMuscle) as Muscle[];
  const musclesUnderTarget =
    opts.goal === 'muscle' || opts.goal === undefined ? trained.filter((m) => (perMuscle[m] ?? 0) < WEEKLY_SET_TARGET).sort() : [];

  const liftChanges: LiftChange[] = [];
  const exIds = [...new Set(weekSets.map((s) => s.exerciseId))];
  for (const id of exIds) {
    const now_ = bestE1rm(
      weekSets.filter((s) => s.exerciseId === id),
      opts.formula,
    );
    if (now_ == null) continue;
    const prev = bestE1rm(
      sets.filter((s) => s.exerciseId === id && weekStart(s.loggedAt) < ws),
      opts.formula,
    );
    liftChanges.push({ exerciseId: id, name: byId[id]?.name ?? id, bestE1rmKg: now_, previousBestE1rmKg: prev });
  }
  liftChanges.sort((a, b) => b.bestE1rmKg - a.bestE1rmKg);

  return {
    weekStart: ws,
    sessions: sessionsThisWeek,
    sessionsLast4WeeksAvg: prior4 / 4,
    workingSets: workingSets(weekSets),
    volumeKg,
    volumeLastWeekKg,
    volumeChangePct: volumeLastWeekKg > 0 ? ((volumeKg - volumeLastWeekKg) / volumeLastWeekKg) * 100 : null,
    setsPerMuscle: perMuscle,
    musclesUnderTarget,
    liftChanges,
  };
}
