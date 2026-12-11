import { recordsForSession } from '../records';
import { weeklySummary } from '../summary';
import { SEED_EXERCISES } from '@/data/exercises';
import type { LoggedSet } from '../types';

let i = 0;
const s = (sessionId: string, day: string, weightKg: number, reps: number, extra: Partial<LoggedSet> = {}): LoggedSet => ({
  id: `x${i++}`,
  sessionId,
  exerciseId: 'bench_press',
  order: i,
  setType: 'working',
  weightKg,
  reps,
  captureMethod: 'manual',
  loggedAt: `${day}T10:00:${String(i % 60).padStart(2, '0')}Z`,
  ...extra,
});

describe('personal records', () => {
  const history = [s('a', '2026-12-01', 100, 5), s('a', '2026-12-01', 100, 5), s('a', '2026-12-01', 90, 8)];
  it('no records on the first session', () => {
    expect(recordsForSession('a', history)).toEqual([]);
  });
  it('detects rep max, e1RM and session volume PRs', () => {
    const all = [...history, s('b', '2026-12-04', 102.5, 5), s('b', '2026-12-04', 102.5, 5), s('b', '2026-12-04', 90, 8)];
    const kinds = recordsForSession('b', all).map((r) => `${r.kind}${r.reps ?? ''}`);
    expect(kinds).toEqual(['rep_max5', 'e1rm', 'session_volume']);
  });
  it('ignores warm-ups', () => {
    const all = [...history, s('b', '2026-12-04', 120, 5, { setType: 'warmup' })];
    expect(recordsForSession('b', all)).toEqual([]);
  });
});

describe('weekly summary', () => {
  const sessions = [
    { id: 'w0', startedAt: '2026-11-30T10:00:00Z' }, // previous week (Mon 30 Nov)
    { id: 'a', startedAt: '2026-12-07T10:00:00Z' },
    { id: 'b', startedAt: '2026-12-09T10:00:00Z' },
  ];
  const sets = [
    s('w0', '2026-11-30', 100, 5),
    s('a', '2026-12-07', 100, 5),
    s('a', '2026-12-07', 100, 5),
    s('b', '2026-12-09', 105, 5),
    s('b', '2026-12-09', 40, 10, { setType: 'warmup' }),
  ];
  const sum = weeklySummary('2026-12-10T12:00:00Z', sessions, sets, SEED_EXERCISES);
  it('counts this week only', () => {
    expect(sum.weekStart).toBe('2026-12-07');
    expect(sum.sessions).toBe(2);
    expect(sum.workingSets).toBe(3);
    expect(sum.volumeKg).toBe(1525);
    expect(sum.volumeLastWeekKg).toBe(500);
    expect(sum.volumeChangePct).toBeCloseTo(205, 6);
    expect(sum.sessionsLast4WeeksAvg).toBe(0.25);
  });
  it('flags muscles under 10 weekly sets for muscle goals', () => {
    expect(sum.setsPerMuscle.chest).toBe(3);
    expect(sum.musclesUnderTarget).toContain('chest');
    expect(weeklySummary('2026-12-10T12:00:00Z', sessions, sets, SEED_EXERCISES, { goal: 'strength' }).musclesUnderTarget).toEqual([]);
  });
  it('reports e1RM change vs earlier weeks', () => {
    expect(sum.liftChanges[0].exerciseId).toBe('bench_press');
    expect(sum.liftChanges[0].bestE1rmKg).toBeCloseTo(122.5, 6);
    expect(sum.liftChanges[0].previousBestE1rmKg).toBeCloseTo(116.667, 3);
  });
});
