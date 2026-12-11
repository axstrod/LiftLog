import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { getProfile, listAllSets, listBodyweight, listExercises, listSessions } from '@/data/db';
import { sevenDayAverage } from '@/domain/bodyweight';
import { comebackState } from '@/domain/comeback';
import { WEEKLY_SET_TARGET, weeklySummary } from '@/domain/summary';
import type { Muscle } from '@/domain/types';
import { formatWeight } from '@/domain/units';
import { useQuery } from '@/state/data';
import { Card, Row, Screen, Text } from '@/ui/components';
import { MiniBars } from '@/ui/mini-chart';
import { useColors } from '@/ui/theme';

const pretty = (m: string) => m.replace(/_/g, ' ').replace(/^\w/, (x) => x.toUpperCase());

export default function ProgressScreen() {
  const c = useColors();
  const [nowMs] = useState(() => Date.now());
  const now = new Date(nowMs).toISOString();
  const { data } = useQuery(async (db) => ({
    sessions: await listSessions(db, 1_000_000),
    sets: await listAllSets(db),
    exercises: await listExercises(db),
    profile: await getProfile(db),
    bw: await listBodyweight(db),
  }));
  if (!data)
    return (
      <Screen>
        <Text>Loading…</Text>
      </Screen>
    );
  const unit = data.profile.unitPref;
  const done = data.sessions.filter((s) => s.endedAt);
  const sum = weeklySummary(now, done, data.sets, data.exercises, { formula: data.profile.e1rmFormula, goal: data.profile.goal });
  const cb = comebackState(
    now,
    done.map((s) => s.startedAt),
  );
  const muscles = (Object.entries(sum.setsPerMuscle) as [Muscle, number][]).sort((a, b) => b[1] - a[1]);

  // Bodyweight: one 7-day average per week for the last 12 weeks.
  const bwWeeks: { label: string; v: number }[] = [];
  for (let w = 11; w >= 0; w--) {
    const day = new Date(nowMs - w * 7 * 86_400_000).toISOString().slice(0, 10);
    const v = sevenDayAverage(data.bw, day);
    if (v != null) bwWeeks.push({ label: day.slice(5), v });
  }

  return (
    <Screen>
      <Text variant="title">Progress</Text>

      {cb.kind === 'missed' && (
        <Card>
          <Text variant="heading">{`It's been ${cb.daysSince} days`}</Text>
          <Text variant="muted">
            No problem. A short session keeps the habit going: try the 20-minute version of any saved workout on the Train tab.
          </Text>
        </Card>
      )}
      {cb.kind === 'long_break' && (
        <Card>
          <Text variant="heading">Welcome back</Text>
          <Text variant="muted">
            After {cb.daysSince} days off, start at about {Math.round(cb.loadFactor * 100)}% of your previous working weights and build back
            over 2 to 3 sessions. Strength returns quickly.
          </Text>
        </Card>
      )}
      {cb.kind === 'new' && <Text variant="muted">Finish your first workout to see your weekly summary here.</Text>}

      {cb.kind !== 'new' && (
        <Card>
          <Text variant="heading">This week</Text>
          <Text>
            {sum.sessions} {sum.sessions === 1 ? 'workout' : 'workouts'}
            {sum.sessionsLast4WeeksAvg > 0 && (
              <Text variant="muted"> · your 4-week average is {sum.sessionsLast4WeeksAvg.toFixed(1)} a week</Text>
            )}
          </Text>
          <Text>
            {sum.workingSets} working sets · {formatWeight(sum.volumeKg, unit)} volume
            {sum.volumeChangePct != null && (
              <Text variant="muted">
                {' '}
                ({sum.volumeChangePct >= 0 ? '+' : ''}
                {Math.round(sum.volumeChangePct)}% vs last week)
              </Text>
            )}
          </Text>
        </Card>
      )}

      {sum.liftChanges.length > 0 && (
        <Card>
          <Text variant="heading">Estimated 1RM this week</Text>
          {sum.liftChanges.slice(0, 8).map((l) => {
            const diff = l.previousBestE1rmKg != null ? l.bestE1rmKg - l.previousBestE1rmKg : null;
            return (
              <Pressable key={l.exerciseId} onPress={() => router.push(`/exercise/${l.exerciseId}`)} accessibilityRole="link">
                <Row style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
                  <Text style={{ flex: 1 }}>{l.name}</Text>
                  <Text style={{ fontWeight: '600' }}>{formatWeight(l.bestE1rmKg, unit)}</Text>
                  {diff != null && (
                    <Text variant="small" style={{ width: 70, textAlign: 'right', color: diff > 0 ? c.good : c.muted }}>
                      {diff > 0 ? `+${formatWeight(diff, unit, false)}` : diff < 0 ? 'below best' : 'same'}
                    </Text>
                  )}
                </Row>
              </Pressable>
            );
          })}
        </Card>
      )}

      {muscles.length > 0 && (
        <Card>
          <Text variant="heading">Sets per muscle this week</Text>
          {data.profile.goal === 'muscle' && (
            <Text variant="small">Research links 10+ weekly sets per muscle with more growth. A guide, not a rule.</Text>
          )}
          {muscles.map(([m, n]) => (
            <View key={m} style={{ gap: 2 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text>{pretty(m)}</Text>
                <Text variant="muted">{n % 1 ? n.toFixed(1) : n}</Text>
              </Row>
              <View style={{ height: 6, backgroundColor: c.cardAlt, borderRadius: 3 }}>
                <View
                  style={{
                    width: `${Math.min(100, (n / WEEKLY_SET_TARGET) * 100)}%`,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: n >= WEEKLY_SET_TARGET ? c.good : c.accent,
                  }}
                />
              </View>
            </View>
          ))}
        </Card>
      )}

      {bwWeeks.length > 1 && (
        <Card>
          <Text variant="heading">Bodyweight (7-day average)</Text>
          <MiniBars values={bwWeeks.map((w) => w.v)} labels={bwWeeks.map((w) => w.label)} format={(v) => formatWeight(v, unit)} />
        </Card>
      )}
    </Screen>
  );
}
