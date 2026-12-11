/**
 * Storage layer. Written against a tiny `Db` interface that expo-sqlite's SQLiteDatabase
 * satisfies, so the same code runs in the app and in Jest (via sql.js).
 * All weights are kg; all timestamps ISO 8601 UTC.
 */
import type { BodyweightEntry, CaptureMethod, Exercise, LoggedSet, SetType, Unit } from '@/domain/types';
import type { PlateStock } from '@/domain/plates';
import { DEFAULT_KG_PLATES, DEFAULT_LB_PLATES } from '@/domain/plates';
import { lbToKg } from '@/domain/units';
import { SEED_EXERCISES } from './exercises';
import { EXPORT_VERSION, type ExportBundle } from './export';

export type BindValue = string | number | null;

export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: BindValue[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: BindValue[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: BindValue[]): Promise<T | null>;
}

export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const nowIso = () => new Date().toISOString();

// ---------------------------------------------------------------------------
// Schema and migrations
// ---------------------------------------------------------------------------

const MIGRATIONS: string[] = [
  // v1
  `
  CREATE TABLE IF NOT EXISTS user_profile (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    unit_pref TEXT NOT NULL DEFAULT 'kg',
    experience TEXT NOT NULL DEFAULT 'intermediate',
    goal TEXT NOT NULL DEFAULT 'muscle',
    sex TEXT, birth_date TEXT, height_cm REAL,
    e1rm_formula TEXT NOT NULL DEFAULT 'epley',
    voice_feedback_on INTEGER NOT NULL DEFAULT 1,
    ask_rpe_aloud INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS bodyweight_entry (
    id TEXT PRIMARY KEY NOT NULL, date TEXT NOT NULL UNIQUE, weight_kg REAL NOT NULL
  );
  CREATE TABLE IF NOT EXISTS exercise (
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, equipment TEXT NOT NULL,
    primary_muscle TEXT NOT NULL, secondary_muscles TEXT NOT NULL DEFAULT '[]',
    movement_pattern TEXT NOT NULL, uses_bodyweight INTEGER NOT NULL DEFAULT 0,
    camera_supported INTEGER NOT NULL DEFAULT 0, is_custom INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS gym_profile (
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, bar_weight_kg REAL NOT NULL,
    collar_weight_kg REAL NOT NULL DEFAULT 0, plates TEXT NOT NULL, is_default INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS template (
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, structure TEXT NOT NULL,
    source_text TEXT, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS workout_session (
    id TEXT PRIMARY KEY NOT NULL, gym_id TEXT, template_id TEXT,
    started_at TEXT NOT NULL, ended_at TEXT, mode TEXT NOT NULL DEFAULT 'normal', notes TEXT
  );
  CREATE TABLE IF NOT EXISTS set_entry (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES workout_session(id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL REFERENCES exercise(id),
    substituted_for_exercise_id TEXT,
    ord INTEGER NOT NULL, set_type TEXT NOT NULL, weight_kg REAL NOT NULL, reps INTEGER NOT NULL,
    rpe REAL, rir REAL, capture_method TEXT NOT NULL DEFAULT 'manual',
    rep_confidence REAL, weight_confidence REAL, user_corrected INTEGER NOT NULL DEFAULT 0,
    user_tagged INTEGER NOT NULL DEFAULT 0,
    notes TEXT, logged_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_set_session ON set_entry(session_id, ord);
  CREATE INDEX IF NOT EXISTS idx_set_exercise ON set_entry(exercise_id, logged_at);
  `,
  // v2: remember the planned exercises, swaps and targets of a workout so they survive an app restart
  `ALTER TABLE workout_session ADD COLUMN plan TEXT;`,
  // v3: comeback reminders can be switched off
  `ALTER TABLE user_profile ADD COLUMN nudges_on INTEGER NOT NULL DEFAULT 1;`,
];

export async function migrate(db: Db): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    await db.execAsync(MIGRATIONS[version]);
    version += 1;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
  await seed(db);
}

