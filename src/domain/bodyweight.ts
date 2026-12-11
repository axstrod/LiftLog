import type { BodyweightEntry } from './types';

/**
 * 7-day moving average ending on `asOf` (inclusive): mean of entries dated within the
 * 7 calendar days up to and including asOf. Returns null if there are none.
 */
export function sevenDayAverage(entries: BodyweightEntry[], asOf: string): number | null {
  const end = Date.parse(`${asOf.slice(0, 10)}T00:00:00Z`);
  const start = end - 6 * 86_400_000;
  const inWindow = entries.filter((e) => {
    const t = Date.parse(`${e.date}T00:00:00Z`);
    return t >= start && t <= end;
  });
  if (inWindow.length === 0) return null;
  return inWindow.reduce((s, e) => s + e.weightKg, 0) / inWindow.length;
}

/** Latest 7-day average: anchored on the most recent entry. */
export function currentBodyweight(entries: BodyweightEntry[]): number | null {
  if (entries.length === 0) return null;
  const latest = entries.reduce((a, b) => (a.date > b.date ? a : b));
  return sevenDayAverage(entries, latest.date);
}
