/**
 * LiftLog coach server: keeps the Anthropic API key off the phone.
 * POST /coach  { payload: CoachPayload, question: string }  ->  { reply, ok, unknownNumbers? }
 * The app computes every number; this server only asks Claude to explain them,
 * then rejects replies containing numbers that were not in the payload.
 *
 * Env: ANTHROPIC_API_KEY (required), COACH_TOKEN (shared secret the app sends), PORT (default 8787).
 */
import Anthropic from '@anthropic-ai/sdk';
import { createServer } from 'node:http';
import { checkCoachReply, COACH_SYSTEM_PROMPT, coachUserMessage, type CoachPayload } from '../../src/domain/coach-chat';

const MODEL = 'claude-opus-5-5';
const MAX_BODY = 32_000;
const MAX_QUESTION = 1_000;
const TOKEN = process.env.COACH_TOKEN;
if (!TOKEN) throw new Error('Set COACH_TOKEN so only your app can use this server.');

const client = new Anthropic();

export async function askCoach(payload: CoachPayload, question: string) {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    // Short explanations: low effort is enough and keeps replies fast.
    output_config: { effort: 'low' },
    // If a safety classifier declines, the API retries on a fallback model in the same call.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: [{ type: 'text', text: COACH_SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: coachUserMessage(payload, question) }],
  });
  if (response.stop_reason === 'refusal') return { ok: false as const, reply: "I can't help with that one.", unknownNumbers: [] };
  const text = response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
  const checked = checkCoachReply(text, payload);
  return checked.ok
    ? { ok: true as const, reply: checked.text }
    : { ok: false as const, reply: checked.text, unknownNumbers: checked.unknownNumbers };
}

const send = (res: import('node:http').ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/coach') return send(res, 404, { error: 'not found' });
  if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(res, 401, { error: 'unauthorized' });
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY) return send(res, 413, { error: 'too large' });
  }
  let body: { payload?: CoachPayload; question?: string };
  try {
    body = JSON.parse(raw);
  } catch {
    return send(res, 400, { error: 'bad json' });
  }
  if (!body.payload || typeof body.question !== 'string' || !body.question.trim() || body.question.length > MAX_QUESTION)
    return send(res, 400, { error: 'payload and question (1-1000 chars) required' });
  try {
    send(res, 200, await askCoach(body.payload, body.question));
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return send(res, 429, { error: 'busy, try again shortly' });
    if (e instanceof Anthropic.AuthenticationError) return send(res, 500, { error: 'server API key is invalid' });
    if (e instanceof Anthropic.APIError) return send(res, 502, { error: `coach unavailable (${e.status})` });
    send(res, 500, { error: 'unexpected error' });
  }
}).listen(Number(process.env.PORT ?? 8787), () => console.log(`coach server on :${process.env.PORT ?? 8787}`));
