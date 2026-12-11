import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { addCustomExercise, exerciseUsage, listExercises } from '@/data/db';
import { suggestSwaps } from '@/domain/swaps';
import type { Equipment, Exercise, MovementPattern, Muscle } from '@/domain/types';
import { useQuery, useWrite } from '@/state/data';
import { useSessionUi } from '@/state/session-ui';
import { Button, Card, Chip, Field, Row, Text } from '@/ui/components';
import { space, useColors } from '@/ui/theme';

const MUSCLES: Muscle[] = [
  'chest',
  'upper_back',
  'lats',
  'front_delts',
  'side_delts',
  'rear_delts',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'abs',
  'lower_back',
  'adductors',
  'forearms',
];
const PATTERNS: MovementPattern[] = [
  'horizontal_press',
  'vertical_press',
  'squat',
  'hinge',
  'lunge',
  'horizontal_pull',
  'vertical_pull',
  'isolation',
  'core',
  'carry',
];
const EQUIPMENT: Equipment[] = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band'];
const pretty = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (x) => x.toUpperCase());

export default function ExercisePicker() {
  const c = useColors();
  const { sessionId, swapFrom } = useLocalSearchParams<{ sessionId?: string; swapFrom?: string }>();
  const addExercise = useSessionUi((s) => s.addExercise);
  const swap = useSessionUi((s) => s.swap);
  const { data } = useQuery(async (db) => ({ exercises: await listExercises(db), usage: await exerciseUsage(db) }));
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [creating, setCreating] = useState(false);

  const current = data?.exercises.find((e) => e.id === swapFrom);
  const swaps = useMemo(() => (data && current ? suggestSwaps(current, data.exercises, { timesDone: data.usage }) : []), [data, current]);

  const list = useMemo(() => {
    if (!data) return [];
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return data.exercises
      .filter((e) => e.id !== swapFrom)
      .filter((e) => !muscle || e.primaryMuscle === muscle)
      .filter((e) => words.every((w) => e.name.toLowerCase().includes(w)))
      .sort((a, b) => (data.usage[b.id] ?? 0) - (data.usage[a.id] ?? 0) || a.name.localeCompare(b.name));
  }, [data, q, muscle, swapFrom]);

  const choose = (e: Exercise) => {
    if (sessionId) {
      if (swapFrom) swap(sessionId, swapFrom, e.id);
      else addExercise(sessionId, e.id);
    }
    router.back();
  };

  const Item = ({ e }: { e: Exercise }) => (
    <Pressable
      onPress={() => choose(e)}
      accessibilityRole="button"
      style={({ pressed }) => ({
        paddingVertical: space.md,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
        opacity: pressed ? 0.6 : 1,
      })}>
      <Text style={{ fontWeight: '600' }}>{e.name}</Text>
      <Text variant="small">
        {pretty(e.primaryMuscle)} · {e.equipment}
        {data?.usage[e.id] ? ` · done ${data.usage[e.id]}×` : ''}
      </Text>
    </Pressable>
  );

  if (creating)
    return (
      <CreateExercise
        initialName={q}
        onCreated={(e) => {
          setCreating(false);
          choose(e);
        }}
        onCancel={() => setCreating(false)}
      />
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, padding: space.lg, gap: space.sm }}>
      {current && swaps.length > 0 && (
        <Card>
          <Text variant="heading">Same muscles, different equipment</Text>
          <Text variant="small">Swapping {current.name}. Your planned sets and reps stay the same.</Text>
          {swaps.map((e) => (
            <Item key={e.id} e={e} />
          ))}
        </Card>
      )}
      <Field label="Search" value={q} onChangeText={setQ} placeholder="e.g. row, curl, press" />
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={MUSCLES}
        keyExtractor={(m) => m}
        style={{ flexGrow: 0, minHeight: 44 }}
        contentContainerStyle={{ gap: space.sm }}
        renderItem={({ item }) => (
          <Chip label={pretty(item)} selected={muscle === item} onPress={() => setMuscle(muscle === item ? null : item)} />
        )}
      />
      <FlatList
        data={list}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => <Item e={item} />}
        keyboardShouldPersistTaps="handled"
        ListFooterComponent={<Button title="+ Create custom exercise" kind="ghost" onPress={() => setCreating(true)} />}
      />
    </View>
  );
}

function CreateExercise({
  initialName,
  onCreated,
  onCancel,
}: {
  initialName: string;
  onCreated: (e: Exercise) => void;
  onCancel: () => void;
}) {
  const c = useColors();
  const write = useWrite();
  const [name, setName] = useState(initialName);
  const [equipment, setEquipment] = useState<Equipment>('barbell');
  const [primary, setPrimary] = useState<Muscle>('chest');
  const [pattern, setPattern] = useState<MovementPattern>('isolation');
  const [bw, setBw] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, padding: space.lg, gap: space.sm }}>
      <Field label="Name" value={name} onChangeText={setName} />
      <Text variant="small">Equipment</Text>
      <Row style={{ flexWrap: 'wrap' }}>
        {EQUIPMENT.map((x) => (
          <Chip key={x} label={pretty(x)} selected={equipment === x} onPress={() => setEquipment(x)} />
        ))}
      </Row>
      <Text variant="small">Main muscle</Text>
      <Row style={{ flexWrap: 'wrap' }}>
        {MUSCLES.map((x) => (
          <Chip key={x} label={pretty(x)} selected={primary === x} onPress={() => setPrimary(x)} />
        ))}
      </Row>
      <Text variant="small">Movement (used for swaps)</Text>
      <Row style={{ flexWrap: 'wrap' }}>
        {PATTERNS.map((x) => (
          <Chip key={x} label={pretty(x)} selected={pattern === x} onPress={() => setPattern(x)} />
        ))}
      </Row>
      <Chip label="Bodyweight counts toward load" selected={bw} onPress={() => setBw(!bw)} />
      <Row>
        <Button title="Cancel" kind="secondary" onPress={onCancel} style={{ flex: 1 }} />
        <Button
          title="Create"
          disabled={!name.trim()}
          style={{ flex: 1 }}
          onPress={async () => {
            const e = await write((db) =>
              addCustomExercise(db, {
                name: name.trim(),
                equipment,
                primaryMuscle: primary,
                secondaryMuscles: [],
                movementPattern: pattern,
                usesBodyweight: bw,
              }),
            );
            onCreated(e);
          }}
        />
      </Row>
    </View>
  );
}
