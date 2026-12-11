import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { getProfile, listAllSets, listBodyweight, listExercises, listSessions } from '@/data/db';
import { currentBodyweight, sevenDayAverage } from '@/domain/bodyweight';
import { buildCoachPayload, type CoachPayload } from '@/domain/coach-chat';
import { coachNotes } from '@/domain/coach-notes';
import { comebackState } from '@/domain/comeback';
import { weeklySummary } from '@/domain/summary';
import { askCoachServer, useCoachConfig } from '@/state/coach-config';
import { localDate } from '@/domain/metrics';
import { useQuery } from '@/state/data';
import { Button, Card, Chip, Field, Row, Screen, Text } from '@/ui/components';
import { useColors } from '@/ui/theme';

const STARTERS = ['How did this week go?', 'Why is my progress slowing down?', 'What should I focus on next week?'];

interface Turn {
  q: string;
  a: string;
  warn?: boolean;
}

export default function CoachScreen() {
  const c = useColors();
  const { loaded, url, token, load } = useCoachConfig();
  const [nowMs] = useState(() => Date.now());
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    load();
  }, [load]);

  const { data } = useQuery(async (db) => ({
    sessions: await listSessions(db, 1_000_000),
    sets: await listAllSets(db),
    exercises: await listExercises(db),
    profile: await getProfile(db),
    bw: await listBodyweight(db),
  }));

  if (!data || !loaded)
    return (
      <Screen>
        <Text>Loading…</Text>
      </Screen>
    );

  if (!url || !token)
    return (
      <Screen>
        <Card>
          <Text variant="heading">Coach chat isn&apos;t set up</Text>
          <Text variant="muted">
            Chat needs a small coach server that holds your Anthropic API key (see server/coach in the repo). Your coach notes on the
            Progress tab work without it.
          </Text>
          <Button title="Open settings" kind="secondary" onPress={() => router.push('/settings')} />
        </Card>
      </Screen>
    );

  const now = new Date(nowMs).toISOString();
  const done = data.sessions.filter((s) => s.endedAt);
  const bw = sevenDayAverage(data.bw, localDate(now)) ?? currentBodyweight(data.bw);
  const cb = comebackState(
    now,
    done.map((s) => s.startedAt),
  );
  const payload: CoachPayload = buildCoachPayload({
    unit: data.profile.unitPref,
    goal: data.profile.goal,
    experience: data.profile.experience,
    bodyweightKg: bw,
    daysSinceLastWorkout: cb.kind === 'new' ? null : cb.daysSince,
    summary: weeklySummary(now, done, data.sets, data.exercises, { formula: data.profile.e1rmFormula, goal: data.profile.goal }),
    notes: coachNotes(now, data.sets, data.exercises, { formula: data.profile.e1rmFormula, bodyweightKg: bw }),
  });

  const ask = async (q: string) => {
    if (!q.trim() || busy) return;
    setBusy(true);
    setQuestion('');
    const r = await askCoachServer(url, token, payload, q);
    setTurns((t) => [
      ...t,
      'error' in r
        ? { q, a: r.error, warn: true }
        : r.ok
          ? { q, a: r.reply }
          : { q, a: `${r.reply}\n\nHeads up: this reply mentions numbers the app didn't calculate, so double-check them.`, warn: true },
    ]);
    setBusy(false);
  };

  return (
    <Screen>
      <Text variant="muted">The coach explains the numbers LiftLog has worked out. It doesn&apos;t invent new ones.</Text>
      {turns.map((t, i) => (
        <View key={i} style={{ gap: 6 }}>
          <Text style={{ fontWeight: '600' }}>{t.q}</Text>
          <Card>
            <Text style={t.warn ? { color: c.warn } : undefined}>{t.a}</Text>
          </Card>
        </View>
      ))}
      {turns.length === 0 && (
        <Row style={{ flexWrap: 'wrap' }}>
          {STARTERS.map((s) => (
            <Chip key={s} label={s} selected={false} onPress={() => ask(s)} />
          ))}
        </Row>
      )}
      <Field label="Your question" value={question} onChangeText={setQuestion} placeholder="Ask about your training" multiline />
      <Button title={busy ? 'Thinking…' : 'Ask'} onPress={() => ask(question)} disabled={busy || !question.trim()} />
    </Screen>
  );
}
