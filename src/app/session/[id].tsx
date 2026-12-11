import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import {
  addSet,
  deleteSession,
  deleteSet,
  endSession,
  getDefaultGym,
  getSessionPlan,
  getProfile,
  lastSessionSets,
  listExercises,
  listExerciseSets,
  listSessions,
  listSessionSets,
  saveSessionPlan,
  templateFromSession,
  updateSet,
  type Gym,
  type StoredSet,
} from '@/data/db';
import { defaultRestSeconds } from '@/data/exercises';
import { doubleProgression, rpeAdjustment, type Suggestion } from '@/domain/coach';
import { calculatePlates } from '@/domain/plates';
import { recordsForSession, type PersonalRecord } from '@/domain/records';
import type { CaptureMethod, Exercise, SetType, Unit } from '@/domain/types';
import { formatWeight, fromDisplay, roundTo, toDisplay } from '@/domain/units';
import { suggestSetType, WARMUP_THRESHOLD } from '@/domain/warmup';
import { useDb, useQuery, useWrite } from '@/state/data';
import { rescheduleComebackNudge } from '@/state/nudge';
import { useRestTimer } from '@/state/rest-timer';
import { useSessionUi, type Target } from '@/state/session-ui';
import { Button, Card, Chip, Field, Row, Screen, Stepper, Text } from '@/ui/components';
import { VoiceBar } from '@/ui/voice-bar';
import { space, useColors } from '@/ui/theme';

const EMPTY_LIST: string[] = [];
const EMPTY_TARGETS: Record<string, Target> = {};
const EMPTY_SWAPS: Record<string, string> = {};