async function seed(db: Db): Promise<void> {
  for (const e of SEED_EXERCISES) {
    await db.runAsync(
      `INSERT OR IGNORE INTO exercise (id, name, equipment, primary_muscle, secondary_muscles, movement_pattern,
        uses_bodyweight, camera_supported, is_custom) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        e.id,
        e.name,
        e.equipment,
        e.primaryMuscle,
        JSON.stringify(e.secondaryMuscles),
        e.movementPattern,
        e.usesBodyweight ? 1 : 0,
        e.cameraSupported ? 1 : 0,
      ],
    );
  }
  const profile = await db.getFirstAsync<{ id: string }>('SELECT id FROM user_profile LIMIT 1', []);
  if (!profile) await db.runAsync('INSERT INTO user_profile (id) VALUES (?)', ['me']);
  const gym = await db.getFirstAsync<{ id: string }>('SELECT id FROM gym_profile LIMIT 1', []);
  if (!gym) {
    await db.runAsync('INSERT INTO gym_profile (id, name, bar_weight_kg, collar_weight_kg, plates, is_default) VALUES (?, ?, ?, ?, ?, 1)', [
      'default',
      'My gym',
      20,
      0,
      JSON.stringify(DEFAULT_KG_PLATES),
    ]);
  }
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export interface Profile {
  name: string;
  unitPref: Unit;
  experience: 'beginner' | 'intermediate' | 'advanced';
  goal: 'strength' | 'muscle' | 'general';
  e1rmFormula: 'epley' | 'brzycki';
  nudgesOn: boolean;
}

export async function getProfile(db: Db): Promise<Profile> {
  const r = await db.getFirstAsync<{
    name: string;
    unit_pref: Unit;
    experience: Profile['experience'];
    goal: Profile['goal'];
    e1rm_formula: Profile['e1rmFormula'];
    nudges_on: number;
  }>('SELECT name, unit_pref, experience, goal, e1rm_formula, nudges_on FROM user_profile LIMIT 1', []);
  return {
    name: r?.name ?? '',
    unitPref: r?.unit_pref ?? 'kg',
    experience: r?.experience ?? 'intermediate',
    goal: r?.goal ?? 'muscle',
    e1rmFormula: r?.e1rm_formula ?? 'epley',
    nudgesOn: (r?.nudges_on ?? 1) === 1,
  };
}

export async function updateProfile(db: Db, p: Partial<Profile>): Promise<void> {
  const cols: Record<keyof Profile, string> = {
    name: 'name',
    unitPref: 'unit_pref',
    experience: 'experience',
    goal: 'goal',
    e1rmFormula: 'e1rm_formula',
    nudgesOn: 'nudges_on',
  };
  for (const [k, v] of Object.entries(p) as [keyof Profile, string | boolean][]) {
    await db.runAsync(`UPDATE user_profile SET ${cols[k]} = ?`, [typeof v === 'boolean' ? (v ? 1 : 0) : v]);
  }
}

/** Switch units and swap the default gym's plates to that unit's standard set if untouched. */
export async function setUnit(db: Db, unit: Unit): Promise<void> {
  await updateProfile(db, { unitPref: unit });
  const gym = await getDefaultGym(db);
  const isDefaultKg = JSON.stringify(gym.plates) === JSON.stringify(DEFAULT_KG_PLATES) && gym.barWeightKg === 20;
  const isDefaultLb = JSON.stringify(gym.plates) === JSON.stringify(DEFAULT_LB_PLATES) && gym.barWeightKg === lbToKg(45);
  if (unit === 'lb' && isDefaultKg) await updateGym(db, gym.id, { barWeightKg: lbToKg(45), plates: DEFAULT_LB_PLATES });
  if (unit === 'kg' && isDefaultLb) await updateGym(db, gym.id, { barWeightKg: 20, plates: DEFAULT_KG_PLATES });
}

// ---------------------------------------------------------------------------
// Gym profile
// ---------------------------------------------------------------------------

export interface Gym {
  id: string;
  name: string;
  barWeightKg: number;
  collarWeightKg: number;
  plates: PlateStock[];
}

export async function getDefaultGym(db: Db): Promise<Gym> {
  const r = await db.getFirstAsync<{ id: string; name: string; bar_weight_kg: number; collar_weight_kg: number; plates: string }>(
    'SELECT * FROM gym_profile ORDER BY is_default DESC LIMIT 1',
    [],
  );
  if (!r) throw new Error('No gym profile; call migrate() first');
  return { id: r.id, name: r.name, barWeightKg: r.bar_weight_kg, collarWeightKg: r.collar_weight_kg, plates: JSON.parse(r.plates) };
}

export async function updateGym(db: Db, id: string, g: Partial<Omit<Gym, 'id'>>): Promise<void> {
  if (g.name !== undefined) await db.runAsync('UPDATE gym_profile SET name = ? WHERE id = ?', [g.name, id]);
  if (g.barWeightKg !== undefined) await db.runAsync('UPDATE gym_profile SET bar_weight_kg = ? WHERE id = ?', [g.barWeightKg, id]);
  if (g.collarWeightKg !== undefined) await db.runAsync('UPDATE gym_profile SET collar_weight_kg = ? WHERE id = ?', [g.collarWeightKg, id]);
  if (g.plates !== undefined) await db.runAsync('UPDATE gym_profile SET plates = ? WHERE id = ?', [JSON.stringify(g.plates), id]);
}

// ---------------------------------------------------------------------------
// Exercises
// ---------------------------------------------------------------------------

interface ExerciseRow {
  id: string;
  name: string;
  equipment: Exercise['equipment'];
  primary_muscle: Exercise['primaryMuscle'];
  secondary_muscles: string;
  movement_pattern: Exercise['movementPattern'];
  uses_bodyweight: number;
  camera_supported: number;
  is_custom: number;
}

const toExercise = (r: ExerciseRow): Exercise => ({
  id: r.id,
  name: r.name,
  equipment: r.equipment,
  primaryMuscle: r.primary_muscle,
  secondaryMuscles: JSON.parse(r.secondary_muscles),
  movementPattern: r.movement_pattern,
  usesBodyweight: !!r.uses_bodyweight,
  cameraSupported: !!r.camera_supported,
  isCustom: !!r.is_custom,
});

export async function listExercises(db: Db): Promise<Exercise[]> {
  return (await db.getAllAsync<ExerciseRow>('SELECT * FROM exercise ORDER BY name', [])).map(toExercise);
}

export async function addCustomExercise(db: Db, e: Omit<Exercise, 'id' | 'isCustom' | 'cameraSupported'>): Promise<Exercise> {
  const id = `custom_${uuid()}`;
  await db.runAsync(
    `INSERT INTO exercise (id, name, equipment, primary_muscle, secondary_muscles, movement_pattern, uses_bodyweight, camera_supported, is_custom)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1)`,
    [id, e.name, e.equipment, e.primaryMuscle, JSON.stringify(e.secondaryMuscles), e.movementPattern, e.usesBodyweight ? 1 : 0],
  );
  return { ...e, id, isCustom: true, cameraSupported: false };
}

/** How many sessions each exercise appears in (for ranking swaps and pickers). */
export async function exerciseUsage(db: Db): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ exercise_id: string; n: number }>(
    'SELECT exercise_id, COUNT(DISTINCT session_id) AS n FROM set_entry GROUP BY exercise_id',
    [],
  );
  return Object.fromEntries(rows.map((r) => [r.exercise_id, r.n]));
}

// ---------------------------------------------------------------------------
// Bodyweight
// ---------------------------------------------------------------------------

export async function logBodyweight(db: Db, date: string, weightKg: number): Promise<void> {
  await db.runAsync(
    'INSERT INTO bodyweight_entry (id, date, weight_kg) VALUES (?, ?, ?) ON CONFLICT(date) DO UPDATE SET weight_kg = excluded.weight_kg',
    [uuid(), date, weightKg],
  );
}

export async function listBodyweight(db: Db): Promise<BodyweightEntry[]> {
  const rows = await db.getAllAsync<{ id: string; date: string; weight_kg: number }>('SELECT * FROM bodyweight_entry ORDER BY date', []);
  return rows.map((r) => ({ id: r.id, date: r.date, weightKg: r.weight_kg }));
}

// ---------------------------------------------------------------------------
// Sessions and sets
// ---------------------------------------------------------------------------

export interface Session {
  id: string;
  templateId: string | null;
  startedAt: string;
  endedAt: string | null;
  mode: 'normal' | 'short' | 'busy_week';
  notes: string | null;
}

interface SessionRow {
  id: string;
  template_id: string | null;
  started_at: string;
  ended_at: string | null;
  mode: Session['mode'];
  notes: string | null;
}
const toSession = (r: SessionRow): Session => ({
  id: r.id,
  templateId: r.template_id,
  startedAt: r.started_at,
  endedAt: r.ended_at,
  mode: r.mode,
  notes: r.notes,
});

export async function startSession(db: Db, opts: { templateId?: string; mode?: Session['mode']; at?: string } = {}): Promise<Session> {
  const s: Session = {
    id: uuid(),
    templateId: opts.templateId ?? null,
    startedAt: opts.at ?? nowIso(),
    endedAt: null,
    mode: opts.mode ?? 'normal',
    notes: null,
  };
  const gym = await getDefaultGym(db);
  await db.runAsync('INSERT INTO workout_session (id, gym_id, template_id, started_at, mode) VALUES (?, ?, ?, ?, ?)', [
    s.id,
    gym.id,
    s.templateId,
    s.startedAt,
    s.mode,
  ]);
  return s;
}

/** Planned exercises, swaps and targets for a session (see state/session-ui). */
export interface SessionPlan {
  planned: string[];
  swappedFor: Record<string, string>;
  targets: Record<string, { sets: number; repMin: number; repMax: number; targetRpe?: number | null }>;
}

export async function saveSessionPlan(db: Db, id: string, plan: SessionPlan): Promise<void> {
  await db.runAsync('UPDATE workout_session SET plan = ? WHERE id = ?', [JSON.stringify(plan), id]);
}

export async function getSessionPlan(db: Db, id: string): Promise<SessionPlan | null> {
  const r = await db.getFirstAsync<{ plan: string | null }>('SELECT plan FROM workout_session WHERE id = ?', [id]);
  return r?.plan ? (JSON.parse(r.plan) as SessionPlan) : null;
}

export async function endSession(db: Db, id: string, at = nowIso()): Promise<void> {
  await db.runAsync('UPDATE workout_session SET ended_at = ? WHERE id = ?', [at, id]);
}

export async function deleteSession(db: Db, id: string): Promise<void> {
  await db.runAsync('DELETE FROM set_entry WHERE session_id = ?', [id]);
  await db.runAsync('DELETE FROM workout_session WHERE id = ?', [id]);
}

export async function getActiveSession(db: Db): Promise<Session | null> {
  const r = await db.getFirstAsync<SessionRow>('SELECT * FROM workout_session WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1', []);
  return r ? toSession(r) : null;
}

export async function listSessions(db: Db, limit = 50): Promise<Session[]> {
  return (await db.getAllAsync<SessionRow>('SELECT * FROM workout_session ORDER BY started_at DESC LIMIT ?', [limit])).map(toSession);
}

interface SetRow {
  id: string;
  session_id: string;
  exercise_id: string;
  substituted_for_exercise_id: string | null;
  ord: number;
  set_type: SetType;
  weight_kg: number;
  reps: number;
  rpe: number | null;
  rir: number | null;
  capture_method: CaptureMethod;
  notes: string | null;
  logged_at: string;
  user_tagged: number;
}

export type StoredSet = LoggedSet & { userTagged: boolean };

const toSet = (r: SetRow): StoredSet => ({
  id: r.id,
  sessionId: r.session_id,
  exerciseId: r.exercise_id,
  substitutedForExerciseId: r.substituted_for_exercise_id,
  order: r.ord,
  setType: r.set_type,
  weightKg: r.weight_kg,
  reps: r.reps,
  rpe: r.rpe,
  rir: r.rir,
  captureMethod: r.capture_method,
  notes: r.notes,
  loggedAt: r.logged_at,
  userTagged: !!r.user_tagged,
});

export interface NewSet {
  sessionId: string;
  exerciseId: string;
  weightKg: number;
  reps: number;
  setType?: SetType;
  rpe?: number | null;
  rir?: number | null;
  captureMethod?: CaptureMethod;
  substitutedForExerciseId?: string | null;
  notes?: string | null;
  userTagged?: boolean;
  at?: string;
}

export async function addSet(db: Db, s: NewSet): Promise<StoredSet> {
  const ordRow = await db.getFirstAsync<{ m: number | null }>('SELECT MAX(ord) AS m FROM set_entry WHERE session_id = ?', [s.sessionId]);
  const row: SetRow = {
    id: uuid(),
    session_id: s.sessionId,
    exercise_id: s.exerciseId,
    substituted_for_exercise_id: s.substitutedForExerciseId ?? null,
    ord: (ordRow?.m ?? 0) + 1,
    set_type: s.setType ?? 'working',
    weight_kg: s.weightKg,
    reps: s.reps,
    rpe: s.rpe ?? null,
    rir: s.rir ?? null,
    capture_method: s.captureMethod ?? 'manual',
    notes: s.notes ?? null,
    logged_at: s.at ?? nowIso(),
    user_tagged: s.userTagged ? 1 : 0,
  };
  await db.runAsync(
    `INSERT INTO set_entry (id, session_id, exercise_id, substituted_for_exercise_id, ord, set_type, weight_kg, reps, rpe, rir,
      capture_method, notes, logged_at, user_tagged) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      row.session_id,
      row.exercise_id,
      row.substituted_for_exercise_id,
      row.ord,
      row.set_type,
      row.weight_kg,
      row.reps,
      row.rpe,
      row.rir,
      row.capture_method,
      row.notes,
      row.logged_at,
      row.user_tagged,
    ],
  );
  return toSet(row);
}

