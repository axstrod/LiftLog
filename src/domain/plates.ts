/**
 * Plate calculator. Given a target total, the bar (+ collars) weight and the plate
 * inventory, find plates per side. Uses an exact search (not greedy) so limited
 * inventories still find a solution when one exists, preferring fewer plates.
 */

export interface PlateStock {
  weightKg: number;
  /** Total plates owned (both sides). Plates are used in pairs. */
  count: number;
}

export interface PlateLoad {
  totalKg: number;
  /** Plates for ONE side, heaviest first. */
  perSide: number[];
}

export interface PlateResult {
  exact: boolean;
  /** Present when exact. */
  load?: PlateLoad;
  /** Closest achievable totals below and above the target, when not exact. */
  below?: PlateLoad;
  above?: PlateLoad;
}

// Work in 10 g units: absorbs lb->kg float error and matches calibrated-plate tolerance (10 g).
const UNITS = (kg: number) => Math.round(kg * 100);

/** Fewer plates first; on a tie, prefer heavier plates (e.g. 25+15 over 20+20). */
function better(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return a.length < b.length;
  const sa = [...a].sort((x, y) => y - x);
  const sb = [...b].sort((x, y) => y - x);
  for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) return sa[i] > sb[i];
  return false;
}

/** All achievable per-side loads (10 g units) -> best combination. */
function achievable(stock: PlateStock[]): Map<number, number[]> {
  const pairs = [...stock]
    .filter((p) => p.weightKg > 0 && p.count >= 2)
    .sort((a, b) => b.weightKg - a.weightKg);
  let best = new Map<number, number[]>([[0, []]]);
  for (const p of pairs) {
    const g = UNITS(p.weightKg);
    const maxPerSide = Math.floor(p.count / 2);
    const next = new Map(best);
    for (const [sum, combo] of best) {
      for (let k = 1; k <= maxPerSide; k++) {
        const s = sum + g * k;
        const c = [...combo, ...Array<number>(k).fill(p.weightKg)];
        const existing = next.get(s);
        if (!existing || better(c, existing)) next.set(s, c);
      }
    }
    best = next;
  }
  return best;
}

export function calculatePlates(targetKg: number, barKg: number, stock: PlateStock[]): PlateResult {
  const options = achievable(stock);
  const perSideTarget = UNITS((targetKg - barKg) / 2);
  const toLoad = (perSideG: number): PlateLoad => ({
    totalKg: (UNITS(barKg) + 2 * perSideG) / 100,
    perSide: [...(options.get(perSideG) ?? [])].sort((a, b) => b - a),
  });

  if (options.has(perSideTarget)) return { exact: true, load: toLoad(perSideTarget) };

  let below: number | undefined;
  let above: number | undefined;
  for (const s of options.keys()) {
    if (s < perSideTarget && (below === undefined || s > below)) below = s;
    if (s > perSideTarget && (above === undefined || s < above)) above = s;
  }
  return {
    exact: false,
    below: below !== undefined && perSideTarget > 0 ? toLoad(below) : undefined,
    above: above !== undefined ? toLoad(above) : undefined,
  };
}

/** Default inventory for a typical commercial kg gym (editable per gym). */
export const DEFAULT_KG_PLATES: PlateStock[] = [
  { weightKg: 25, count: 8 },
  { weightKg: 20, count: 4 },
  { weightKg: 15, count: 4 },
  { weightKg: 10, count: 4 },
  { weightKg: 5, count: 4 },
  { weightKg: 2.5, count: 4 },
  { weightKg: 1.25, count: 4 },
];

/** Default inventory for a typical US lb gym, stored in kg. */
export const DEFAULT_LB_PLATES: PlateStock[] = [45, 35, 25, 10, 5, 2.5].map((lb, i) => ({
  weightKg: lb * 0.45359237,
  count: i === 0 ? 8 : 4,
}));
