/**
 * Consistency calendar: one cell per day for the last N weeks, Monday-first columns,
 * like a contribution grid. Uses the phone's local dates, so an evening workout lands
 * on the day the lifter did it (stored timestamps are UTC).
 */
import { localDate } from './metrics';

export interface CalendarDay {
  date: string; // local YYYY-MM-DD
  workouts: number;
  future: boolean;
}

/** Returns `weeks` columns, each with 7 days Monday..Sunday; the last column is the current week. */
export function trainingCalendar(now: string, sessionStarts: string[], weeks = 12): CalendarDay[][] {
  const counts = new Map<string, number>();
  for (const s of sessionStarts) {
    const k = localDate(s);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const t = new Date(now);
  const today = localDate(t);
  const mondayOffset = (t.getDay() + 6) % 7;
  const cols: CalendarDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: CalendarDay[] = [];
    for (let d = 0; d < 7; d++) {
      // Calendar arithmetic on local dates (DST-safe, unlike adding 24h).
      const day = new Date(t.getFullYear(), t.getMonth(), t.getDate() - mondayOffset - (weeks - 1 - w) * 7 + d);
      const date = localDate(day);
      col.push({ date, workouts: counts.get(date) ?? 0, future: date > today });
    }
    cols.push(col);
  }
  return cols;
}
