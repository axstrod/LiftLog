import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { listExercises, saveTemplate } from '@/data/db';
import { parseProgram } from '@/domain/program-parse';
import { STARTER_PROGRAMS } from '@/domain/starter-programs';
import { useQuery, useWrite } from '@/state/data';
import { Button, Card, Chip, Field, Row, Screen, Text } from '@/ui/components';
import { useColors } from '@/ui/theme';

const EXAMPLE = `Push
Bench 3x5 @8
Incline DB press 3x8-10
Lateral raises 3x12-15

Pull
Deadlift 1x5
Pull ups 3x6-8
Barbell row 3x8`;

export default function ProgramImport() {
  const c = useColors();
  const write = useWrite();
  const { data: exercises } = useQuery(listExercises);
  const [text, setText] = useState('');
  const [starter, setStarter] = useState<string | null>(null);
  const days = useMemo(() => (exercises ? parseProgram(text, exercises) : []), [text, exercises]);
  const unmatched = days.flatMap((d) => d.items).filter((i) => !i.exerciseId);
  const names = Object.fromEntries((exercises ?? []).map((e) => [e.id, e.name]));

  return (
    <Screen>
      <Text variant="muted">
        {
          'Paste your program. One exercise per line like "Bench 3x5" or "Rows 3x8-10 @8". Lines like "Day 1" or "Push" start a new workout.'
        }
      </Text>
      <Text variant="small">Or start from a common split, then edit it below:</Text>
      <Row style={{ flexWrap: 'wrap' }}>
        {STARTER_PROGRAMS.map((p) => (
          <Chip
            key={p.id}
            label={p.name}
            selected={starter === p.id}
            onPress={() => {
              setStarter(p.id);
              setText(p.text);
            }}
          />
        ))}
      </Row>
      {starter && <Text variant="muted">{STARTER_PROGRAMS.find((p) => p.id === starter)!.forWho}</Text>}
      <Field label="Program" value={text} onChangeText={setText} placeholder={EXAMPLE} multiline />
      {days.map((d, i) => (
        <Card key={i}>
          <Text variant="heading">{d.name}</Text>
          {d.items.map((it, j) => (
            <Text key={j} style={{ color: it.exerciseId ? c.text : c.danger }}>
              {it.exerciseId ? names[it.exerciseId] : `Not recognised: "${it.name}"`} · {it.sets}×
              {it.repMin === it.repMax ? it.repMin : `${it.repMin}-${it.repMax}`}
              {it.targetRpe != null ? ` @${it.targetRpe}` : ''}
            </Text>
          ))}
        </Card>
      ))}
      {unmatched.length > 0 && (
        <Text variant="small">
          Unrecognised lines are skipped. Rename them to match the exercise list, or create them as custom exercises first.
        </Text>
      )}
      <Button
        title={days.length ? `Save ${days.length} workout${days.length > 1 ? 's' : ''}` : 'Save'}
        disabled={days.length === 0}
        onPress={async () => {
          await write(async (db) => {
            for (const d of days) {
              const items = d.items
                .filter((i) => i.exerciseId)
                .map((i) => ({ exerciseId: i.exerciseId!, sets: i.sets, repMin: i.repMin, repMax: i.repMax, targetRpe: i.targetRpe }));
              if (items.length) await saveTemplate(db, d.name, items, d.items.map((i) => i.line).join('\n'));
            }
          });
          router.back();
        }}
      />
    </Screen>
  );
}