export async function updateSet(
  db: Db,
  id: string,
  p: Partial<Pick<StoredSet, 'weightKg' | 'reps' | 'setType' | 'rpe' | 'rir' | 'notes' | 'userTagged'>>,
): Promise<void> {
  const map: Record<string, string> = {
    weightKg: 'weight_kg',
    reps: 'reps',
    setType: 'set_type',
    rpe: 'rpe',
    rir: 'rir',
    notes: 'notes',
    userTagged: 'user_tagged',
  };
  for (const [k, v] of Object.entries(p)) {
    const val = typeof v === 'boolean' ? (v ? 1 : 0) : (v as BindValue);
    await db.runAsync(`UPDATE set_entry SET ${map[k]} = ? WHERE id = ?`, [val, id]);
  }
}

export async function deleteSet(db: Db, id: string): Promise<void> {
  await db.runAsync('DELETE FROM set_entry WHERE id = ?', [id]);
}

export async function listSessionSets(db: Db, sessionId: string): Promise<StoredSet[]> {
  return (await db.getAllAsync<SetRow>('SELECT * FROM set_entry WHERE session_id = ? ORDER BY ord', [sessionId])).map(toSet);
}

export async function listExerciseSets(db: Db, exerciseId: string): Promise<StoredSet[]> {
  return (await db.getAllAsync<SetRow>('SELECT * FROM set_entry WHERE exercise_id = ? ORDER BY logged_at, ord', [exerciseId])).map(toSet);
}

