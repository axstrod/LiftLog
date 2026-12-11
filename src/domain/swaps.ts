import type { Equipment, Exercise } from './types';

/**
 * "Bench taken" swap: rank equivalent exercises for `current`.
 * Rules: same movement pattern AND same primary muscle, different exercise, and not
 * blocked equipment. Ranked by how often the user has done it, then by shared
 * secondary muscles, then by name.
 */
export function suggestSwaps(
  current: Exercise,
  library: Exercise[],
  opts: { timesDone?: Record<string, number>; unavailableEquipment?: Equipment[]; limit?: number } = {},
): Exercise[] {
  const done = opts.timesDone ?? {};
  const blocked = new Set(opts.unavailableEquipment ?? []);
  const shared = (e: Exercise) => e.secondaryMuscles.filter((m) => current.secondaryMuscles.includes(m)).length;
  return library
    .filter(
      (e) =>
        e.id !== current.id &&
        e.movementPattern === current.movementPattern &&
        e.primaryMuscle === current.primaryMuscle &&
        !blocked.has(e.equipment),
    )
    .sort(
      (a, b) =>
        (done[b.id] ?? 0) - (done[a.id] ?? 0) ||
        Number(b.equipment !== current.equipment) - Number(a.equipment !== current.equipment) ||
        shared(b) - shared(a) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, opts.limit ?? 5);
}
