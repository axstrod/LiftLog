/**
 * Parse a pasted program ("Bench Press 3x5", "Squat 4 x 6-8 @8", "RDL: 3 sets of 10") into
 * days of template exercises. Lines without a sets x reps pattern start a new day
 * ("Day 1", "Push", "Monday:"). The user always confirms the result before saving.
 */
import type { Exercise } from './types';

export interface ParsedItem {
  line: string;
  exerciseId: string | null; // null = no match; user picks one
  name: string;
  sets: number;
  repMin: number;
  repMax: number;
  targetRpe: number | null;
}

export interface ParsedDay {
  name: string;
  items: ParsedItem[];
}

const ALIASES: Record<string, string> = {
  bench: 'bench_press',
  'flat bench': 'bench_press',
  'bench press': 'bench_press',
  squat: 'back_squat',
  squats: 'back_squat',
  'back squat': 'back_squat',
  deadlift: 'deadlift',
  deadlifts: 'deadlift',
  dl: 'deadlift',
  ohp: 'overhead_press',
  'military press': 'overhead_press',
  'shoulder press': 'db_shoulder_press',
  rdl: 'romanian_deadlift',
  rdls: 'romanian_deadlift',
  row: 'barbell_row',
  rows: 'barbell_row',
  'bent over row': 'barbell_row',
  pullups: 'pull_up',
  'pull ups': 'pull_up',
  chinups: 'chin_up',
  'chin ups': 'chin_up',
  pulldown: 'lat_pulldown',
  pulldowns: 'lat_pulldown',
  'lat pulldowns': 'lat_pulldown',
  dips: 'dip',
  curls: 'db_curl',
  curl: 'db_curl',
  pushdowns: 'triceps_pushdown',
  pushdown: 'triceps_pushdown',
  'tricep pushdown': 'triceps_pushdown',
  'lateral raises': 'lateral_raise',
  'lat raises': 'lateral_raise',
  'leg curls': 'lying_leg_curl',
  'leg curl': 'lying_leg_curl',
  'leg extensions': 'leg_extension',
  'calf raises': 'standing_calf_raise',
  'face pulls': 'face_pull',
  'incline bench': 'incline_bench_press',
  'incline db press': 'incline_db_press',
  'db bench': 'db_bench_press',
  'hip thrusts': 'hip_thrust',
  'split squats': 'bulgarian_split_squat',
  bulgarians: 'bulgarian_split_squat',
  lunges: 'walking_lunge',
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/\bdumbbells?\b/g, 'db')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function matchExercise(name: string, library: Exercise[]): string | null {
  const n = norm(name);
  if (!n) return null;
  if (ALIASES[n]) return ALIASES[n];
  const byNorm = library.map((e) => ({ id: e.id, n: norm(e.name) }));
  const exact = byNorm.find((e) => e.n === n || e.n === `${n}s` || `${e.n}s` === n);
  if (exact) return exact.id;
  // Every word of the input appears in the exercise name: pick the shortest such name.
  const words = n.split(' ');
  const contained = byNorm.filter((e) => words.every((w) => e.n.split(' ').some((x) => x === w || x === `${w}s` || `${x}s` === w)));
  if (contained.length) return contained.sort((a, b) => a.n.length - b.n.length)[0].id;
  return null;
}

// "3x5", "3 x 6-8", "3x8-10", "3 sets of 10", "3 sets x 12", optional "@8" or "RPE 8"
const SETS_REPS = /(\d+)\s*(?:x|×|sets?\s*(?:of|x)?)\s*(\d+)(?:\s*[-–to]+\s*(\d+))?/i;
const RPE = /(?:@\s*|rpe\s*)(\d+(?:\.\d)?)/i;

export function parseProgram(text: string, library: Exercise[]): ParsedDay[] {
  const days: ParsedDay[] = [];
  let current: ParsedDay | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^[\s\-*•\d.)]+(?=[A-Za-z])/, '').trim();
    if (!line) continue;
    const m = SETS_REPS.exec(line);
    if (!m) {
      current = { name: line.replace(/[:\-–]+$/, '').trim(), items: [] };
      days.push(current);
      continue;
    }
    if (!current) {
      current = { name: 'Day 1', items: [] };
      days.push(current);
    }
    const name = line
      .slice(0, m.index)
      .replace(/[:\-–,]+\s*$/, '')
      .trim();
    const sets = parseInt(m[1], 10);
    const a = parseInt(m[2], 10);
    const b = m[3] ? parseInt(m[3], 10) : a;
    const rpe = RPE.exec(line.slice(m.index + m[0].length));
    current.items.push({
      line: raw.trim(),
      exerciseId: matchExercise(name, library),
      name,
      sets,
      repMin: Math.min(a, b),
      repMax: Math.max(a, b),
      targetRpe: rpe ? parseFloat(rpe[1]) : null,
    });
  }
  return days.filter((d) => d.items.length > 0);
}
