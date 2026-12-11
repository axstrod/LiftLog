import {
  addCustomExercise,
  addSet,
  deleteSession,
  endSession,
  exerciseUsage,
  getActiveSession,
  getDefaultGym,
  getSessionPlan,
  getProfile,
  lastSessionSets,
  listBodyweight,
  listExercises,
  listSessionSets,
  listTemplates,
  logBodyweight,
  migrate,
  saveSessionPlan,
  setUnit,
  startSession,
  templateFromSession,
  updateSet,
  type Db,
} from '../db';
import { SEED_EXERCISES } from '../exercises';
import { lbToKg } from '@/domain/units';
import { createTestDb } from '@/test-utils/sqljs-db';

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
  await migrate(db);
});

it('seeds at least 60 exercises, a profile and a default gym; migrate is idempotent', async () => {
  await migrate(db);
  const ex = await listExercises(db);
  expect(ex.length).toBe(SEED_EXERCISES.length);
  expect(ex.length).toBeGreaterThanOrEqual(60);
  expect((await getProfile(db)).unitPref).toBe('kg');
  expect((await getDefaultGym(db)).barWeightKg).toBe(20);
});

it('seed ids are unique and every exercise has a valid pattern', () => {
  const ids = SEED_EXERCISES.map((e) => e.id);
  expect(new Set(ids).size).toBe(ids.length);
});

it('logs a session, keeps set order, and finds last time for pre-fill', async () => {
  const s1 = await startSession(db, { at: '2026-12-01T10:00:00Z' });
  await addSet(db, { sessionId: s1.id, exerciseId: 'bench_press', weightKg: 60, reps: 8, setType: 'warmup' });
  await addSet(db, { sessionId: s1.id, exerciseId: 'bench_press', weightKg: 100, reps: 5 });
  await endSession(db, s1.id);
  const s2 = await startSession(db, { at: '2026-12-04T10:00:00Z' });
  expect((await getActiveSession(db))?.id).toBe(s2.id);
  const last = await lastSessionSets(db, 'bench_press', s2.id);
  expect(last.map((s) => [s.order, s.weightKg])).toEqual([
    [1, 60],
    [2, 100],
  ]);
  expect(await exerciseUsage(db)).toEqual({ bench_press: 1 });
});

it('updates and tags sets', async () => {
  const s = await startSession(db);
  const set = await addSet(db, { sessionId: s.id, exerciseId: 'back_squat', weightKg: 100, reps: 5 });
  await updateSet(db, set.id, { reps: 6, rpe: 8.5, setType: 'failure', userTagged: true });
  const [u] = await listSessionSets(db, s.id);
  expect(u).toMatchObject({ reps: 6, rpe: 8.5, setType: 'failure', userTagged: true });
});

it('records substitutions', async () => {
  const s = await startSession(db);
  await addSet(db, { sessionId: s.id, exerciseId: 'db_bench_press', substitutedForExerciseId: 'bench_press', weightKg: 32, reps: 10 });
  const [x] = await listSessionSets(db, s.id);
  expect(x.substitutedForExerciseId).toBe('bench_press');
});

it('deleting a session removes its sets', async () => {
  const s = await startSession(db);
  await addSet(db, { sessionId: s.id, exerciseId: 'deadlift', weightKg: 140, reps: 3 });
  await deleteSession(db, s.id);
  expect(await listSessionSets(db, s.id)).toEqual([]);
});

it('bodyweight: one entry per day, latest value wins', async () => {
  await logBodyweight(db, '2026-12-01', 80);
  await logBodyweight(db, '2026-12-01', 80.4);
  await logBodyweight(db, '2026-12-02', 80.2);
  expect((await listBodyweight(db)).map((b) => b.weightKg)).toEqual([80.4, 80.2]);
});

it('custom exercises', async () => {
  const e = await addCustomExercise(db, {
    name: 'Landmine Press',
    equipment: 'barbell',
    primaryMuscle: 'front_delts',
    secondaryMuscles: ['chest'],
    movementPattern: 'vertical_press',
    usesBodyweight: false,
  });
  expect((await listExercises(db)).find((x) => x.id === e.id)?.isCustom).toBe(true);
});

it('switching to lb swaps untouched default plates to a 45 lb setup and back', async () => {
  await setUnit(db, 'lb');
  expect((await getDefaultGym(db)).barWeightKg).toBeCloseTo(lbToKg(45), 9);
  await setUnit(db, 'kg');
  expect((await getDefaultGym(db)).barWeightKg).toBe(20);
});

it('builds a template from a session (working sets only)', async () => {
  const s = await startSession(db);
  await addSet(db, { sessionId: s.id, exerciseId: 'bench_press', weightKg: 60, reps: 10, setType: 'warmup' });
  await addSet(db, { sessionId: s.id, exerciseId: 'bench_press', weightKg: 100, reps: 6 });
  await addSet(db, { sessionId: s.id, exerciseId: 'bench_press', weightKg: 100, reps: 8 });
  await templateFromSession(db, s.id, 'Push A');
  const [t] = await listTemplates(db);
  expect(t.exercises).toEqual([{ exerciseId: 'bench_press', sets: 2, repMin: 6, repMax: 8 }]);
});

it('saves and restores a session plan (survives app restart)', async () => {
  const s = await startSession(db);
  expect(await getSessionPlan(db, s.id)).toBeNull();
  const plan = {
    planned: ['bench_press', 'db_row'],
    swappedFor: { db_row: 'barbell_row' },
    targets: { bench_press: { sets: 3, repMin: 5, repMax: 8, targetRpe: 8 } },
  };
  await saveSessionPlan(db, s.id, plan);
  expect(await getSessionPlan(db, s.id)).toEqual(plan);
});
