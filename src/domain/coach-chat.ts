/**
 * Coach chat (Phase 2b). The app computes every number; the language model only explains.
 * This module builds the facts payload and the system prompt, and checks the reply.
 * Numbers in the payload are in the user's display unit so the model never converts.
 */
import { numbersNotInPayload } from './coach';
import type { CoachNotes } from './coach-notes';
import type { WeeklySummary } from './summary';
import type { Unit } from './types';
import { kgToLb, roundTo } from './units';

export interface CoachPayload {
  unit: Unit;
  goal: 'strength' | 'muscle' | 'general';
  experience: string;
  bodyweight: number | null;
  daysSinceLastWorkout: number | null;
  thisWeek: {
    workouts: number;
    workoutsPerWeekLast4: number;
    workingSets: number;
    volume: number;
    volumeChangePct: number | null;
    setsPerMuscle: Record<string, number>;
    musclesUnder10Sets: string[];
  };
  lifts: { name: string; bestE1rm: number; previousBestE1rm: number | null }[];
  stalled: { name: string; avgRir: number | null; advice: string; deloadWeight: number | null }[];
  strengthForBodyweight: { name: string; ratio: number }[];
}

export function buildCoachPayload(input: {
  unit: Unit;
  goal: CoachPayload['goal'];
  experience: string;
  bodyweightKg: number | null;
  daysSinceLastWorkout: number | null;
  summary: WeeklySummary;
  notes: CoachNotes;
}): CoachPayload {
  const w = (kg: number) => roundTo(input.unit === 'lb' ? kgToLb(kg) : kg, 0.5);
  const s = input.summary;
  return {
    unit: input.unit,
    goal: input.goal,
    experience: input.experience,
    bodyweight: input.bodyweightKg == null ? null : roundTo(input.unit === 'lb' ? kgToLb(input.bodyweightKg) : input.bodyweightKg, 0.1),
    daysSinceLastWorkout: input.daysSinceLastWorkout,
    thisWeek: {
      workouts: s.sessions,
      workoutsPerWeekLast4: roundTo(s.sessionsLast4WeeksAvg, 0.1),
      workingSets: s.workingSets,
      volume: Math.round(input.unit === 'lb' ? kgToLb(s.volumeKg) : s.volumeKg),
      volumeChangePct: s.volumeChangePct == null ? null : Math.round(s.volumeChangePct),
      setsPerMuscle: Object.fromEntries(Object.entries(s.setsPerMuscle).map(([m, n]) => [m, n ?? 0])),
      musclesUnder10Sets: s.musclesUnderTarget,
    },
    lifts: s.liftChanges.slice(0, 10).map((l) => ({
      name: l.name,
      bestE1rm: w(l.bestE1rmKg),
      previousBestE1rm: l.previousBestE1rmKg == null ? null : w(l.previousBestE1rmKg),
    })),
    stalled: input.notes.stalled.map((l) => ({
      name: l.name,
      avgRir: l.avgRir,
      advice: l.advice,
      deloadWeight: l.deloadKg == null ? null : w(l.deloadKg),
    })),
    strengthForBodyweight: input.notes.relativeStrength.slice(0, 5),
  };
}

/** Fixed (cacheable) system prompt. The payload goes in the user turn. */
export const COACH_SYSTEM_PROMPT = `You are the coach inside LiftLog, a strength-training log. You explain the lifter's numbers and answer questions about their training in plain, friendly language.

Rules:
- The app has already computed every number. Use only numbers that appear in the FACTS JSON. Never calculate, estimate or invent a new number (no new weights, percentages, rep targets or dates). If the lifter asks for a number that is not in FACTS, say the app does not have it yet and suggest what to log.
- Weights are in the unit given by "unit". e1RM means estimated one-rep max.
- "stalled" lists lifts with no new best for 3 weeks, with the app's advice: deload (use deloadWeight for one lighter week), push_harder (train closer to failure, 1 to 2 reps in reserve), change_reps (try a different rep range for 3 to 4 weeks).
- Lead with consistency before performance. Be encouraging, never guilt-tripping.
- You are not a doctor. For pain or injury, advise stopping the exercise and seeing a professional.
- Keep replies under 120 words unless the lifter asks for more. No tables.`;

export function coachUserMessage(payload: CoachPayload, question: string): string {
  return `FACTS:\n${JSON.stringify(payload)}\n\nQUESTION:\n${question.trim()}`;
}

export type CheckedReply = { ok: true; text: string } | { ok: false; text: string; unknownNumbers: string[] };

/** Reject replies that contain numbers the app did not supply (spec acceptance criterion). */
export function checkCoachReply(reply: string, payload: CoachPayload): CheckedReply {
  const unknown = numbersNotInPayload(reply, payload);
  return unknown.length ? { ok: false, text: reply, unknownNumbers: unknown } : { ok: true, text: reply };
}
