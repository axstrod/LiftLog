import { canNudge, comebackState, nextNudgeDate, usualGapDays } from '../comeback';

const d = (day: number) => new Date(Date.UTC(2026, 11, day, 10)).toISOString();

describe('comeback coach', () => {
  it('new users', () => expect(comebackState(d(10), [])).toEqual({ kind: 'new' }));
  it('on track when training on the usual rhythm', () => {
    expect(comebackState(d(10), [d(1), d(3), d(5), d(7), d(9)]).kind).toBe('on_track');
  });
  it('missed once 2+ days past the usual gap', () => {
    expect(comebackState(d(12), [d(1), d(3), d(5), d(7)])).toEqual({ kind: 'missed', daysSince: 5 });
  });
  it('long break after 14+ days suggests 90% loads', () => {
    expect(comebackState(d(25), [d(1), d(3), d(10)])).toEqual({ kind: 'long_break', daysSince: 15, loadFactor: 0.9 });
  });
  it('never more than one nudge in 3 days', () => {
    expect(canNudge(d(10), null)).toBe(true);
    expect(canNudge(d(10), d(8))).toBe(false);
    expect(canNudge(d(11), d(8))).toBe(true);
  });
});

describe('nudge scheduling', () => {
  it('usual gap is the median recent gap', () => {
    expect(usualGapDays([d(1), d(3), d(5), d(8)])).toBe(2);
    expect(usualGapDays([d(1)])).toBe(3);
  });
  it('nudges on the morning the user would count as missed, never sooner than 3 days', () => {
    const last = new Date(2026, 11, 8, 18, 30);
    const n = nextNudgeDate([d(2), d(4), d(6), d(8)], last);
    expect(n.getDate()).toBe(12);
    expect(n.getHours()).toBe(9);
    const daily = nextNudgeDate([d(5), d(6), d(7), d(8)], last);
    expect(daily.getDate()).toBe(11);
  });
});
