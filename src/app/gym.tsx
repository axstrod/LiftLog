import { useState } from 'react';
import { getDefaultGym, getProfile, updateGym, type Gym } from '@/data/db';
import type { PlateStock } from '@/domain/plates';
import type { Unit } from '@/domain/types';
import { formatWeight, fromDisplay, roundTo, toDisplay } from '@/domain/units';
import { useQuery, useWrite } from '@/state/data';
import { Button, Card, Field, Row, Screen, Stepper, Text } from '@/ui/components';

export default function GymScreen() {
  const { data } = useQuery(async (db) => ({ gym: await getDefaultGym(db), profile: await getProfile(db) }));
  if (!data)
    return (
      <Screen>
        <Text>Loading…</Text>
      </Screen>
    );
  return <GymEditor key={data.gym.id} initial={data.gym} unit={data.profile.unitPref} />;
}

function GymEditor({ initial, unit }: { initial: Gym; unit: Unit }) {
  const write = useWrite();
  const [gym, setGym] = useState<Gym>(initial);
  const [newPlate, setNewPlate] = useState('');
  const [saved, setSaved] = useState(false);
  const setGymDirty = (g: Gym) => {
    setGym(g);
    setSaved(false);
  };
  const d = (kg: number) => roundTo(toDisplay(kg, unit), 0.01);
  const setPlates = (plates: PlateStock[]) => setGymDirty({ ...gym, plates: [...plates].sort((a, b) => b.weightKg - a.weightKg) });

  return (
    <Screen>
      <Card>
        <Field label="Gym name" value={gym.name} onChangeText={(name) => setGymDirty({ ...gym, name })} />
        <Row>
          <Stepper
            label={`Bar (${unit})`}
            value={d(gym.barWeightKg)}
            onChange={(v) => setGymDirty({ ...gym, barWeightKg: fromDisplay(v, unit) })}
            step={unit === 'kg' ? 2.5 : 5}
          />
        </Row>
        <Row>
          <Stepper
            label={`Each collar (${unit})`}
            value={d(gym.collarWeightKg)}
            onChange={(v) => setGymDirty({ ...gym, collarWeightKg: fromDisplay(v, unit) })}
            step={unit === 'kg' ? 0.5 : 1}
          />
        </Row>
        <Text variant="small">Most spring collars weigh almost nothing; competition collars are 2.5 kg each.</Text>
      </Card>

      <Text variant="heading">Plates (total count, both sides)</Text>
      {gym.plates.map((p, i) => (
        <Card key={`${p.weightKg}-${i}`}>
          <Row>
            <Stepper
              label={formatWeight(p.weightKg, unit)}
              value={p.count}
              step={2}
              decimals={0}
              onChange={(v) => setPlates(gym.plates.map((x, j) => (j === i ? { ...x, count: Math.round(v) } : x)))}
            />
          </Row>
          <Button title="Remove" kind="ghost" onPress={() => setPlates(gym.plates.filter((_, j) => j !== i))} />
        </Card>
      ))}
      <Card>
        <Field
          label={`Add a plate size (${unit})`}
          value={newPlate}
          onChangeText={setNewPlate}
          keyboardType="decimal-pad"
          placeholder="e.g. 1.25"
        />
        <Button
          title="Add plate"
          kind="secondary"
          disabled={!(parseFloat(newPlate) > 0)}
          onPress={() => {
            setPlates([...gym.plates, { weightKg: fromDisplay(parseFloat(newPlate.replace(',', '.')), unit), count: 2 }]);
            setNewPlate('');
          }}
        />
      </Card>
      <Button
        title={saved ? 'Saved' : 'Save'}
        onPress={async () => {
          await write((db) => updateGym(db, gym.id, gym));
          setSaved(true);
        }}
      />
    </Screen>
  );
}