export async function listAllSets(db: Db): Promise<StoredSet[]> {
  return (await db.getAllAsync<SetRow>('SELECT * FROM set_entry ORDER BY logged_at, ord', [])).map(toSet);
}

/** Sets of this exercise from the most recent earlier session (for pre-fill / "last time"). */
export async function lastSessionSets(db: Db, exerciseId: string, excludeSessionId?: string): Promise<StoredSet[]> {
  const r = await db.getFirstAsync<{ session_id: string }>(
    `SELECT s.session_id FROM set_entry s JOIN workout_session w ON w.id = s.session_id
     WHERE s.exercise_id = ? AND s.session_id != ? ORDER BY w.started_at DESC LIMIT 1`,
    [exerciseId, excludeSessionId ?? ''],
  );
  if (!r) return [];
  return (
    await db.getAllAsync<SetRow>('SELECT * FROM set_entry WHERE session_id = ? AND exercise_id = ? ORDER BY ord', [
      r.session_id,
      exerciseId,
    ])
  ).map(toSet);
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export interface TemplateExercise {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  targetRpe?: number | null;
}

export interface Template {
  id: string;
  name: string;
  exercises: TemplateExercise[];
  sourceText: string | null;
}

export async function saveTemplate(
  db: Db,
  name: string,
  exercises: TemplateExercise[],
  sourceText: string | null = null,
): Promise<Template> {
  const t: Template = { id: uuid(), name, exercises, sourceText };
  await db.runAsync('INSERT INTO template (id, name, structure, source_text, created_at) VALUES (?, ?, ?, ?, ?)', [
    t.id,
    name,
    JSON.stringify(exercises),
    sourceText,
    nowIso(),
  ]);
  return t;
}

export async function listTemplates(db: Db): Promise<Template[]> {
  const rows = await db.getAllAsync<{ id: string; name: string; structure: string; source_text: string | null }>(
    'SELECT * FROM template ORDER BY created_at DESC',
    [],
  );
  return rows.map((r) => ({ id: r.id, name: r.name, exercises: JSON.parse(r.structure), sourceText: r.source_text }));
}

export async function deleteTemplate(db: Db, id: string): Promise<void> {
  await db.runAsync('DELETE FROM template WHERE id = ?', [id]);
}

/** Build a template from what was actually done in a session (working sets only). */
export async function templateFromSession(db: Db, sessionId: string, name: string): Promise<Template> {
  const sets = (await listSessionSets(db, sessionId)).filter((s) => s.setType !== 'warmup');
  const byEx = new Map<string, StoredSet[]>();
  for (const s of sets) byEx.set(s.exerciseId, [...(byEx.get(s.exerciseId) ?? []), s]);
  const exercises: TemplateExercise[] = [...byEx.entries()].map(([exerciseId, ss]) => ({
    exerciseId,
    sets: ss.length,
    repMin: Math.min(...ss.map((s) => s.reps)),
    repMax: Math.max(...ss.map((s) => s.reps)),
  }));
  return saveTemplate(db, name, exercises);
}

// ---------------------------------------------------------------------------
// Export / import
// ---------------------------------------------------------------------------

export async function buildExport(db: Db): Promise<ExportBundle> {
  return {
    app: 'liftlog',
    version: EXPORT_VERSION,
    exportedAt: nowIso(),
    sessions: await listSessions(db, 1_000_000),
    sets: await listAllSets(db),
    bodyweight: await listBodyweight(db),
    customExercises: (await listExercises(db)).filter((e) => e.isCustom),
    templates: await listTemplates(db),
  };
}

/** Merge an export into the database. Existing rows with the same id are kept (import is safe to repeat). */
export async function importBundle(db: Db, b: ExportBundle): Promise<{ sessions: number; sets: number }> {
  for (const e of b.customExercises) {
    await db.runAsync(
      `INSERT OR IGNORE INTO exercise (id, name, equipment, primary_muscle, secondary_muscles, movement_pattern, uses_bodyweight, camera_supported, is_custom)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1)`,
      [e.id, e.name, e.equipment, e.primaryMuscle, JSON.stringify(e.secondaryMuscles), e.movementPattern, e.usesBodyweight ? 1 : 0],
    );
  }
  for (const s of b.sessions) {
    await db.runAsync(
      'INSERT OR IGNORE INTO workout_session (id, template_id, started_at, ended_at, mode, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [s.id, s.templateId, s.startedAt, s.endedAt ?? s.startedAt, s.mode, s.notes],
    );
  }
  for (const x of b.sets) {
    await db.runAsync(
      `INSERT OR IGNORE INTO set_entry (id, session_id, exercise_id, substituted_for_exercise_id, ord, set_type, weight_kg, reps, rpe, rir,
        capture_method, notes, logged_at, user_tagged) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        x.id,
        x.sessionId,
        x.exerciseId,
        x.substitutedForExerciseId ?? null,
        x.order,
        x.setType,
        x.weightKg,
        x.reps,
        x.rpe ?? null,
        x.rir ?? null,
        x.captureMethod,
        x.notes ?? null,
        x.loggedAt,
        x.userTagged ? 1 : 0,
      ],
    );
  }
  for (const w of b.bodyweight) {
    await db.runAsync('INSERT OR IGNORE INTO bodyweight_entry (id, date, weight_kg) VALUES (?, ?, ?)', [w.id, w.date, w.weightKg]);
  }
  for (const t of b.templates) {
    await db.runAsync('INSERT OR IGNORE INTO template (id, name, structure, source_text, created_at) VALUES (?, ?, ?, ?, ?)', [
      t.id,
      t.name,
      JSON.stringify(t.exercises),
      t.sourceText,
      nowIso(),
    ]);
  }
  return { sessions: b.sessions.length, sets: b.sets.length };
}
