import { calculatePlates, DEFAULT_KG_PLATES, DEFAULT_LB_PLATES } from '../plates';
import { lbToKg } from '../units';

describe('plate calculator', () => {
  it('100 kg on a 20 kg bar = 25 + 15 per side (fewest plates)', () => {
    const r = calculatePlates(100, 20, DEFAULT_KG_PLATES);
    expect(r.exact).toBe(true);
    expect(r.load!.perSide).toEqual([25, 15]);
  });
  it('empty bar needs no plates', () => {
    expect(calculatePlates(20, 20, DEFAULT_KG_PLATES)).toEqual({ exact: true, load: { totalKg: 20, perSide: [] } });
  });
  it('respects limited inventory instead of failing like greedy would', () => {
    // Only 2x20 and 4x15: 100 kg needs 40/side -> 20+... not possible greedily (20 then 15 = 35, stuck);
    // exact search finds nothing better but 130 kg (55/side) -> 20+15+... check 50/side = 20+15+15.
    const stock = [
      { weightKg: 20, count: 2 },
      { weightKg: 15, count: 4 },
    ];
    const r = calculatePlates(120, 20, stock);
    expect(r.exact).toBe(true);
    expect(r.load!.perSide).toEqual([20, 15, 15]);
  });
  it('returns nearest below and above when not exact', () => {
    const r = calculatePlates(101, 20, DEFAULT_KG_PLATES);
    expect(r.exact).toBe(false);
    expect(r.below!.totalKg).toBe(100);
    expect(r.above!.totalKg).toBe(102.5);
  });
  it('works in pounds: 225 lb on a 45 lb bar = two 45s per side', () => {
    const r = calculatePlates(lbToKg(225), lbToKg(45), DEFAULT_LB_PLATES);
    expect(r.exact).toBe(true);
    expect(r.load!.perSide.map((kg) => Math.round(kg / 0.45359237))).toEqual([45, 45]);
  });
  it('target below the bar has nothing below', () => {
    const r = calculatePlates(15, 20, DEFAULT_KG_PLATES);
    expect(r.exact).toBe(false);
    expect(r.below).toBeUndefined();
    expect(r.above!.totalKg).toBe(20);
  });
});
