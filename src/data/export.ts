import type { BodyweightEntry, Exercise } from '@/domain/types';
import type { Session, StoredSet, Template } from './db';

export const EXPORT_VERSION = 1;

export interface ExportBundle {
  app: 'liftlog';
  version: number;
  exportedAt: string;
  sessions: Session[];
  sets: StoredSet[];
  bodyweight: BodyweightEntry[];
  customExercises: Exercise[];
  templates: Template[];
}

const esc = (v: unknown): string => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One row per set; weights in kg (the unit is in the header, so spreadsheets stay unambiguous). */
export function setsToCsv(sets: StoredSet[], sessions: Session[], exercises: Exercise[]): string {
  const sById = Object.fromEntries(sessions.map((s) => [s.id, s]));
  const eById = Object.fromEntries(exercises.map((e) => [e.id, e]));
  const header = [
    'session_start',
    'exercise',
    'set_order',
    'set_type',
    'weight_kg',
    'reps',
    'rpe',
    'rir',
    'capture_method',
    'substituted_for',
    'notes',
    'logged_at',
  ];
  const rows = sets.map((x) =>
    [
      sById[x.sessionId]?.startedAt ?? '',
      eById[x.exerciseId]?.name ?? x.exerciseId,
      x.order,
      x.setType,
      x.weightKg,
      x.reps,
      x.rpe ?? '',
      x.rir ?? '',
      x.captureMethod,
      x.substitutedForExerciseId ? (eById[x.substitutedForExerciseId]?.name ?? x.substitutedForExerciseId) : '',
      x.notes ?? '',
      x.loggedAt,
    ]
      .map(esc)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n') + '\n';
}

export function parseExport(json: string): ExportBundle {
  const data = JSON.parse(json) as Partial<ExportBundle>;
  if (data.app !== 'liftlog' || typeof data.version !== 'number') throw new Error('Not a LiftLog export file');
  if (data.version > EXPORT_VERSION) throw new Error('This export is from a newer version of LiftLog');
  return {
    app: 'liftlog',
    version: data.version,
    exportedAt: data.exportedAt ?? '',
    sessions: data.sessions ?? [],
    sets: data.sets ?? [],
    bodyweight: data.bodyweight ?? [],
    customExercises: data.customExercises ?? [],
    templates: data.templates ?? [],
  };
}
