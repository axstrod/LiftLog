// Core domain types. All weights are kilograms; all timestamps are ISO 8601 UTC strings.

export type Unit = 'kg' | 'lb';

export type SetType = 'warmup' | 'working' | 'drop' | 'failure';

export type CaptureMethod = 'manual' | 'voice' | 'camera';

export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'kettlebell' | 'band';

export type MovementPattern =
  | 'horizontal_press'
  | 'vertical_press'
  | 'squat'
  | 'hinge'
  | 'horizontal_pull'
  | 'vertical_pull'
  | 'lunge'
  | 'isolation'
  | 'core'
  | 'carry';

export type Muscle =
  | 'chest'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'triceps'
  | 'biceps'
  | 'forearms'
  | 'lats'
  | 'upper_back'
  | 'lower_back'
  | 'abs'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves';

export interface Exercise {
  id: string;
  name: string;
  equipment: Equipment;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  movementPattern: MovementPattern;
  /** Pull-ups, dips etc.: bodyweight counts toward the load. */
  usesBodyweight: boolean;
  /** Hands-free rep counting supports this exercise (Phase 4). */
  cameraSupported: boolean;
  isCustom: boolean;
}

export interface LoggedSet {
  id: string;
  sessionId: string;
  exerciseId: string;
  /** Set when this exercise was swapped in for another ("bench taken"). */
  substitutedForExerciseId?: string | null;
  order: number;
  setType: SetType;
  /** External load in kg (added weight for bodyweight exercises; negative = assistance). */
  weightKg: number;
  reps: number;
  rpe?: number | null;
  rir?: number | null;
  captureMethod: CaptureMethod;
  notes?: string | null;
  loggedAt: string;
}

export interface BodyweightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
}
