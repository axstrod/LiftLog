/**
 * Generic starter programs, written in the same text format the program importer reads,
 * so the lifter sees and can edit every line before saving. These are common training
 * splits, not any branded program. Weekly sets per muscle land near the 10-set guide.
 */
export interface StarterProgram {
  id: string;
  name: string;
  daysPerWeek: number;
  forWho: string;
  text: string;
}

export const STARTER_PROGRAMS: StarterProgram[] = [
  {
    id: 'full_body_3',
    name: 'Full body, 3 days',
    daysPerWeek: 3,
    forWho: 'New lifters or busy weeks. Alternate A and B (A, B, A, then B, A, B).',
    text: `Full body A
Back Squat 3x5-8 @8
Bench Press 3x5-8 @8
Barbell Row 3x8-10 @8
Dumbbell Lateral Raise 2x12-15
Plank (seconds as reps) 2x30-60

Full body B
Romanian Deadlift 3x6-10 @8
Overhead Press 3x6-8 @8
Lat Pulldown 3x8-12 @8
Leg Press 2x10-12 @8
Dumbbell Curl 2x10-12`,
  },
  {
    id: 'upper_lower_4',
    name: 'Upper / lower, 4 days',
    daysPerWeek: 4,
    forWho: 'Intermediate lifters. Each muscle trained twice a week.',
    text: `Upper 1
Bench Press 4x4-6 @8
Barbell Row 4x6-8 @8
Overhead Press 3x6-8 @8
Lat Pulldown 3x8-12
Triceps Pushdown 3x10-12
Dumbbell Curl 3x10-12

Lower 1
Back Squat 4x4-6 @8
Romanian Deadlift 3x6-8 @8
Leg Press 3x10-12
Lying Leg Curl 3x10-12
Standing Calf Raise 3x10-15

Upper 2
Incline Dumbbell Press 3x8-10 @8
Seated Cable Row 3x8-12
Dumbbell Shoulder Press 3x8-10
Pull-Up 3x6-10
Dumbbell Lateral Raise 3x12-15
Hammer Curl 2x10-12

Lower 2
Deadlift 3x3-5 @8
Front Squat 3x6-8 @8
Bulgarian Split Squat 3x8-10
Seated Leg Curl 3x10-12
Hanging Leg Raise 3x10-15`,
  },
  {
    id: 'ppl_6',
    name: 'Push / pull / legs, 3 or 6 days',
    daysPerWeek: 6,
    forWho: 'Run it once a week (3 days) or twice (6 days) if you recover well.',
    text: `Push
Bench Press 4x5-8 @8
Overhead Press 3x6-8 @8
Incline Dumbbell Press 3x8-10
Cable Lateral Raise 3x12-15
Triceps Pushdown 3x10-12

Pull
Deadlift 2x3-5 @8
Pull-Up 3x6-10
Chest-Supported Row 3x8-10
Face Pull 3x12-15
Barbell Curl 3x8-12

Legs
Back Squat 4x5-8 @8
Romanian Deadlift 3x8-10 @8
Leg Press 3x10-12
Lying Leg Curl 3x10-12
Standing Calf Raise 4x10-15`,
  },
];
