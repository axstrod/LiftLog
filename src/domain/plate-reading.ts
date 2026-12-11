/**
 * Plate reading (Phase 4 groundwork). A camera model will report the plates it sees on
 * each sleeve as colour + size classes; this turns those detections into a load and
 * decides whether to trust it. Pure and camera-agnostic, like rep-counter.ts.
 *
 * Default colours follow the IWF code for calibrated kg plates:
 * 25 red, 20 blue, 15 yellow, 10 green, 5 white (bumpers),
 * 2.5 red, 2 blue, 1.5 yellow, 1 green, 0.5 white (change plates).
 * Many commercial gyms use all-black or non-standard colours, so the gym's own map wins,
 * and a black or unknown plate is never guessed.
 */
import type { PlateStock } from './plates';

export type PlateColour = 'red' | 'blue' | 'yellow' | 'green' | 'white' | 'black' | 'grey' | 'unknown';
export type PlateSize = 'large' | 'small';

export interface PlateDetection {
  colour: PlateColour;
  size: PlateSize;
  /** Model confidence 0-1. */
  confidence: number;
}

export type ColourMap = Partial<Record<`${PlateColour}:${PlateSize}`, number>>;

export const IWF_COLOURS: ColourMap = {
  'red:large': 25,
  'blue:large': 20,
  'yellow:large': 15,
  'green:large': 10,
  'white:large': 5,
  'red:small': 2.5,
  'blue:small': 2,
  'yellow:small': 1.5,
  'green:small': 1,
  'white:small': 0.5,
};

/** Below this, a detection is treated as unreadable. */
export const MIN_CONFIDENCE = 0.6;

export type PlateReading =
  | { ok: true; totalKg: number; perSideKg: number; perSide: number[] }
  /** The user is asked to confirm; `guessKg` is shown pre-filled when there is one. */
  | { ok: false; reason: 'unreadable' | 'sides_differ' | 'not_in_inventory' | 'no_plates_seen'; guessKg: number | null };

function sideWeights(dets: PlateDetection[], map: ColourMap): number[] | null {
  const out: number[] = [];
  for (const d of dets) {
    const w = map[`${d.colour}:${d.size}`];
    if (w == null || d.confidence < MIN_CONFIDENCE) return null;
    out.push(w);
  }
  return out.sort((a, b) => b - a);
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 0.005);

/**
 * Read the bar. `right` may be null when only one sleeve is visible (side-on camera);
 * the app then assumes a symmetric load, as lifters do.
 */
export function readPlates(
  left: PlateDetection[],
  right: PlateDetection[] | null,
  opts: { barKg: number; collarKg?: number; colours?: ColourMap; inventory?: PlateStock[] },
): PlateReading {
  const map = { ...IWF_COLOURS, ...opts.colours };
  const base = opts.barKg + (opts.collarKg ?? 0) * 2;
  if (left.length === 0 && (right == null || right.length === 0)) return { ok: false, reason: 'no_plates_seen', guessKg: base };

  const l = sideWeights(left, map);
  const r = right == null ? l : sideWeights(right, map);
  if (l == null || r == null) {
    const readable = l ?? r;
    return { ok: false, reason: 'unreadable', guessKg: readable ? base + 2 * sum(readable) : null };
  }
  if (!same(l, r)) return { ok: false, reason: 'sides_differ', guessKg: null };

  if (opts.inventory) {
    const need = new Map<number, number>();
    for (const w of l) need.set(w, (need.get(w) ?? 0) + 2);
    for (const [w, n] of need) {
      const have = opts.inventory.find((p) => Math.abs(p.weightKg - w) < 0.005)?.count ?? 0;
      if (have < n) return { ok: false, reason: 'not_in_inventory', guessKg: base + 2 * sum(l) };
    }
  }
  const perSideKg = Math.round(sum(l) * 100) / 100;
  return { ok: true, totalKg: Math.round((base + 2 * perSideKg) * 100) / 100, perSideKg, perSide: l };
}
