import {
  bestE1rm,
  e1rm,
  effortAdjustedE1rm,
  hardSets,
  relativeIntensity,
  relativeStrength,
  rirOf,
  setsPerMuscle,
  totalSets,
  trendPerWeek,
  volumeLoad,
  weekStart,
  workingSets,
} from '../metrics';
import type { Exercise, LoggedSet } from '../types';

let n = 0;
const set = (p: Partial<LoggedSet>): LoggedSet => ({
  id: `s${n++}`,
  sessionId: 'w1',
  exerciseId: 'bench',
  order: n,
  setType: 'working',
  weightKg: 100,
  reps: 5,
  captureMethod: 'manual',
  loggedAt: '2026-12-07T10:00:00Z',
  ...p,
});

describe('worked example from the spec (3 x 100 kg x 5, last set RPE 8, 80 kg bodyweight)', () => {
  const sets = [set({}), set({}), set({ rpe: 8 })];
  it('volume load = 1,500 kg', () => expect(volumeLoad(sets)).toBe(1500));
  it('Epley e1RM = 116.7 kg', () => expect(e1rm(100, 5, 'epley')).toBeCloseTo(116.667, 3));
  it('Brzycki e1RM = 112.5 kg', () => expect(e1rm(100, 5, 'brzycki')).toBeCloseTo(112.5, 6));
  it('effort-adjusted Epley = 123.3 kg', () =>
    expect(effortAdjustedE1rm(sets[2], 'epley')).toBeCloseTo(123.333, 3));
  it('relative strength = 1.46x', () => expect(relativeStrength(e1rm(100, 5)!, 80)).toBeCloseTo(1.458, 3));
});

describe('e1rm', () => {
  it('r = 1 returns the weight for both formulas', () => {
    expect(e1rm(140, 1, 'epley')).toBe(140);
    expect(e1rm(140, 1, 'brzycki')).toBe(140);
  });
  it('Epley and Brzycki agree at 10 reps', () => {
    expect(e1rm(100, 10, 'epley')).toBeCloseTo(e1rm(100, 10, 'brzycki')!, 6);
  });
  it('Epley is higher than Brzycki below 10 reps', () => {
    expect(e1rm(100, 6, 'epley')!).toBeGreaterThan(e1rm(100, 6, 'brzycki')!);
  });
  it('rejects reps above 10, zero reps, fractional reps and non-positive weight', () => {
    expect(e1rm(100, 11)).toBeNull();
    expect(e1rm(100, 0)).toBeNull();
    expect(e1rm(100, 2.5)).toBeNull();
    expect(e1rm(0, 5)).toBeNull();
    expect(e1rm(-10, 5)).toBeNull();
  });
});

describe('effort adjustment', () => {
  it('derives RIR from RPE; explicit RIR wins', () => {
    expect(rirOf({ rpe: 8.5 })).toBe(1.5);
    expect(rirOf({ rpe: 8, rir: 1 })).toBe(1);
    expect(rirOf({})).toBeNull();
  });
  it('is not applied when RIR > 3 or missing', () => {
    expect(effortAdjustedE1rm({ weightKg: 100, reps: 5, rir: 4 })).toBeCloseTo(116.667, 3);
    expect(effortAdjustedE1rm({ weightKg: 100, reps: 5 })).toBeCloseTo(116.667, 3);
  });
  it('caps reps + RIR at 10', () => {
    expect(effortAdjustedE1rm({ weightKg: 100, reps: 9, rir: 3 })).toBeCloseTo(e1rm(100, 10)!, 6);
  });
});

describe('set counting and warm-ups', () => {
  const sets = [
    set({ setType: 'warmup', weightKg: 40, reps: 10 }),
    set({ setType: 'warmup', weightKg: 60, reps: 5 }),
    set({ rpe: 9 }),
    set({ rpe: 5 }), // RIR 5: working, not hard
    set({ setType: 'drop', weightKg: 80, reps: 8 }),
  ];
  it('warm-ups never change working sets, volume or e1RM', () => {
    expect(totalSets(sets)).toBe(5);
    expect(workingSets(sets)).toBe(3);
    expect(volumeLoad(sets)).toBe(100 * 5 * 2 + 80 * 8);
    expect(bestE1rm([set({ setType: 'warmup', weightKg: 200, reps: 1 }), set({})])).toBeCloseTo(116.667, 3);
  });
  it('hard sets exclude RIR > 4 but include sets with no effort logged', () => {
    expect(hardSets(sets)).toBe(2);
  });
  it('zero-rep sets add no volume and no e1RM', () => {
    expect(volumeLoad([set({ reps: 0 })])).toBe(0);
    expect(bestE1rm([set({ reps: 0 })])).toBeNull();
  });
});

describe('bodyweight exercises', () => {
  it('adds bodyweight to the load, and handles assistance', () => {
    const pullup = { usesBodyweight: true };
    expect(volumeLoad([set({ weightKg: 10, reps: 5 })], { exercise: pullup, bodyweightKg: 80 })).toBe(450);
    expect(volumeLoad([set({ weightKg: -20, reps: 5 })], { exercise: pullup, bodyweightKg: 80 })).toBe(300);
  });
});

describe('sets per muscle', () => {
  const ex: Record<string, Exercise> = {
    bench: {
      id: 'bench',
      name: 'Bench Press',
      equipment: 'barbell',
      primaryMuscle: 'chest',
      secondaryMuscles: ['triceps', 'front_delts'],
      movementPattern: 'horizontal_press',
      usesBodyweight: false,
      cameraSupported: true,
      isCustom: false,
    },
  };
  it('counts 1 for primary and 0.5 for secondary muscles, ignoring warm-ups', () => {
    const r = setsPerMuscle([set({}), set({}), set({ setType: 'warmup' })], ex);
    expect(r).toEqual({ chest: 2, triceps: 1, front_delts: 1 });
  });
});

describe('misc', () => {
  it('relative intensity', () => {
    expect(relativeIntensity(90, 120)).toBeCloseTo(75, 6);
    expect(relativeIntensity(90, 0)).toBeNull();
  });
  it('weekStart returns Monday', () => {
    expect(weekStart('2026-12-10T23:00:00Z')).toBe('2026-12-07'); // Thursday
    expect(weekStart('2026-12-13T12:00:00Z')).toBe('2026-12-07'); // Sunday
    expect(weekStart('2026-12-14T00:00:00Z')).toBe('2026-12-14'); // Monday
  });
  it('trend per week from a steady +1 kg every 7 days', () => {
    const pts = [0, 1, 2, 3].map((i) => ({
      date: new Date(Date.UTC(2026, 10, 1 + 7 * i)).toISOString(),
      value: 100 + i,
    }));
    expect(trendPerWeek(pts)).toBeCloseTo(1, 6);
    expect(trendPerWeek(pts.slice(0, 1))).toBeNull();
  });
});
