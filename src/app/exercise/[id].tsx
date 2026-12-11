import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { getProfile, listExercises, listExerciseSets, listSessions, listBodyweight } from '@/data/db';
import { currentBodyweight } from '@/domain/bodyweight';
import { isStalled } from '@/domain/coach';
import { bestE1rm, e1rm, relativeStrength, trendPerWeek, volumeLoad } from '@/domain/metrics';
import { formatWeight } from '@/domain/units';
import { useQuery } from '@/state/data';
import { Card, Row, Screen, Text } from '@/ui/components';
import { MiniBars } from '@/ui/mini-chart';

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [nowMs] = useState(() => Date.now());
  const { data } = useQuery(
    async (db) => ({
      ex: (await listExercises(db)).find((e) => e.id === id),
      sets: await listExerciseSets(db, id),
      sessions: await listSessions(db, 1_000_000),
      profile: await getProfile(db),
      bw: currentBodyweight(await listBodyweight(db)),
    }),
    [id],
  );
  if (!data || !data.ex)
    return (
      <Screen>
        <Text>Loading…</Text>
      </Screen>
    );
  const { ex, sets, profile } = data;
  const unit = profile.unitPref;
  const f = profile.e1rmFormula;
  const fmt = (v: number) => formatWeight(v, unit);
  const opts = { exercise: ex, bodyweightKg: data.bw };

  const started = Object.fromEntries(data.sessions.map((s) => [s.id, s.startedAt]));
  const bySession = [...new Set(sets.map((s) => s.sessionId))]
    .map((sid) => ({ sid, at: started[sid] ?? '', sets: sets.filter((s) => s.sessionId === sid) }))
    .sort((a, b) => a.at.localeCompare(b.at));
  const points = bySession
    .map((g) => ({
      date: g.at,
      e1: bestE1rm(g.sets, f, opts),
      vol: volumeLoad(g.sets, opts),
      top: Math.max(0, ...g.sets.filter((s) => s.setType !== 'warmup').map((s) => s.weightKg)),
    }))
    .filter((p) => p.e1 != null) as { date: string; e1: number; vol: number; top: number }[];
  const recent = points.slice(-12);
  const best = bestE1rm(sets, f, opts);
  const cutoff = new Date(nowMs - 56 * 86_400_000).toISOString();
  const trend = trendPerWeek(points.filter((p) => p.date >= cutoff).map((p) => ({ date: p.date, value: p.e1 })));
  const label = (iso: string) => new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });

  // Rep maxes: heaviest working set at each rep count 1-10.
  const repMax: { reps: number; kg: number }[] = [];
  for (let r = 1; r <= 10; r++) {
    const w = Math.max(-Infinity, ...sets.filter((s) => s.setType !== 'warmup' && s.reps === r).map((s) => s.weightKg));
    if (w > -Infinity) repMax.push({ reps: r, kg: w });
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: ex.name }} />
      <Card>
        <Text variant="muted">Best estimated 1RM ({f === 'epley' ? 'Epley' : 'Brzycki'})</Text>
        <Text variant="big">{best != null ? fmt(best) : '—'}</Text>
        {best != null && data.bw != null && !ex.usesBodyweight && (
          <Text variant="muted">{relativeStrength(best, data.bw)!.toFixed(2)}× bodyweight</Text>
        )}
        {trend != null && (
          <Text variant="muted">
            Last 8 weeks: {trend >= 0 ? '+' : ''}
            {formatWeight(trend, unit)} per week
          </Text>
        )}
        <Text variant="small">Estimated from sets of 1 to 10 reps. Real maxes can differ by 10% or more.</Text>
      </Card>

      {isStalled(sets, f) && (
        <Card>
          <Text variant="heading">No new best in 3+ weeks</Text>
          <Text variant="muted">
            Plateaus are normal. Check sleep, food and recovery first. Then try a lighter week, or switch to a close variation for a few
            weeks.
          </Text>
        </Card>
      )}

      <Card>
        <Text variant="heading">Estimated 1RM by session</Text>
        <MiniBars values={recent.map((p) => p.e1)} labels={recent.map((p) => label(p.date))} format={fmt} />
      </Card>
      <Card>
        <Text variant="heading">Volume by session</Text>
        <MiniBars values={recent.map((p) => p.vol)} labels={recent.map((p) => label(p.date))} format={fmt} />
      </Card>

      {repMax.length > 0 && (
        <Card>
          <Text variant="heading">Heaviest sets</Text>
          {repMax.map((r) => (
            <Row key={r.reps} style={{ justifyContent: 'space-between' }}>
              <Text>
                {r.reps} {r.reps === 1 ? 'rep' : 'reps'}
              </Text>
              <Text style={{ fontWeight: '600' }}>{fmt(r.kg)}</Text>
            </Row>
          ))}
        </Card>
      )}

      <Text variant="heading">Sessions</Text>
      {[...bySession].reverse().map((g) => (
        <Card key={g.sid}>
          <Text style={{ fontWeight: '600' }}>{g.at ? label(g.at) : ''}</Text>
          <Text variant="muted">
            {g.sets
              .map(
                (s) =>
                  `${formatWeight(s.weightKg, unit, false)}×${s.reps}${s.setType === 'warmup' ? ' W' : ''}${s.rpe != null ? ` @${s.rpe}` : ''}`,
              )
              .join(', ')}
          </Text>
          {(() => {
            const top = g.sets
              .filter((s) => s.setType !== 'warmup')
              .map((s) => e1rm(s.weightKg, s.reps, f))
              .filter((v): v is number => v != null);
            return top.length ? <Text variant="small">e1RM {fmt(Math.max(...top))}</Text> : null;
          })()}
        </Card>
      ))}
    </Screen>
  );
}