const TYPE_LABEL: Record<SetType, string> = {
  warmup: 'Warm-up',
  working: 'Working',
  drop: 'Drop',
  failure: 'To failure',
};
const TYPE_SHORT: Record<SetType, string> = {
  warmup: 'W',
  working: '',
  drop: 'D',
  failure: 'F',
};

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const write = useWrite();
  // Selectors must return stable references (a fresh [] or {} each call loops forever).
  const planned = useSessionUi((s) => s.planned[id] ?? EMPTY_LIST);
  const targets = useSessionUi((s) => s.targets[id] ?? EMPTY_TARGETS);
  const swappedFor = useSessionUi((s) => s.swappedFor[id] ?? EMPTY_SWAPS);
  const removeExercise = useSessionUi((s) => s.removeExercise);
  const hydrate = useSessionUi((s) => s.hydrate);
  const db = useDb();
  const hasPlan = useSessionUi((s) => id in s.planned);

  // Restore the plan after an app restart, then keep it saved as it changes.
  useEffect(() => {
    getSessionPlan(db, id).then((p) => p && hydrate(id, p));
  }, [db, id, hydrate]);
  useEffect(() => {
    if (hasPlan) saveSessionPlan(db, id, { planned, swappedFor, targets }).catch(() => undefined);
  }, [db, id, hasPlan, planned, swappedFor, targets]);

  const { data } = useQuery(
    async (db) => {
      const sets = await listSessionSets(db, id);
      const exercises = await listExercises(db);
      const session = (await listSessions(db, 1_000_000)).find((s) => s.id === id) ?? null;
      const ids = [...new Set([...sets.map((s) => s.exerciseId), ...planned])];
      const last: Record<string, StoredSet[]> = {};
      for (const e of ids) last[e] = await lastSessionSets(db, e, id);
      let records: PersonalRecord[] = [];
      if (session?.endedAt) {
        for (const e of [...new Set(sets.map((s) => s.exerciseId))]) {
          records = records.concat(recordsForSession(id, await listExerciseSets(db, e), (await getProfile(db)).e1rmFormula));
        }
      }
      return {
        sets,
        exercises,
        session,
        last,
        profile: await getProfile(db),
        gym: await getDefaultGym(db),
        records,
      };
    },
    [id, planned.join(',')],
  );

  const order = useMemo(() => {
    if (!data) return [];
    return [...new Set([...data.sets.map((s) => s.exerciseId), ...planned])];
  }, [data, planned]);

  if (!data || !data.session)
    return (
      <Screen>
        <Text>Loading…</Text>
      </Screen>
    );
  const exById = Object.fromEntries(data.exercises.map((e) => [e.id, e]));
  const finished = !!data.session.endedAt;

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: finished ? 'Workout summary' : data.session.mode === 'short' ? '20-minute workout' : 'Workout',
          headerRight: finished ? undefined : () => <Elapsed since={data.session!.startedAt} />,
        }}
      />
      {finished && <Summary sessionId={id} sets={data.sets} records={data.records} exById={exById} unit={data.profile.unitPref} />}

      {order.map((exId) => {
        const ex = exById[exId];
        if (!ex) return null;
        return (
          <ExerciseCard
            key={exId}
            sessionId={id}
            exercise={ex}
            sets={data.sets.filter((s) => s.exerciseId === exId)}
            last={data.last[exId] ?? []}
            target={targets[exId]}
            swappedFrom={swappedFor[exId] ? exById[swappedFor[exId]]?.name : undefined}
            substitutedFor={swappedFor[exId] ?? null}
            unit={data.profile.unitPref}
            gym={data.gym}
            onRemove={() => removeExercise(id, exId)}
            finished={finished}
          />
        );
      })}

      {!finished && (
        <Button
          title="+ Add exercise"
          kind="secondary"
          onPress={() =>
            router.push({
              pathname: '/exercise-picker',
              params: { sessionId: id },
            })
          }
        />
      )}

      {!finished ? (
        <Button
          title="Finish workout"
          onPress={async () => {
            if (data.sets.length === 0) {
              Alert.alert('No sets logged', 'Discard this workout?', [
                { text: 'Keep going', style: 'cancel' },
                {
                  text: 'Discard',
                  style: 'destructive',
                  onPress: async () => {
                    await write((db) => deleteSession(db, id));
                    router.back();
                  },
                },
              ]);
              return;
            }
            await useRestTimer.getState().stop();
            await write((db) => endSession(db, id));
            await rescheduleComebackNudge(db);
          }}
        />
      ) : (
        <Button
          title="Delete workout"
          kind="danger"
          onPress={() =>
            Alert.alert('Delete this workout?', 'This cannot be undone.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                  await write((db) => deleteSession(db, id));
                  router.back();
                },
              },
            ])
          }
        />
      )}
    </Screen>
  );
}

function Summary({
  sessionId,
  sets,
  records,
  exById,
  unit,
}: {
  sessionId: string;
  sets: StoredSet[];
  records: PersonalRecord[];
  exById: Record<string, Exercise>;
  unit: Unit;
}) {
  const write = useWrite();
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const working = sets.filter((s) => s.setType !== 'warmup');
  const volume = working.reduce((a, s) => a + s.weightKg * s.reps, 0);
  const label = (r: PersonalRecord) => {
    const n = exById[r.exerciseId]?.name ?? r.exerciseId;
    if (r.kind === 'rep_max') return `${n}: heaviest ${r.reps}-rep set, ${formatWeight(r.valueKg, unit)}`;
    if (r.kind === 'e1rm') return `${n}: best estimated 1RM, ${formatWeight(r.valueKg, unit)}`;
    return `${n}: most volume in a session, ${formatWeight(r.valueKg, unit)}`;
  };
  return (
    <Card>
      <Text variant="heading">Nice work</Text>
      <Text variant="muted">
        {working.length} working sets · {formatWeight(volume, unit)} total volume
      </Text>
      {records.length > 0 && (
        <View style={{ gap: 4 }}>
          <Text variant="heading">Personal records</Text>
          {records.map((r, i) => (
            <Text key={i}>• {label(r)}</Text>
          ))}
        </View>
      )}
      {!saved ? (
        <>
          <Field label="Save as a reusable workout" value={name} onChangeText={setName} placeholder="e.g. Push A" />
          <Button
            title="Save workout"
            kind="secondary"
            disabled={!name.trim()}
            onPress={async () => {
              await write((db) => templateFromSession(db, sessionId, name.trim()));
              setSaved(true);
            }}
          />
        </>
      ) : (
        <Text variant="muted">Saved. Find it on the Train tab.</Text>
      )}
    </Card>
  );
}

