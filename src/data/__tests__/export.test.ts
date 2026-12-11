import { addSet, buildExport, endSession, importBundle, listAllSets, listExercises, listSessions, migrate, startSession } from '../db';
import { parseExport, setsToCsv } from '../export';
import { createTestDb } from '@/test-utils/sqljs-db';

it('exports to JSON and imports into a fresh database without duplicates', async () => {
  const a = await createTestDb();
  await migrate(a);
  const s = await startSession(a, { at: '2026-12-01T10:00:00Z' });
  await addSet(a, { sessionId: s.id, exerciseId: 'bench_press', weightKg: 100, reps: 5, notes: 'felt "easy", fast' });
  await endSession(a, s.id);
  const json = JSON.stringify(await buildExport(a));

  const b = await createTestDb();
  await migrate(b);
  const bundle = parseExport(json);
  await importBundle(b, bundle);
  await importBundle(b, bundle); // repeat-safe
  expect((await listAllSets(b)).length).toBe(1);
  expect((await listSessions(b)).length).toBe(1);

  const csv = setsToCsv(await listAllSets(b), await listSessions(b), await listExercises(b));
  expect(csv.split('\n')[0]).toContain('weight_kg');
  expect(csv).toContain('Bench Press,1,working,100,5');
  expect(csv).toContain('"felt ""easy"", fast"');
});

it('rejects files that are not LiftLog exports', () => {
  expect(() => parseExport('{"foo":1}')).toThrow('Not a LiftLog export file');
});
