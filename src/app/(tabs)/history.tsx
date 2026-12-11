import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { getProfile, listAllSets, listExercises, listSessions } from '@/data/db';
import { trainingCalendar } from '@/domain/calendar';
import { formatWeight } from '@/domain/units';
import { useQuery } from '@/state/data';
import { Card, Screen, Text } from '@/ui/components';
import { useColors } from '@/ui/theme';

const WEEKS = 12;

function ConsistencyGrid({ starts }: { starts: string[] }) {
  const c = useColors();
  const [now] = useState(() => new Date().toISOString());
  const cols = trainingCalendar(now, starts, WEEKS);
  const total = cols.flat().reduce((a, d) => a + d.workouts, 0);
  return (
    <Card>
      <Text variant="heading">Last {WEEKS} weeks</Text>
      <View style={{ flexDirection: 'row', gap: 3 }} accessible accessibilityLabel={`${total} workouts in the last ${WEEKS} weeks`}>
        {cols.map((col) => (
          <View key={col[0].date} style={{ flex: 1, gap: 3 }}>
            {col.map((d) => (
              <View
                key={d.date}
                style={{
                  aspectRatio: 1,
                  borderRadius: 3,
                  backgroundColor: d.future ? 'transparent' : d.workouts > 0 ? c.good : c.cardAlt,
                }}
              />
            ))}
          </View>
        ))}
      </View>
      <Text variant="muted">
        {total} {total === 1 ? 'workout' : 'workouts'} · {(total / WEEKS).toFixed(1)} a week on average
      </Text>
    </Card>
  );
}

export default function HistoryScreen() {
  const { data } = useQuery(async (db) => ({
    sessions: await listSessions(db, 200),
    sets: await listAllSets(db),
    exercises: await listExercises(db),
    profile: await getProfile(db),
  }));
  if (!data)
    return (
      <Screen>
        <Text>Loading…</Text>
      </Screen>
    );
  const exName = Object.fromEntries(data.exercises.map((e) => [e.id, e.name]));
  return (
    <Screen>
      <Text variant="title">History</Text>
      {data.sessions.length === 0 && <Text variant="muted">Your finished workouts will show up here.</Text>}
      {data.sessions.length > 0 && <ConsistencyGrid starts={data.sessions.filter((s) => s.endedAt).map((s) => s.startedAt)} />}
      {data.sessions.map((s) => {
        const sets = data.sets.filter((x) => x.sessionId === s.id);
        const working = sets.filter((x) => x.setType !== 'warmup');
        const exIds = [...new Set(sets.map((x) => x.exerciseId))];
        const volume = working.reduce((a, x) => a + x.weightKg * x.reps, 0);
        const mins = s.endedAt ? Math.round((Date.parse(s.endedAt) - Date.parse(s.startedAt)) / 60000) : null;
        return (
          <Pressable key={s.id} onPress={() => router.push(`/session/${s.id}`)} accessibilityRole="button">
            <Card>
              <Text variant="heading">
                {new Date(s.startedAt).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                {!s.endedAt ? ' · in progress' : ''}
              </Text>
              <Text variant="muted">
                {working.length} working sets · {formatWeight(volume, data.profile.unitPref)}
                {mins != null ? ` · ${mins} min` : ''}
              </Text>
              <Text variant="small" numberOfLines={2}>
                {exIds.map((id) => exName[id] ?? id).join(', ')}
              </Text>
            </Card>
          </Pressable>
        );
      })}
    </Screen>
  );
}
