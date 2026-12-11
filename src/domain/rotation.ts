/**
 * "Up next": suggest the saved workout used least recently, so a split (Push/Pull/Legs,
 * Upper/Lower) rotates without the user keeping track. Never-used workouts come first,
 * in their saved order.
 */
export function orderByUpNext<T extends { id: string }>(templates: T[], sessions: { templateId: string | null; startedAt: string }[]): T[] {
  const lastUsed = new Map<string, string>();
  for (const s of sessions) {
    if (!s.templateId) continue;
    const prev = lastUsed.get(s.templateId);
    if (!prev || s.startedAt > prev) lastUsed.set(s.templateId, s.startedAt);
  }
  return templates
    .map((t, i) => ({ t, i, last: lastUsed.get(t.id) ?? '' }))
    .sort((a, b) => a.last.localeCompare(b.last) || a.i - b.i)
    .map((x) => x.t);
}
