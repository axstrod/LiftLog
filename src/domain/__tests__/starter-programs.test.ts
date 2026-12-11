import { SEED_EXERCISES } from '@/data/exercises';
import { parseProgram } from '../program-parse';
import { STARTER_PROGRAMS } from '../starter-programs';

describe('starter programs', () => {
  it.each(STARTER_PROGRAMS.map((p) => [p.name, p] as const))('%s parses with every exercise recognised', (_name, p) => {
    const days = parseProgram(p.text, SEED_EXERCISES);
    expect(days.length).toBeGreaterThan(0);
    for (const d of days) {
      expect(d.items.length).toBeGreaterThan(0);
      for (const it of d.items) expect({ line: it.line, id: it.exerciseId }).toEqual({ line: it.line, id: expect.any(String) });
    }
  });
  it('maps names to the intended exercises (not near misses)', () => {
    const ids = parseProgram(STARTER_PROGRAMS[1].text, SEED_EXERCISES)[0].items.map((i) => i.exerciseId);
    expect(ids).toEqual(['bench_press', 'barbell_row', 'overhead_press', 'lat_pulldown', 'triceps_pushdown', 'db_curl']);
  });
});
