import type { Equipment, Exercise, MovementPattern, Muscle } from '@/domain/types';

type Row = [
  id: string,
  name: string,
  equipment: Equipment,
  pattern: MovementPattern,
  primary: Muscle,
  secondary: Muscle[],
  opts?: { bw?: boolean; cam?: boolean },
];

// Seeded library. `cam` marks lifts that hands-free rep counting will support first (Phase 4).
const ROWS: Row[] = [
  // Horizontal press
  ['bench_press', 'Bench Press', 'barbell', 'horizontal_press', 'chest', ['triceps', 'front_delts'], { cam: true }],
  ['incline_bench_press', 'Incline Bench Press', 'barbell', 'horizontal_press', 'chest', ['front_delts', 'triceps']],
  ['close_grip_bench', 'Close-Grip Bench Press', 'barbell', 'horizontal_press', 'triceps', ['chest', 'front_delts']],
  ['db_bench_press', 'Dumbbell Bench Press', 'dumbbell', 'horizontal_press', 'chest', ['triceps', 'front_delts']],
  ['incline_db_press', 'Incline Dumbbell Press', 'dumbbell', 'horizontal_press', 'chest', ['front_delts', 'triceps']],
  ['machine_chest_press', 'Machine Chest Press', 'machine', 'horizontal_press', 'chest', ['triceps', 'front_delts']],
  ['smith_bench_press', 'Smith Machine Bench Press', 'machine', 'horizontal_press', 'chest', ['triceps', 'front_delts']],
  ['push_up', 'Push-Up', 'bodyweight', 'horizontal_press', 'chest', ['triceps', 'front_delts'], { bw: true }],
  ['dip', 'Dip', 'bodyweight', 'vertical_press', 'chest', ['triceps', 'front_delts'], { bw: true }],
  // Vertical press
  ['overhead_press', 'Overhead Press', 'barbell', 'vertical_press', 'front_delts', ['triceps', 'side_delts'], { cam: true }],
  ['db_shoulder_press', 'Dumbbell Shoulder Press', 'dumbbell', 'vertical_press', 'front_delts', ['triceps', 'side_delts']],
  ['machine_shoulder_press', 'Machine Shoulder Press', 'machine', 'vertical_press', 'front_delts', ['triceps', 'side_delts']],
  ['arnold_press', 'Arnold Press', 'dumbbell', 'vertical_press', 'front_delts', ['side_delts', 'triceps']],
  // Squat
  ['back_squat', 'Back Squat', 'barbell', 'squat', 'quads', ['glutes', 'adductors', 'lower_back'], { cam: true }],
  ['front_squat', 'Front Squat', 'barbell', 'squat', 'quads', ['glutes', 'upper_back']],
  ['hack_squat', 'Hack Squat', 'machine', 'squat', 'quads', ['glutes']],
  ['leg_press', 'Leg Press', 'machine', 'squat', 'quads', ['glutes', 'adductors']],
  ['goblet_squat', 'Goblet Squat', 'dumbbell', 'squat', 'quads', ['glutes']],
  ['smith_squat', 'Smith Machine Squat', 'machine', 'squat', 'quads', ['glutes']],
  // Hinge
  ['deadlift', 'Deadlift', 'barbell', 'hinge', 'hamstrings', ['glutes', 'lower_back', 'upper_back', 'forearms'], { cam: true }],
  ['romanian_deadlift', 'Romanian Deadlift', 'barbell', 'hinge', 'hamstrings', ['glutes', 'lower_back']],
  ['db_romanian_deadlift', 'Dumbbell Romanian Deadlift', 'dumbbell', 'hinge', 'hamstrings', ['glutes', 'lower_back']],
  ['sumo_deadlift', 'Sumo Deadlift', 'barbell', 'hinge', 'glutes', ['hamstrings', 'adductors', 'quads', 'lower_back']],
  ['hip_thrust', 'Hip Thrust', 'barbell', 'hinge', 'glutes', ['hamstrings']],
  ['machine_hip_thrust', 'Machine Hip Thrust', 'machine', 'hinge', 'glutes', ['hamstrings']],
  ['good_morning', 'Good Morning', 'barbell', 'hinge', 'hamstrings', ['lower_back', 'glutes']],
  ['back_extension', 'Back Extension', 'bodyweight', 'hinge', 'lower_back', ['glutes', 'hamstrings'], { bw: true }],
  ['kb_swing', 'Kettlebell Swing', 'kettlebell', 'hinge', 'glutes', ['hamstrings', 'lower_back']],
  // Lunge
  ['bulgarian_split_squat', 'Bulgarian Split Squat', 'dumbbell', 'lunge', 'quads', ['glutes', 'adductors']],
  ['walking_lunge', 'Walking Lunge', 'dumbbell', 'lunge', 'quads', ['glutes']],
  ['barbell_lunge', 'Barbell Lunge', 'barbell', 'lunge', 'quads', ['glutes']],
  ['step_up', 'Step-Up', 'dumbbell', 'lunge', 'quads', ['glutes']],
  // Horizontal pull
  ['barbell_row', 'Barbell Row', 'barbell', 'horizontal_pull', 'upper_back', ['lats', 'biceps', 'rear_delts'], { cam: true }],
  ['db_row', 'One-Arm Dumbbell Row', 'dumbbell', 'horizontal_pull', 'upper_back', ['lats', 'biceps', 'rear_delts']],
  ['seated_cable_row', 'Seated Cable Row', 'cable', 'horizontal_pull', 'upper_back', ['lats', 'biceps', 'rear_delts']],
  ['chest_supported_row', 'Chest-Supported Row', 'machine', 'horizontal_pull', 'upper_back', ['lats', 'biceps', 'rear_delts']],
  ['t_bar_row', 'T-Bar Row', 'barbell', 'horizontal_pull', 'upper_back', ['lats', 'biceps']],
  ['inverted_row', 'Inverted Row', 'bodyweight', 'horizontal_pull', 'upper_back', ['lats', 'biceps'], { bw: true }],
  // Vertical pull
  ['pull_up', 'Pull-Up', 'bodyweight', 'vertical_pull', 'lats', ['biceps', 'upper_back'], { bw: true }],
  ['chin_up', 'Chin-Up', 'bodyweight', 'vertical_pull', 'lats', ['biceps', 'upper_back'], { bw: true }],
  ['assisted_pull_up', 'Assisted Pull-Up', 'machine', 'vertical_pull', 'lats', ['biceps', 'upper_back'], { bw: true }],
  ['lat_pulldown', 'Lat Pulldown', 'cable', 'vertical_pull', 'lats', ['biceps', 'upper_back']],
  ['close_grip_pulldown', 'Close-Grip Pulldown', 'cable', 'vertical_pull', 'lats', ['biceps', 'upper_back']],
  ['machine_pulldown', 'Machine Pulldown', 'machine', 'vertical_pull', 'lats', ['biceps', 'upper_back']],
  // Isolation: chest/shoulders
  ['db_fly', 'Dumbbell Fly', 'dumbbell', 'isolation', 'chest', ['front_delts']],
  ['cable_fly', 'Cable Fly', 'cable', 'isolation', 'chest', ['front_delts']],
  ['pec_deck', 'Pec Deck', 'machine', 'isolation', 'chest', ['front_delts']],
  ['lateral_raise', 'Dumbbell Lateral Raise', 'dumbbell', 'isolation', 'side_delts', []],
  ['cable_lateral_raise', 'Cable Lateral Raise', 'cable', 'isolation', 'side_delts', []],
  ['machine_lateral_raise', 'Machine Lateral Raise', 'machine', 'isolation', 'side_delts', []],
  ['rear_delt_fly', 'Rear Delt Fly', 'dumbbell', 'isolation', 'rear_delts', ['upper_back']],
  ['reverse_pec_deck', 'Reverse Pec Deck', 'machine', 'isolation', 'rear_delts', ['upper_back']],
  ['face_pull', 'Face Pull', 'cable', 'isolation', 'rear_delts', ['upper_back']],
  ['barbell_shrug', 'Barbell Shrug', 'barbell', 'isolation', 'upper_back', ['forearms']],
  ['db_shrug', 'Dumbbell Shrug', 'dumbbell', 'isolation', 'upper_back', ['forearms']],
  // Isolation: arms
  ['barbell_curl', 'Barbell Curl', 'barbell', 'isolation', 'biceps', ['forearms']],
  ['db_curl', 'Dumbbell Curl', 'dumbbell', 'isolation', 'biceps', ['forearms']],
  ['hammer_curl', 'Hammer Curl', 'dumbbell', 'isolation', 'biceps', ['forearms']],
  ['cable_curl', 'Cable Curl', 'cable', 'isolation', 'biceps', ['forearms']],
  ['preacher_curl', 'Preacher Curl', 'machine', 'isolation', 'biceps', []],
  ['triceps_pushdown', 'Triceps Pushdown', 'cable', 'isolation', 'triceps', []],
  ['overhead_triceps_extension', 'Overhead Cable Triceps Extension', 'cable', 'isolation', 'triceps', []],
  ['skull_crusher', 'Skull Crusher', 'barbell', 'isolation', 'triceps', []],
  ['db_triceps_extension', 'Dumbbell Overhead Triceps Extension', 'dumbbell', 'isolation', 'triceps', []],
  // Isolation: legs
  ['leg_extension', 'Leg Extension', 'machine', 'isolation', 'quads', []],
  ['lying_leg_curl', 'Lying Leg Curl', 'machine', 'isolation', 'hamstrings', []],
  ['seated_leg_curl', 'Seated Leg Curl', 'machine', 'isolation', 'hamstrings', []],
  ['nordic_curl', 'Nordic Curl', 'bodyweight', 'isolation', 'hamstrings', [], { bw: true }],
  ['hip_adduction', 'Hip Adduction Machine', 'machine', 'isolation', 'adductors', []],
  ['hip_abduction', 'Hip Abduction Machine', 'machine', 'isolation', 'glutes', []],
  ['standing_calf_raise', 'Standing Calf Raise', 'machine', 'isolation', 'calves', []],
  ['seated_calf_raise', 'Seated Calf Raise', 'machine', 'isolation', 'calves', []],
  // Core and carries
  ['hanging_leg_raise', 'Hanging Leg Raise', 'bodyweight', 'core', 'abs', [], { bw: true }],
  ['cable_crunch', 'Cable Crunch', 'cable', 'core', 'abs', []],
  ['ab_wheel', 'Ab Wheel Rollout', 'bodyweight', 'core', 'abs', [], { bw: true }],
  ['plank', 'Plank (seconds as reps)', 'bodyweight', 'core', 'abs', [], { bw: true }],
  ['farmers_carry', "Farmer's Carry", 'dumbbell', 'carry', 'forearms', ['upper_back', 'abs']],
];

export const SEED_EXERCISES: Exercise[] = ROWS.map(([id, name, equipment, movementPattern, primaryMuscle, secondaryMuscles, o]) => ({
  id,
  name,
  equipment,
  movementPattern,
  primaryMuscle,
  secondaryMuscles,
  usesBodyweight: o?.bw ?? false,
  cameraSupported: o?.cam ?? false,
  isCustom: false,
}));

/** Compound lifts get a 2-minute default rest; isolation and core 90 seconds. */
export function defaultRestSeconds(e: Pick<Exercise, 'movementPattern'>): number {
  return e.movementPattern === 'isolation' || e.movementPattern === 'core' ? 90 : 120;
}