function ExerciseCard({
  sessionId,
  exercise,
  sets,
  last,
  target,
  swappedFrom,
  substitutedFor,
  unit,
  gym,
  onRemove,
  finished,
}: {
  sessionId: string;
  exercise: Exercise;
  sets: StoredSet[];
  last: StoredSet[];
  target?: Target;
  swappedFrom?: string;
  substitutedFor: string | null;
  unit: Unit;
  gym: Gym;
  onRemove: () => void;
  finished: boolean;
}) {
  const c = useColors();
  const write = useWrite();
  const startRest = useRestTimer((s) => s.start);
  const step = unit === 'kg' ? 2.5 : 5;

  // Pre-fill: last set this session, else the matching set from last time, else the last-time top set.
  const lastWorking = last.filter((s) => s.setType !== 'warmup');
  const prefill = sets[sets.length - 1] ?? lastWorking[Math.min(sets.length, Math.max(0, lastWorking.length - 1))] ?? null;
  const [weight, setWeight] = useState(() => roundTo(toDisplay(prefill?.weightKg ?? 0, unit), 0.1));
  const [reps, setReps] = useState(prefill?.reps ?? target?.repMin ?? 8);
  const [type, setType] = useState<SetType | null>(null); // null = auto (warm-up detection)
  const [rpe, setRpe] = useState<number | null>(null);
  const [showRpe, setShowRpe] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [nextTip, setNextTip] = useState<Suggestion | null>(null);
  const incrementKg =
    exercise.equipment === 'dumbbell' ? (unit === 'kg' ? 2 : fromDisplay(5, 'lb')) : unit === 'kg' ? 2.5 : fromDisplay(5, 'lb');
  // Coach: double progression for the first set, from last session against the plan's rep range.
  const progression = target && sets.length === 0 ? doubleProgression(last, target, incrementKg) : null;
  const tip = nextTip ?? progression;

  const weightKg = fromDisplay(weight, unit);
  const isBarbell = exercise.equipment === 'barbell';
  const plates = isBarbell && weightKg > 0 ? calculatePlates(weightKg, gym.barWeightKg + 2 * gym.collarWeightKg, gym.plates) : null;

  const log = async (w: number, r: number, t: SetType | null, rpeVal: number | null, method: CaptureMethod = 'manual') => {
    const resolvedType = t ?? suggestSetType(w, sets);
    await write(async (db) => {
      await addSet(db, {
        sessionId,
        exerciseId: exercise.id,
        weightKg: w,
        reps: r,
        setType: resolvedType,
        rpe: rpeVal,
        captureMethod: method,
        userTagged: t != null,
        substitutedForExerciseId: substitutedFor,
      });
      // A heavier set can turn earlier auto-tagged sets into warm-ups (and back).
      const heaviest = Math.max(w, ...sets.map((s) => s.weightKg));
      for (const s of sets) {
        if (s.userTagged || s.setType === 'drop' || s.setType === 'failure') continue;
        const auto: SetType = s.weightKg < heaviest * WARMUP_THRESHOLD ? 'warmup' : 'working';
        if (auto !== s.setType) await updateSet(db, s.id, { setType: auto });
      }
    });
    // Coach: RPE outside the plan's target range adjusts the next set (~2% per 0.5 RPE).
    const tr = target?.targetRpe;
    setNextTip(
      rpeVal != null && tr != null ? rpeAdjustment(w, rpeVal, { low: tr - 1, high: tr }, unit === 'kg' ? 2.5 : fromDisplay(5, 'lb')) : null,
    );
    // Keep the steppers on what was just logged (voice and Repeat bypass them).
    setWeight(roundTo(toDisplay(w, unit), 0.1));
    setReps(r);
    setRpe(null);
    setType(null);
    await startRest(defaultRestSeconds(exercise));
  };

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Pressable onPress={() => router.push(`/exercise/${exercise.id}`)} accessibilityRole="link" style={{ flex: 1 }}>
          <Text variant="heading">{exercise.name}</Text>
          {swappedFrom && <Text variant="small">Swapped in for {swappedFrom}</Text>}
          {target && (
            <Text variant="small">
              Target: {target.sets} × {target.repMin === target.repMax ? target.repMin : `${target.repMin}-${target.repMax}`}
            </Text>
          )}
        </Pressable>
        {!finished && (
          <Button
            title="Swap"
            kind="ghost"
            onPress={() =>
              router.push({
                pathname: '/exercise-picker',
                params: { sessionId, swapFrom: exercise.id },
              })
            }
            accessibilityLabel={`Swap ${exercise.name}, bench taken`}
          />
        )}
        {sets.length === 0 && !finished && (
          <Button title="✕" kind="ghost" onPress={onRemove} accessibilityLabel={`Remove ${exercise.name}`} />
        )}
      </Row>

      {tip && tip.kind !== 'hold' && !finished && (
        <Row style={{ backgroundColor: c.cardAlt, borderRadius: 10, padding: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600' }}>
              {tip.kind === 'increase' ? 'Go up' : 'Go down'} to {formatWeight(tip.weightKg, unit)}
            </Text>
            <Text variant="small">{tip.reason}</Text>
          </View>
          <Button
            title="Use"
            kind="secondary"
            onPress={() => {
              setWeight(roundTo(toDisplay(tip.weightKg, unit), 0.1));
              setNextTip(null);
            }}
          />
        </Row>
      )}
      {last.length > 0 && (
        <Text variant="muted">
          Last time:{' '}
          {last
            .map((s) => `${formatWeight(s.weightKg, unit, false)}×${s.reps}${TYPE_SHORT[s.setType] ? ` ${TYPE_SHORT[s.setType]}` : ''}`)
            .join(', ')}
        </Text>
      )}

      {sets.map((s, i) => (
        <View key={s.id}>
          <Pressable onPress={() => setEditing(editing === s.id ? null : s.id)} accessibilityHint="Edit this set">
            <Row
              style={{
                paddingVertical: 6,
                borderBottomWidth: 1,
                borderBottomColor: c.border,
              }}>
              <Text variant="muted" style={{ width: 28 }}>
                {TYPE_SHORT[s.setType] || i + 1 - sets.slice(0, i).filter((x) => x.setType === 'warmup').length}
              </Text>
              <Text
                style={{
                  flex: 1,
                  fontWeight: '600',
                  color: s.setType === 'warmup' ? c.muted : c.text,
                }}>
                {formatWeight(s.weightKg, unit)} × {s.reps}
              </Text>
              {s.rpe != null && <Text variant="muted">RPE {s.rpe}</Text>}
            </Row>
          </Pressable>
          {editing === s.id && <SetEditor set={s} unit={unit} onDone={() => setEditing(null)} />}
        </View>
      ))}

      {finished ? (
        sets.length > 0 && <Text variant="small">Tap a set to edit it.</Text>
      ) : (
        <>
          <VoiceBar
            unit={unit}
            handlers={{
              onSet: async (kg, r, t, rpeVal) => log(kg ?? weightKg, r, t, rpeVal, 'voice'),
              onRepeat: async (rpeVal) => {
                const p = sets[sets.length - 1];
                if (p) await log(p.weightKg, p.reps, p.userTagged ? p.setType : null, rpeVal, 'voice');
              },
              onUndo: async () => {
                const p = sets[sets.length - 1];
                if (p) await write((db) => deleteSet(db, p.id));
              },
              onSwap: () => router.push({ pathname: '/exercise-picker', params: { sessionId, swapFrom: exercise.id } }),
            }}
          />
          <Row style={{ alignItems: 'flex-end' }}>
            <Stepper label={`Weight (${unit})`} value={weight} onChange={setWeight} step={step} />
          </Row>
          {plates?.exact && plates.load && plates.load.perSide.length > 0 && (
            <Text variant="small">Per side: {plates.load.perSide.map((p) => formatWeight(p, unit, false)).join(' + ')}</Text>
          )}
          {plates && !plates.exact && (
            <Text variant="small" style={{ color: c.warn }}>
              {"Can't load exactly with your plates."}
            </Text>
          )}
          <Row>
            <Stepper label="Reps" value={reps} onChange={(v) => setReps(Math.round(v))} step={1} decimals={0} />
          </Row>
          <Row style={{ flexWrap: 'wrap' }}>
            {(['warmup', 'working', 'drop', 'failure'] as SetType[]).map((t) => (
              <Chip key={t} label={TYPE_LABEL[t]} selected={type === t} onPress={() => setType(type === t ? null : t)} />
            ))}
            <Chip label={rpe != null ? `RPE ${rpe}` : 'RPE'} selected={showRpe || rpe != null} onPress={() => setShowRpe(!showRpe)} />
          </Row>
          {showRpe && (
            <Row style={{ flexWrap: 'wrap' }}>
              {[6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((v) => (
                <Chip key={v} label={String(v)} selected={rpe === v} onPress={() => setRpe(rpe === v ? null : v)} />
              ))}
            </Row>
          )}
          <Row style={{ marginTop: space.xs }}>
            <Button title="Log set" onPress={() => log(weightKg, reps, type, rpe)} disabled={reps <= 0} style={{ flex: 2 }} />
            {sets.length > 0 && (
              <Button
                title="Repeat"
                kind="secondary"
                accessibilityLabel="Repeat the last set"
                onPress={() => {
                  const p = sets[sets.length - 1];
                  log(p.weightKg, p.reps, p.userTagged ? p.setType : null, null);
                }}
                style={{ flex: 1 }}
              />
            )}
          </Row>
        </>
      )}
    </Card>
  );
}

function SetEditor({ set, unit, onDone }: { set: StoredSet; unit: Unit; onDone: () => void }) {
  const write = useWrite();
  const [w, setW] = useState(roundTo(toDisplay(set.weightKg, unit), 0.1));
  const [r, setR] = useState(set.reps);
  const [t, setT] = useState<SetType>(set.setType);
  return (
    <View style={{ gap: 8, paddingVertical: 8 }}>
      <Row>
        <Stepper label={`Weight (${unit})`} value={w} onChange={setW} step={unit === 'kg' ? 2.5 : 5} />
      </Row>
      <Row>
        <Stepper label="Reps" value={r} onChange={(v) => setR(Math.round(v))} step={1} decimals={0} />
      </Row>
      <Row style={{ flexWrap: 'wrap' }}>
        {(['warmup', 'working', 'drop', 'failure'] as SetType[]).map((x) => (
          <Chip key={x} label={TYPE_LABEL[x]} selected={t === x} onPress={() => setT(x)} />
        ))}
      </Row>
      <Row>
        <Button
          title="Save"
          onPress={async () => {
            await write((db) =>
              updateSet(db, set.id, {
                weightKg: fromDisplay(w, unit),
                reps: r,
                setType: t,
                userTagged: t !== set.setType || set.userTagged,
              }),
            );
            onDone();
          }}
          style={{ flex: 1 }}
        />
        <Button
          title="Delete set"
          kind="danger"
          onPress={async () => {
            await write((db) => deleteSet(db, set.id));
            onDone();
          }}
          style={{ flex: 1 }}
        />
      </Row>
    </View>
  );
}

function Elapsed({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  const mins = Math.max(0, Math.floor((now - Date.parse(since)) / 60000));
  return <Text variant="muted">{mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`}</Text>;
}
