/**
 * Phase 4 groundwork: count reps from a time series of the bar's vertical position.
 * The camera layer (VisionCamera + plate/sleeve detector or wrist landmarks) will feed
 * samples here; this module is pure so it can be tuned against recorded sets.
 *
 * Spec Part 2B: smooth the signal, count one full down-and-up cycle as a rep, and only
 * count cycles that cover at least 60% of the first rep's range of motion. Part 2A: a set
 * ends when the bar has been still for 3 seconds.
 *
 * y is "up is bigger" (flip image coordinates before calling). Units are arbitrary (pixels).
 */

export interface Sample {
  t: number; // milliseconds
  y: number;
}

export interface RepCountOptions {
  /** Moving-average window in samples. */
  smoothWindow: number;
  /** A cycle must cover this fraction of the first rep's range of motion. */
  minRomFraction: number;
  /** Ignore movements smaller than this (absolute units) when finding the first rep. */
  minAbsoluteRom: number;
  /** Bar still (range under `stillTolerance`) this long = set over. */
  stillMs: number;
  stillTolerance: number;
}

export const DEFAULT_REP_OPTIONS: RepCountOptions = {
  smoothWindow: 5,
  minRomFraction: 0.6,
  minAbsoluteRom: 20,
  stillMs: 3000,
  stillTolerance: 8,
};

export interface RepResult {
  reps: number;
  /** Range of motion of each counted rep. */
  roms: number[];
  /** Time (ms) of the top of each counted rep. */
  repTimes: number[];
  /** True once the bar has been still for `stillMs` after at least one rep. */
  setEnded: boolean;
  /** 0-1: how consistent the counted reps' range of motion is (low = check the count). */
  confidence: number;
}

export function smooth(samples: Sample[], window: number): Sample[] {
  if (window <= 1) return samples;
  const out: Sample[] = [];
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i].y;
    if (i >= window) sum -= samples[i - window].y;
    const n = Math.min(i + 1, window);
    out.push({ t: samples[i].t, y: sum / n });
  }
  return out;
}

/** Alternating turning points (local extremes) that differ by at least `minMove`. */
function turningPoints(s: Sample[], minMove: number): { t: number; y: number; kind: 'top' | 'bottom' }[] {
  const pts: { t: number; y: number; kind: 'top' | 'bottom' }[] = [];
  if (s.length < 2) return pts;
  let cand = s[0];
  let dir: 'up' | 'down' | null = null;
  for (let i = 1; i < s.length; i++) {
    const p = s[i];
    if (dir === null) {
      if (p.y - cand.y >= minMove) {
        pts.push({ ...cand, kind: 'bottom' });
        dir = 'up';
        cand = p;
      } else if (cand.y - p.y >= minMove) {
        pts.push({ ...cand, kind: 'top' });
        dir = 'down';
        cand = p;
      } else if (Math.abs(p.y - s[0].y) < minMove) {
        // still settling; keep the start as the candidate
      }
      continue;
    }
    if (dir === 'up') {
      if (p.y >= cand.y) cand = p;
      else if (cand.y - p.y >= minMove) {
        pts.push({ ...cand, kind: 'top' });
        dir = 'down';
        cand = p;
      }
    } else {
      if (p.y <= cand.y) cand = p;
      else if (p.y - cand.y >= minMove) {
        pts.push({ ...cand, kind: 'bottom' });
        dir = 'up';
        cand = p;
      }
    }
  }
  pts.push({ ...cand, kind: dir === 'up' ? 'top' : 'bottom' });
  return pts;
}

/**
 * Count reps. A rep = top -> bottom -> top (bench, squat, OHP start at the top) or
 * bottom -> top -> bottom (deadlift, row start on the floor).
 */
export function countReps(samples: Sample[], opts: Partial<RepCountOptions> = {}): RepResult {
  const o = { ...DEFAULT_REP_OPTIONS, ...opts };
  const s = smooth(samples, o.smoothWindow);
  const pts = turningPoints(s, o.minAbsoluteRom);

  // Each rep has one turning point "in the middle" of the movement: the bottom for lifts that
  // start at the top (bench, squat, OHP) and the top for lifts that start on the floor
  // (deadlift, row). Pivot on the opposite of the first turning point; a rep's range of motion
  // is the smaller of the two moves either side of its pivot.
  const pivot = pts[0]?.kind === 'bottom' ? 'top' : 'bottom';
  const cycles: { rom: number; t: number }[] = [];
  for (let i = 1; i < pts.length - 1; i++) {
    if (pts[i].kind !== pivot) continue;
    const before = Math.abs(pts[i].y - pts[i - 1].y);
    const after = Math.abs(pts[i + 1].y - pts[i].y);
    cycles.push({ rom: Math.min(before, after), t: pts[i + 1].t });
  }

  const first = cycles.find((c) => c.rom >= o.minAbsoluteRom);
  const threshold = first ? first.rom * o.minRomFraction : Infinity;
  const counted = cycles.filter((c) => c.rom >= threshold);

  // Set end: bar still for stillMs at the end of the series, after at least one rep.
  let setEnded = false;
  if (counted.length > 0 && samples.length > 0) {
    const end = samples[samples.length - 1].t;
    const tail = samples.filter((p) => p.t >= end - o.stillMs);
    const span = Math.max(...tail.map((p) => p.y)) - Math.min(...tail.map((p) => p.y));
    setEnded =
      tail.length > 1 &&
      end - tail[0].t >= o.stillMs * 0.95 &&
      span <= o.stillTolerance &&
      tail[0].t > counted[counted.length - 1].t - o.stillMs;
  }

  const roms = counted.map((c) => c.rom);
  const mean = roms.length ? roms.reduce((a, b) => a + b, 0) / roms.length : 0;
  const sd = roms.length ? Math.sqrt(roms.reduce((a, b) => a + (b - mean) ** 2, 0) / roms.length) : 0;
  const confidence = roms.length ? Math.max(0, Math.min(1, 1 - sd / (mean || 1))) : 0;

  return { reps: counted.length, roms, repTimes: counted.map((c) => c.t), setEnded, confidence };
}
