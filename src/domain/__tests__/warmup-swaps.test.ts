import { retagSession, suggestSetType, warmupRamp } from '../warmup';
import { suggestSwaps } from '../swaps';
import type { Exercise } from '../types';

describe('warm-up tagging (60% convention)', () => {
  it('pre-tags light sets as warm-ups', () => {
    expect(suggestSetType(50, [{ weightKg: 100 }])).toBe('warmup');
    expect(suggestSetType(60, [{ weightKg: 100 }])).toBe('working');
    expect(suggestSetType(100, [])).toBe('working');
  });
  it('retags earlier sets when a heavier set arrives, but keeps user tags', () => {
    const r = retagSession([
      { weightKg: 60, setType: 'working' as const },
      { weightKg: 60, setType: 'working' as const, userTagged: true },
      { weightKg: 120, setType: 'working' as const },
    ]);
    expect(r.map((s) => s.setType)).toEqual(['warmup', 'working', 'working']);
  });
  it('ramp toward 100 kg', () => {
    expect(warmupRamp(100)).toEqual([
      { weightKg: 20, reps: 10 },
      { weightKg: 40, reps: 5 },
      { weightKg: 60, reps: 3 },
      { weightKg: 80, reps: 2 },
    ]);
    expect(warmupRamp(20)).toEqual([]);
  });
});

const ex = (id: string, p: Partial<Exercise>): Exercise => ({
  id,
  name: id,
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: ['triceps', 'front_delts'],
  movementPattern: 'horizontal_press',
  usesBodyweight: false,
  cameraSupported: false,
  isCustom: false,
  ...p,
});

describe('bench-taken swaps', () => {
  const bench = ex('bench', {});
  const lib = [
    bench,
    ex('db_bench', { equipment: 'dumbbell' }),
    ex('machine_press', { equipment: 'machine' }),
    ex('smith_bench', { equipment: 'machine', secondaryMuscles: [] }),
    ex('ohp', { movementPattern: 'vertical_press', primaryMuscle: 'front_delts' }),
    ex('fly', { movementPattern: 'isolation' }),
  ];
  it('only offers same pattern + primary muscle, never itself', () => {
    const ids = suggestSwaps(bench, lib).map((e) => e.id);
    expect(ids).not.toContain('bench');
    expect(ids).not.toContain('ohp');
    expect(ids).not.toContain('fly');
    expect(ids).toEqual(['db_bench', 'machine_press', 'smith_bench']);
  });
  it('ranks exercises the user has done before first', () => {
    expect(suggestSwaps(bench, lib, { timesDone: { smith_bench: 3 } })[0].id).toBe('smith_bench');
  });
  it('skips unavailable equipment', () => {
    expect(suggestSwaps(bench, lib, { unavailableEquipment: ['dumbbell'] }).map((e) => e.id)).not.toContain('db_bench');
  });
});
