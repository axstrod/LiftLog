import { coachNotes } from '../coach-notes';
import type { Exercise, LoggedSet } from '../types';

const ex = (id: string, p: Partial<Exercise> = {}): Exercise => ({
  id,
  name: id,
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  movementPattern: 'horizontal_press',
  usesBodyweight: false,
  cameraSupported: false,
  isCustom: false,
  ...p,
});

let i = 0;
const set = (exerciseId: string, date: string, weightKg: number, reps: number, p: Partial<LoggedSet> = {}): LoggedSet => ({
  id: `n${i++}`,
  sessionId: date,
  exerciseId,
  order: i,
  setType: 'working',
  weightKg,
  reps,
  captureMethod: 'manual',
  loggedAt: `${date}T10:00:00Z`,
  ...p,
});

// Mondays: best in week 1, then three flat weeks = stalled.
const weeks = ['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'];
const now = '2026-12-02T12:00:00Z';

describe('coach notes', () => {
  it('flags a stalled lift and suggests a deload when sets were near failure', () => {
    const sets = [set('bench', weeks[0], 100, 5, { rir: 1 }), ...weeks.slice(1).map((d) => set('bench', d, 100, 4, { rir: 0 }))];
    const n = coachNotes(now, sets, [ex('bench')]);
    expect(n.stalled).toHaveLength(1);
    expect(n.stalled[0]).toMatchObject({ exerciseId: 'bench', advice: 'deload', deloadKg: 90 });
  });

  it('suggests pushing harder when stalled with reps in reserve', () => {
    const sets = [set('bench', weeks[0], 100, 5), ...weeks.slice(1).map((d) => set('bench', d, 100, 4, { rpe: 6 }))];
    expect(coachNotes(now, sets, [ex('bench')]).stalled[0]).toMatchObject({ advice: 'push_harder', deloadKg: null });
  });

  it('suggests a rep-range change when effort is unknown or moderate', () => {
    const sets = [set('bench', weeks[0], 100, 5), ...weeks.slice(1).map((d) => set('bench', d, 100, 4))];
    expect(coachNotes(now, sets, [ex('bench')]).stalled[0].advice).toBe('change_reps');
  });

  it('ignores progressing lifts and lifts not trained in the last 4 weeks', () => {
    const progressing = weeks.map((d, k) => set('bench', d, 100 + k * 2.5, 5));
    const old = ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28'].map((d) => set('squat', d, 140, 5));
    const n = coachNotes(now, [...progressing, ...old], [ex('bench'), ex('squat', { movementPattern: 'squat' })]);
    expect(n.stalled).toEqual([]);
  });

  it('reports relative strength for big barbell lifts only', () => {
    const sets = [set('bench', weeks[3], 100, 1), set('curl', weeks[3], 40, 1), set('dip', weeks[3], 20, 1)];
    const n = coachNotes(now, sets, [ex('bench'), ex('curl', { movementPattern: 'isolation' }), ex('dip', { usesBodyweight: true })], {
      bodyweightKg: 80,
    });
    expect(n.relativeStrength).toEqual([{ exerciseId: 'bench', name: 'bench', ratio: 1.25 }]);
  });

  it('skips relative strength without a bodyweight', () => {
    expect(coachNotes(now, [set('bench', weeks[3], 100, 1)], [ex('bench')]).relativeStrength).toEqual([]);
  });
});
