import { matchExercise, parseProgram } from '../program-parse';
import { SEED_EXERCISES } from '@/data/exercises';

describe('program parser', () => {
  it('parses days, sets x reps, ranges and RPE', () => {
    const text = `Day 1 - Push
- Bench 3x5 @8
Incline DB press 3 x 8-10
Tricep pushdown: 3 sets of 12

Day 2 - Pull
1. Deadlift 1x5
Pull ups 3x6-8 RPE 9
Mystery machine 2x10`;
    const days = parseProgram(text, SEED_EXERCISES);
    expect(days.map((d) => d.name)).toEqual(['Day 1 - Push', 'Day 2 - Pull']);
    expect(days[0].items.map((i) => [i.exerciseId, i.sets, i.repMin, i.repMax, i.targetRpe])).toEqual([
      ['bench_press', 3, 5, 5, 8],
      ['incline_db_press', 3, 8, 10, null],
      ['triceps_pushdown', 3, 12, 12, null],
    ]);
    expect(days[1].items.map((i) => i.exerciseId)).toEqual(['deadlift', 'pull_up', null]);
    expect(days[1].items[1].targetRpe).toBe(9);
  });
  it('puts exercises with no day header into Day 1', () => {
    expect(parseProgram('Squat 5x5\nOHP 3x8', SEED_EXERCISES)[0]).toMatchObject({ name: 'Day 1' });
  });
  it('matches by words and plurals', () => {
    expect(matchExercise('Romanian deadlifts', SEED_EXERCISES)).toBe('romanian_deadlift');
    expect(matchExercise('Dumbbell lateral raise', SEED_EXERCISES)).toBe('lateral_raise');
    expect(matchExercise('Leg press', SEED_EXERCISES)).toBe('leg_press');
    expect(matchExercise('', SEED_EXERCISES)).toBeNull();
  });
});
