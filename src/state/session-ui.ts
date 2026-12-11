import { create } from 'zustand';

export interface Target {
  sets: number;
  repMin: number;
  repMax: number;
  targetRpe?: number | null;
}

/**
 * Exercises added to a session before any set is logged (sets themselves live in SQLite).
 * Also remembers "bench taken" swaps: swappedFor[newExerciseId] = originalExerciseId.
 */
interface SessionUi {
  planned: Record<string, string[]>;
  swappedFor: Record<string, Record<string, string>>;
  targets: Record<string, Record<string, Target>>;
  addExercise: (sessionId: string, exerciseId: string) => void;
  removeExercise: (sessionId: string, exerciseId: string) => void;
  swap: (sessionId: string, fromId: string, toId: string) => void;
  setPlan: (sessionId: string, items: ({ exerciseId: string } & Target)[]) => void;
}

export const useSessionUi = create<SessionUi>((set) => ({
  planned: {},
  swappedFor: {},
  targets: {},
  addExercise: (sid, id) => set((s) => ({ planned: { ...s.planned, [sid]: [...(s.planned[sid] ?? []).filter((x) => x !== id), id] } })),
  removeExercise: (sid, id) => set((s) => ({ planned: { ...s.planned, [sid]: (s.planned[sid] ?? []).filter((x) => x !== id) } })),
  swap: (sid, from, to) =>
    set((s) => {
      const list = s.planned[sid] ?? [];
      const original = s.swappedFor[sid]?.[from] ?? from;
      const idx = list.indexOf(from);
      const next = idx >= 0 ? list.map((x) => (x === from ? to : x)) : [...list, to];
      const t = s.targets[sid]?.[from];
      return {
        planned: { ...s.planned, [sid]: next.filter((x, i) => next.indexOf(x) === i) },
        swappedFor: { ...s.swappedFor, [sid]: { ...(s.swappedFor[sid] ?? {}), [to]: original } },
        targets: t ? { ...s.targets, [sid]: { ...(s.targets[sid] ?? {}), [to]: t } } : s.targets,
      };
    }),
  setPlan: (sid, items) =>
    set((s) => ({
      planned: { ...s.planned, [sid]: items.map((i) => i.exerciseId) },
      targets: {
        ...s.targets,
        [sid]: Object.fromEntries(
          items.map((i) => [i.exerciseId, { sets: i.sets, repMin: i.repMin, repMax: i.repMax, targetRpe: i.targetRpe ?? null }]),
        ),
      },
    })),
}));
