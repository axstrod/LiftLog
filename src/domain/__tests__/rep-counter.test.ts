import { countReps, type Sample } from '../rep-counter';

/** Synthetic bench press: bar starts at the top (y=400), each rep goes down `rom` and back. */
function bench(
  reps: number,
  rom = 200,
  opts: { hz?: number; repMs?: number; noise?: number; pauseMs?: number; endStillMs?: number; partial?: number[] } = {},
): Sample[] {
  const hz = opts.hz ?? 30;
  const repMs = opts.repMs ?? 2000;
  const out: Sample[] = [];
  let t = 0;
  const push = (y: number) => {
    const n = opts.noise ? (Math.sin(t * 12.9898) * 43758.5453) % 1 : 0;
    out.push({ t, y: y + n * (opts.noise ?? 0) });
    t += 1000 / hz;
  };
  for (let i = 0; i < (opts.pauseMs ?? 1000) / (1000 / hz); i++) push(400);
  for (let r = 0; r < reps; r++) {
    const depth = opts.partial?.[r] ?? rom;
    const steps = repMs / (1000 / hz);
    for (let k = 0; k < steps; k++) push(400 - depth * Math.sin((Math.PI * k) / steps));
  }
  for (let i = 0; i < (opts.endStillMs ?? 3500) / (1000 / hz); i++) push(400);
  return out;
}

describe('rep counter', () => {
  it('counts clean reps', () => {
    for (const n of [1, 5, 8, 12]) expect(countReps(bench(n)).reps).toBe(n);
  });
  it('is robust to camera noise', () => {
    expect(countReps(bench(8, 200, { noise: 10 })).reps).toBe(8);
  });
  it('ignores small bounces and re-grips (< 60% of the first rep)', () => {
    const r = countReps(bench(5, 200, { partial: [200, 200, 60, 200, 200] }));
    expect(r.reps).toBe(4);
  });
  it('still counts slightly shorter grinding reps', () => {
    expect(countReps(bench(6, 200, { partial: [200, 190, 180, 170, 150, 140] })).reps).toBe(6);
  });
  it('detects the end of the set after 3 seconds still', () => {
    expect(countReps(bench(5, 200, { endStillMs: 3500 })).setEnded).toBe(true);
    expect(countReps(bench(5, 200, { endStillMs: 1000 })).setEnded).toBe(false);
  });
  it('no movement = no reps', () => {
    const still = Array.from({ length: 300 }, (_, i) => ({ t: i * 33, y: 400 }));
    expect(countReps(still)).toMatchObject({ reps: 0, setEnded: false, confidence: 0 });
  });
  it('confidence drops when rep depth is inconsistent', () => {
    const steady = countReps(bench(6)).confidence;
    const messy = countReps(bench(6, 200, { partial: [200, 130, 200, 125, 200, 130] })).confidence;
    expect(steady).toBeGreaterThan(0.95);
    expect(messy).toBeLessThan(steady);
  });
  it('works at a low frame rate (10 fps)', () => {
    expect(countReps(bench(8, 200, { hz: 10 }), { smoothWindow: 2 }).reps).toBe(8);
  });
});

describe('lifts that start on the floor', () => {
  it('counts deadlift reps (bottom -> top -> bottom)', () => {
    const flip = (xs: Sample[]) => xs.map((p) => ({ t: p.t, y: 600 - p.y })); // bar rests low, goes up
    for (const n of [1, 3, 5]) expect(countReps(flip(bench(n))).reps).toBe(n);
  });
});
