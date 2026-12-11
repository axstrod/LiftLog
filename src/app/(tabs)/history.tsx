import { router } from 'expo-router';
import { Pressable } from 'react-native';
import { getProfile, listAllSets, listExercises, listSessions } from '@/data/db';
import { formatWeight } from '@/domain/units';
import { useQuery } from '@/state/data';
import { Card, Screen, Text } from '@/ui/components';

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
