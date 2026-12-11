import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import {
  deleteTemplate,
  getActiveSession,
  getProfile,
  listBodyweight,
  listExercises,
  listSessions,
  listTemplates,
  logBodyweight,
  startSession,
  type Template,
} from '@/data/db';
import { currentBodyweight } from '@/domain/bodyweight';
import { orderByUpNext } from '@/domain/rotation';
import { formatWeight, fromDisplay } from '@/domain/units';
import { useQuery, useWrite } from '@/state/data';
import { useSessionUi } from '@/state/session-ui';
import { Button, Card, Field, Row, Screen, Text } from '@/ui/components';

export default function TrainScreen() {
  const write = useWrite();
  const setPlan = useSessionUi((s) => s.setPlan);
  const { data } = useQuery(async (db) => ({
    active: await getActiveSession(db),
    templates: await listTemplates(db),
    sessions: await listSessions(db, 200),
    profile: await getProfile(db),
    bodyweight: await listBodyweight(db),
    exercises: await listExercises(db),
  }));
  const [bw, setBw] = useState('');

  if (!data)
    return (
      <Screen>
        <Text>Loading…</Text>
      </Screen>
    );
  const unit = data.profile.unitPref;
  const exName = Object.fromEntries(data.exercises.map((e) => [e.id, e.name]));
  const avg = currentBodyweight(data.bodyweight);

  const start = async (t?: Template, mode: 'normal' | 'short' = 'normal') => {
    if (data.active) {
      router.push(`/session/${data.active.id}`);
      return;
    }
    const s = await write((db) => startSession(db, { templateId: t?.id, mode }));
    if (t) {
      const items = mode === 'short' ? t.exercises.slice(0, 2).map((e) => ({ ...e, sets: Math.min(e.sets, 3) })) : t.exercises;
      setPlan(s.id, items);
    }
    router.push(`/session/${s.id}`);
  };

  return (
    <Screen>
      <Text variant="title">Train</Text>

      {data.active ? (
        <Card>
          <Text variant="heading">Workout in progress</Text>
          <Text variant="muted">
            Started {new Date(data.active.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </Text>
          <Button title="Resume workout" onPress={() => router.push(`/session/${data.active!.id}`)} />
        </Card>
      ) : (
        <Button title="Start empty workout" onPress={() => start()} />
      )}

      <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
        <Text variant="heading">Your workouts</Text>
        <Button title="Paste a program" kind="ghost" onPress={() => router.push('/program-import')} />
      </Row>
      {data.templates.length === 0 && (
        <Text variant="muted">No saved workouts yet. Finish a workout and save it, or paste a program you already follow.</Text>
      )}
      {orderByUpNext(data.templates, data.sessions).map((t, i) => (
        <Card key={t.id}>
          <Text variant="heading">{t.name}</Text>
          {i === 0 && data.templates.length > 1 && <Text variant="small">Up next</Text>}
          <Text variant="muted" numberOfLines={2}>
            {t.exercises
              .map(
                (e) => `${exName[e.exerciseId] ?? e.exerciseId} ${e.sets}×${e.repMin === e.repMax ? e.repMin : `${e.repMin}-${e.repMax}`}`,
              )
              .join(' · ')}
          </Text>
          <Row>
            <Button title="Start" onPress={() => start(t)} style={{ flex: 1 }} />
            <Button title="20-min version" kind="secondary" onPress={() => start(t, 'short')} style={{ flex: 1 }} />
          </Row>
          <Button
            title="Delete"
            kind="ghost"
            onPress={() =>
              Alert.alert('Delete workout?', t.name, [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => write((db) => deleteTemplate(db, t.id)) },
              ])
            }
          />
        </Card>
      ))}

      <Card>
        <Text variant="heading">Bodyweight</Text>
        <Text variant="muted">
          {avg != null ? `7-day average: ${formatWeight(avg, unit)}` : 'Log your weight to track the 7-day average.'}
        </Text>
        <Field label={`Today (${unit})`} value={bw} onChangeText={setBw} keyboardType="decimal-pad" placeholder="e.g. 80.5" />
        <Button
          title="Save weight"
          kind="secondary"
          disabled={!(parseFloat(bw) > 0)}
          onPress={async () => {
            const today = new Date();
            const local = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
            await write((db) => logBodyweight(db, local, fromDisplay(parseFloat(bw.replace(',', '.')), unit)));
            setBw('');
          }}
        />
      </Card>
    </Screen>
  );
}
