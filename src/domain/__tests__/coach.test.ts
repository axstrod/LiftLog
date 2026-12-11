import { doubleProgression, isStalled, numbersNotInPayload, rpeAdjustment } from '../coach';
import type { LoggedSet } from '../types';

let i = 0;
const s = (weightKg: number, reps: number, p: Partial<LoggedSet> = {}): LoggedSet => ({
  id: `c${i++}`,
  sessionId: 'a',
  exerciseId: 'bench_press',
  order: i,
  setType: 'working',
  weightKg,
  reps,
  captureMethod: 'manual',
  loggedAt: '2026-12-01T10:00:00Z',
  ...p,
});

describe('double progression', () => {
  const range = { repMin: 6, repMax: 8, targetRpe: 8 };
  it('adds the increment when all top sets hit the top of the range', () => {
    expect(doubleProgression([s(100, 8), s(100, 8), s(100, 8, { rpe: 8 })], range, 2.5)).toMatchObject({
      kind: 'increase',
      weightKg: 102.5,
    });
  });
  it('holds when a set fell short or was too hard', () => {
    expect(doubleProgression([s(100, 8), s(100, 7)], range, 2.5)).toMatchObject({ kind: 'hold', weightKg: 100 });
    expect(doubleProgression([s(100, 8, { rpe: 9.5 })], range, 2.5)).toMatchObject({ kind: 'hold' });
  });
  it('ignores warm-ups and returns null with no working sets', () => {
    expect(doubleProgression([s(60, 3, { setType: 'warmup' })], range, 2.5)).toBeNull();
  });
});

describe('RPE load adjustment (2% per 0.5 RPE)', () => {
  const target = { low: 6, high: 8 };
  it('no change inside the range', () => expect(rpeAdjustment(100, 7, target, 2.5)).toBeNull());
  it('RPE 9 (1 above) lowers ~4%', () => expect(rpeAdjustment(100, 9, target, 2.5)).toMatchObject({ kind: 'decrease', weightKg: 95 }));
  it('RPE 5 (1 below) raises ~4%', () => expect(rpeAdjustment(100, 5, target, 2.5)).toMatchObject({ kind: 'increase', weightKg: 105 }));
  it('always moves at least one plate step', () => expect(rpeAdjustment(40, 8.5, target, 2.5)).toMatchObject({ weightKg: 37.5 }));
});

describe('stall detection', () => {
  const week = (d: string, w: number) => s(w, 5, { loggedAt: `${d}T10:00:00Z` });
  it('needs 3 weeks without a new best', () => {
    expect(isStalled([week('2026-11-02', 100), week('2026-11-09', 100), week('2026-11-16', 97.5), week('2026-11-23', 100)])).toBe(true);
    expect(isStalled([week('2026-11-02', 100), week('2026-11-09', 100), week('2026-11-16', 102.5), week('2026-11-23', 100)])).toBe(false);
    expect(isStalled([week('2026-11-02', 100), week('2026-11-09', 100)])).toBe(false);
  });
});

describe('coach reply number check', () => {
  const payload = { volumeKg: 1525, bestE1rmKg: 122.4999, lift: 'Bench Press', note: 'target 10 sets' };
  it('passes numbers from the payload and small counts', () => {
    expect(numbersNotInPayload('Volume was 1,525 kg, your e1RM is 122.5 kg. Do 3 sets.', payload)).toEqual([]);
  });
  it('flags invented numbers', () => {
    expect(numbersNotInPayload('Try 130 kg next week, about 15% more.', payload)).toEqual(['130', '15']);
  });
});
