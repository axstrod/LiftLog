import { buildCoachPayload, checkCoachReply, coachUserMessage } from '../coach-chat';
import type { WeeklySummary } from '../summary';

const summary: WeeklySummary = {
  weekStart: '2026-12-07',
  sessions: 3,
  sessionsLast4WeeksAvg: 2.75,
  workingSets: 42,
  volumeKg: 10000,
  volumeLastWeekKg: 9000,
  volumeChangePct: 11.11,
  setsPerMuscle: { chest: 12, triceps: 6 },
  musclesUnderTarget: ['triceps'],
  liftChanges: [{ exerciseId: 'bench_press', name: 'Bench press', bestE1rmKg: 100, previousBestE1rmKg: 97.5 }],
};
const notes = {
  stalled: [{ exerciseId: 'squat', name: 'Back squat', bestE1rmKg: 140, avgRir: 0.5, advice: 'deload' as const, deloadKg: 117.5 }],
  relativeStrength: [{ exerciseId: 'bench_press', name: 'Bench press', ratio: 1.25 }],
};
const base = { goal: 'strength' as const, experience: 'intermediate', bodyweightKg: 80, daysSinceLastWorkout: 1, summary, notes };

describe('coach chat payload', () => {
  it('keeps kg numbers as computed', () => {
    const p = buildCoachPayload({ ...base, unit: 'kg' });
    expect(p.lifts[0]).toEqual({ name: 'Bench press', bestE1rm: 100, previousBestE1rm: 97.5 });
    expect(p.stalled[0].deloadWeight).toBe(117.5);
    expect(p.thisWeek).toMatchObject({ workoutsPerWeekLast4: 2.8, volume: 10000, volumeChangePct: 11 });
  });

  it('converts to lb so the model never has to', () => {
    const p = buildCoachPayload({ ...base, unit: 'lb' });
    expect(p.lifts[0].bestE1rm).toBe(220.5);
    expect(p.bodyweight).toBe(176.4);
    expect(p.thisWeek.volume).toBe(22046);
  });

  it('puts facts and question in the user message', () => {
    const msg = coachUserMessage(buildCoachPayload({ ...base, unit: 'kg' }), '  why is my squat stuck? ');
    expect(msg).toContain('"deloadWeight":117.5');
    expect(msg.endsWith('why is my squat stuck?')).toBe(true);
  });
});

describe('coach reply check', () => {
  const p = buildCoachPayload({ ...base, unit: 'kg' });
  it('accepts replies that only use supplied numbers', () => {
    expect(checkCoachReply('Your bench e1RM is up to 100 kg from 97.5. Try one lighter squat week at 117.5 kg.', p).ok).toBe(true);
  });
  it('rejects invented numbers', () => {
    expect(checkCoachReply('Add 2.5 kg and aim for 105 next week.', p)).toMatchObject({ ok: false, unknownNumbers: ['2.5', '105'] });
  });
});
