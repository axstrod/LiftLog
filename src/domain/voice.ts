/**
 * Voice logging grammar (spec Part 2D). Deterministic first; anything it can't parse is
 * returned as `unknown` and must never be saved without the user confirming.
 *
 * Examples: "100 for 8", "100 kilos times 8", "225 pounds by 5 rpe 8", "8 reps at 100",
 * "60 for 10 warm up", "same again", "undo", "swap", "bodyweight for 12", "8 reps".
 */
import type { SetType, Unit } from './types';

export type VoiceCommand =
  | { kind: 'set'; weight: number | null; unit: Unit | null; reps: number; rpe: number | null; setType: SetType | null }
  | { kind: 'repeat'; rpe: number | null }
  | { kind: 'undo' }
  | { kind: 'swap' }
  | { kind: 'unknown'; text: string };

const SMALL: Record<string, number> = {
  zero: 0,
  oh: 0,
  one: 1,
  a: 1,
  two: 2,
  three: 3,
  four: 4,
  for_: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/** Turn spelled-out numbers into digits: "one hundred and two point five" -> "102.5", "eight" -> "8". */
export function wordsToDigits(text: string): string {
  const tokens = text.split(/\s+/);
  const out: string[] = [];
  let i = 0;
  const isNumWord = (t: string) => t in SMALL || t in TENS || t === 'hundred';
  while (i < tokens.length) {
    const t = tokens[i];
    // "a" and "oh" only count as numbers when followed by "hundred" / digits context
    if (!isNumWord(t) || ((t === 'a' || t === 'oh') && tokens[i + 1] !== 'hundred')) {
      out.push(t);
      i++;
      continue;
    }
    let total = 0;
    let current = 0;
    let consumed = false;
    // Gym shorthand: "one forty" = 140, "two twenty five" = 225, "one oh five" = 105, "three fifteen" = 315.
    const next = tokens[i + 1];
    if (
      t in SMALL &&
      SMALL[t] >= 1 &&
      SMALL[t] <= 9 &&
      t !== 'a' &&
      next &&
      (next in TENS || (next in SMALL && SMALL[next] >= 10) || next === 'oh')
    ) {
      total = SMALL[t] * 100;
      i++;
      if (tokens[i] === 'oh') i++;
    }
    while (i < tokens.length) {
      const w = tokens[i];
      if (w in TENS) current += TENS[w];
      else if (w in SMALL && !(w === 'a' && tokens[i + 1] !== 'hundred')) current += SMALL[w];
      else if (w === 'hundred') current = (current || 1) * 100;
      else if (w === 'and' && consumed && i + 1 < tokens.length && isNumWord(tokens[i + 1]) && tokens[i + 2] !== 'half') {
        // "hundred and two" (but leave "and a half" for below)
      } else break;
      consumed = true;
      i++;
    }
    total += current;
    let num = String(total);
    if (tokens[i] === 'point' && tokens[i + 1] && (tokens[i + 1] in SMALL || /^\d$/.test(tokens[i + 1]))) {
      num += '.' + (tokens[i + 1] in SMALL ? SMALL[tokens[i + 1]] : tokens[i + 1]);
      i += 2;
    } else if (tokens[i] === 'and' && tokens[i + 1] === 'a' && tokens[i + 2] === 'half') {
      num = String(total + 0.5);
      i += 3;
    }
    out.push(num);
  }
  return out.join(' ');
}

function normalise(raw: string): string {
  let t = raw
    .toLowerCase()
    .replace(/[,!?]/g, ' ')
    .replace(/(\d)\s*x\s*(\d)/g, '$1 x $2');
  t = t.replace(/\bwarm[\s-]?ups?\b/g, ' warmup ').replace(/\bdrop[\s-]?sets?\b/g, ' dropset ');
  t = t.replace(/\bto failure\b|\bfailure\b|\bamrap\b/g, ' failure ');
  t = t.replace(/\b(\d+(?:\.\d+)?)\s*(kgs?|kilos?|kilograms?)\b/g, '$1 kg').replace(/\b(\d+(?:\.\d+)?)\s*(lbs?|pounds?)\b/g, '$1 lb');
  // "for" between numbers is common dictation for "4" too; protect the joiner first.
  t = t.replace(/\bfour\b/g, '4');
  t = wordsToDigits(t.replace(/\s+/g, ' ').trim());
  t = t.replace(/\b(kgs?|kilos?|kilograms?)\b/g, 'kg').replace(/\b(lbs?|pounds?)\b/g, 'lb');
  return t.replace(/\s+/g, ' ').trim();
}

const NUM = '(\\d+(?:\\.\\d+)?)';

export function parseVoice(raw: string): VoiceCommand {
  const t = normalise(raw);
  if (!t) return { kind: 'unknown', text: raw };
  if (/^(undo|delete( that| the)? last( set)?|scratch that|remove( last)?( set)?)$/.test(t)) return { kind: 'undo' };
  if (/^(swap|swap (it|exercise|this)|bench (is )?taken|switch exercise)$/.test(t)) return { kind: 'swap' };

  const rpeM = new RegExp(`(?:rpe|@)\\s*${NUM}`).exec(t);
  const rpe = rpeM ? parseFloat(rpeM[1]) : null;
  const validRpe = rpe != null && rpe >= 1 && rpe <= 10 ? rpe : null;
  const rest = rpeM ? t.replace(rpeM[0], ' ').trim() : t;

  if (/^(same( again)?|repeat( that| last)?|again|one more( set)?|same set)$/.test(rest)) return { kind: 'repeat', rpe: validRpe };

  let setType: SetType | null = null;
  if (/\bwarmup\b/.test(rest)) setType = 'warmup';
  else if (/\bdropset\b/.test(rest)) setType = 'drop';
  else if (/\bfailure\b/.test(rest)) setType = 'failure';
  const core = rest
    .replace(/\b(warmup|dropset|failure|set|sets|of|with|did|i|just)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const unitOf = (u?: string): Unit | null => (u === 'kg' ? 'kg' : u === 'lb' ? 'lb' : null);
  const JOIN = '(?:for|x|times|by|\\*)';

  // "100 kg for 8 (reps)"
  let m = new RegExp(`^${NUM}\\s*(kg|lb)?\\s*${JOIN}\\s*(\\d+)(?:\\s*reps?)?$`).exec(core);
  if (m) return { kind: 'set', weight: parseFloat(m[1]), unit: unitOf(m[2]), reps: parseInt(m[3], 10), rpe: validRpe, setType };
  // "8 reps at 100 kg" / "8 at 100"
  m = new RegExp(`^(\\d+)\\s*(?:reps?)?\\s*(?:at|with)\\s*${NUM}\\s*(kg|lb)?$`).exec(core);
  if (m) return { kind: 'set', weight: parseFloat(m[2]), unit: unitOf(m[3]), reps: parseInt(m[1], 10), rpe: validRpe, setType };
  // "bodyweight for 12"
  m = new RegExp(`^(?:bodyweight|body weight|bw)\\s*${JOIN}?\\s*(\\d+)(?:\\s*reps?)?$`).exec(core);
  if (m) return { kind: 'set', weight: 0, unit: null, reps: parseInt(m[1], 10), rpe: validRpe, setType };
  // "8 reps" (keep current weight)
  m = /^(\d+)\s*reps?$/.exec(core);
  if (m) return { kind: 'set', weight: null, unit: null, reps: parseInt(m[1], 10), rpe: validRpe, setType };

  return { kind: 'unknown', text: raw };
}
