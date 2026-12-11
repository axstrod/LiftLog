/**
 * Comeback coach rules (spec Part 3, rule 6). App heuristics, tune with real use.
 */
export const LONG_BREAK_DAYS = 14;
export const COMEBACK_LOAD_FACTOR = 0.9;
export const NUDGE_MIN_GAP_DAYS = 3;

export type ComebackState =
  | { kind: 'new' }
  | { kind: 'on_track'; daysSince: number }
  | { kind: 'missed'; daysSince: number }
  | { kind: 'long_break'; daysSince: number; loadFactor: number };

const DAY = 86_400_000;

/**
 * `expectedGapDays` = how often the user usually trains (median gap between their last
 * sessions, default 3). "missed" once the gap is 2 days past their usual rhythm.
 */
export function comebackState(nowIso: string, sessionStarts: string[]): ComebackState {
  if (sessionStarts.length === 0) return { kind: 'new' };
  const sorted = [...sessionStarts].sort();
  const last = Date.parse(sorted[sorted.length - 1]);
  const daysSince = Math.floor((Date.parse(nowIso) - last) / DAY);
  if (daysSince >= LONG_BREAK_DAYS) return { kind: 'long_break', daysSince, loadFactor: COMEBACK_LOAD_FACTOR };
  const gaps = sorted
    .slice(-6)
    .map((t, i, a) => (i === 0 ? null : (Date.parse(t) - Date.parse(a[i - 1])) / DAY))
    .filter((g): g is number => g != null)
    .sort((a, b) => a - b);
  const usual = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 3;
  return daysSince > Math.max(usual, 1) + 2 ? { kind: 'missed', daysSince } : { kind: 'on_track', daysSince };
}

/** Whether a nudge may be sent now: never more than one in any 3 days. */
export function canNudge(nowIso: string, lastNudgeIso: string | null): boolean {
  if (!lastNudgeIso) return true;
  return Date.parse(nowIso) - Date.parse(lastNudgeIso) >= NUDGE_MIN_GAP_DAYS * DAY;
}
