import { useState } from 'react';
import { View } from 'react-native';
import { getDefaultGym, getProfile } from '@/data/db';
import { calculatePlates, type PlateLoad } from '@/domain/plates';
import type { Unit } from '@/domain/types';
import { formatWeight, fromDisplay } from '@/domain/units';
import { warmupRamp } from '@/domain/warmup';
import { useQuery } from '@/state/data';
import { Card, Row, Screen, Stepper, Text } from '@/ui/components';
import { useColors } from '@/ui/theme';

export default function PlateCalculator() {
  const c = useColors();
  const { data } = useQuery(async (db) => ({ gym: await getDefaultGym(db), profile: await getProfile(db) }));
  const [target, setTarget] = useState(100);
  if (!data)
    return (
      <Screen>
        <Text>Loading…</Text>
      </Screen>
    );
  const unit = data.profile.unitPref;
  const bar = data.gym.barWeightKg + 2 * data.gym.collarWeightKg;
  const targetKg = fromDisplay(target, unit);
  const r = calculatePlates(targetKg, bar, data.gym.plates);

  return (
    <Screen>
      <Row>
        <Stepper label={`Target (${unit})`} value={target} onChange={setTarget} step={unit === 'kg' ? 2.5 : 5} />
      </Row>
      <Text variant="small">
        Bar {formatWeight(bar, unit)} in {data.gym.name}. Edit plates in Settings → Bar and plates.
      </Text>
      {r.exact && r.load && <Load load={r.load} title="Load" unit={unit} />}
      {!r.exact && (
        <>
          <Text style={{ color: c.warn }}>{`Can't make ${formatWeight(targetKg, unit)} exactly with your plates.`}</Text>
          {r.below && <Load load={r.below} title="Closest below" unit={unit} />}
          {r.above && <Load load={r.above} title="Closest above" unit={unit} />}
        </>
      )}
      {targetKg > bar && (
        <Card>
          <Text variant="heading">Warm-up</Text>
          {warmupRamp(targetKg, bar, unit === 'kg' ? 2.5 : fromDisplay(5, 'lb')).map((s, i) => (
            <Text key={i}>
              {formatWeight(s.weightKg, unit)} × {s.reps}
            </Text>
          ))}
        </Card>
      )}
    </Screen>
  );
}

function Load({ load, title, unit }: { load: PlateLoad; title: string; unit: Unit }) {
  const c = useColors();
  const fmt = (kg: number) => formatWeight(kg, unit, false);
  return (
    <Card>
      <Text variant="muted">{title}</Text>
      <Text variant="big">{formatWeight(load.totalKg, unit)}</Text>
      <Text variant="heading">{load.perSide.length ? `Per side: ${load.perSide.map(fmt).join(' + ')}` : 'Empty bar'}</Text>
      <Row style={{ alignItems: 'center', gap: 3, marginTop: 8 }}>
        <View style={{ width: 40, height: 10, backgroundColor: c.muted, borderRadius: 2 }} />
        {load.perSide.map((p, i) => (
          <View
            key={i}
            style={{
              width: 12,
              height: 40 + Math.min(100, p * (unit === 'kg' ? 4 : 1.8)),
              backgroundColor: c.accent,
              borderRadius: 3,
              opacity: 0.6 + 0.4 * (1 - i / Math.max(1, load.perSide.length)),
            }}
          />
        ))}
      </Row>
    </Card>
  );
}
