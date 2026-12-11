import { trainingCalendar } from '../calendar';

describe('training calendar', () => {
  const now = '2026-12-10T12:00:00Z'; // Thursday
  it('builds Monday-first weeks ending this week', () => {
    const cols = trainingCalendar(now, [], 2);
    expect(cols).toHaveLength(2);
    expect(cols[1][0].date).toBe('2026-12-07');
    expect(cols[0][0].date).toBe('2026-11-30');
    expect(cols[1][3]).toMatchObject({ date: '2026-12-10', future: false });
    expect(cols[1][4].future).toBe(true);
  });
  it('counts workouts per day', () => {
    const cols = trainingCalendar(now, ['2026-12-08T09:00:00Z', '2026-12-08T12:00:00Z', '2026-12-01T09:00:00Z'], 2);
    expect(cols[1][1].workouts).toBe(2);
    expect(cols[0][1].workouts).toBe(1);
  });
  // CI also runs the suite with TZ=America/Los_Angeles, where this test is active.
  const inLosAngeles = Intl.DateTimeFormat().resolvedOptions().timeZone === 'America/Los_Angeles';
  (inLosAngeles ? it : it.skip)('puts an evening workout on the local day, not the UTC day', () => {
    // 7 PM Tuesday 8 Dec in Los Angeles = 03:00 UTC Wednesday.
    const cols = trainingCalendar('2026-12-10T20:00:00Z', ['2026-12-09T03:00:00Z'], 1);
    expect(cols[0][1]).toMatchObject({ date: '2026-12-08', workouts: 1 });
    expect(cols[0][2].workouts).toBe(0);
  });
});
