import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import {
  buildExport,
  getProfile,
  importBundle,
  listAllSets,
  listExercises,
  listSessions,
  setUnit,
  updateProfile,
  type Profile,
} from '@/data/db';
import { parseExport, setsToCsv } from '@/data/export';
import { useDb, useQuery, useWrite } from '@/state/data';
import { useCoachConfig } from '@/state/coach-config';
import { cancelComebackNudge, rescheduleComebackNudge } from '@/state/nudge';
import { Button, Card, Chip, Field, Row, Screen, Text } from '@/ui/components';

function CoachServerSettings() {
  const { loaded, url, token, load, save } = useCoachConfig();
  const [u, setU] = useState<string | null>(null);
  const [t, setT] = useState<string | null>(null);
  useEffect(() => {
    load();
  }, [load]);
  if (!loaded) return null;
  const dirty = (u != null && u !== url) || (t != null && t !== token);
  return (
    <Card>
      <Text variant="heading">Coach chat (optional)</Text>
      <Text variant="small">Address and token of your LiftLog coach server. The token is kept in this device&apos;s secure storage.</Text>
      <Field
        label="Server address"
        value={u ?? url}
        onChangeText={setU}
        placeholder="https://your-coach.example.com"
        keyboardType="url"
        plain
      />
      <Field label="Token" value={t ?? token} onChangeText={setT} placeholder="COACH_TOKEN" secure />
      {dirty && (
        <Button
          title="Save coach server"
          kind="secondary"
          onPress={async () => {
            await save(u ?? url, t ?? token);
            setU(null);
            setT(null);
          }}
        />
      )}
    </Card>
  );
}

async function shareText(name: string, text: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  file.write(text);
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
  else Alert.alert('Sharing is not available on this device');
}

export default function SettingsScreen() {
  const db = useDb();
  const write = useWrite();
  const { data } = useQuery(getProfile);
  const [name, setName] = useState<string | null>(null);
  if (!data)
    return (
      <Screen>
        <Text>Loading…</Text>
      </Screen>
    );
  const set = (p: Partial<Profile>) => write((d) => updateProfile(d, p));
  const stamp = new Date().toISOString().slice(0, 10);

  return (
    <Screen>
      <Text variant="title">Settings</Text>

      <Card>
        <Field label="Name" value={name ?? data.name} onChangeText={setName} placeholder="Your name" />
        {name != null && name !== data.name && <Button title="Save name" kind="secondary" onPress={() => set({ name })} />}
      </Card>

      <Card>
        <Text variant="heading">Units</Text>
        <Row>
          <Chip label="Kilograms" selected={data.unitPref === 'kg'} onPress={() => write((d) => setUnit(d, 'kg'))} />
          <Chip label="Pounds" selected={data.unitPref === 'lb'} onPress={() => write((d) => setUnit(d, 'lb'))} />
        </Row>
        <Text variant="small">Weights are stored exactly, so switching units never changes your data.</Text>
      </Card>

      <Card>
        <Text variant="heading">Goal</Text>
        <Row style={{ flexWrap: 'wrap' }}>
          <Chip label="Build muscle" selected={data.goal === 'muscle'} onPress={() => set({ goal: 'muscle' })} />
          <Chip label="Get stronger" selected={data.goal === 'strength'} onPress={() => set({ goal: 'strength' })} />
          <Chip label="General fitness" selected={data.goal === 'general'} onPress={() => set({ goal: 'general' })} />
        </Row>
        <Text variant="heading">Experience</Text>
        <Row style={{ flexWrap: 'wrap' }}>
          {(['beginner', 'intermediate', 'advanced'] as const).map((x) => (
            <Chip key={x} label={x[0].toUpperCase() + x.slice(1)} selected={data.experience === x} onPress={() => set({ experience: x })} />
          ))}
        </Row>
        <Text variant="heading">Comeback reminders</Text>
        <Row>
          <Chip label="On" selected={data.nudgesOn} onPress={() => set({ nudgesOn: true }).then(() => rescheduleComebackNudge(db))} />
          <Chip label="Off" selected={!data.nudgesOn} onPress={() => set({ nudgesOn: false }).then(cancelComebackNudge)} />
        </Row>
        <Text variant="small">One friendly reminder if you miss your usual rhythm. Never more than one every 3 days.</Text>
        <Text variant="heading">1RM estimate formula</Text>
        <Row>
          <Chip label="Epley" selected={data.e1rmFormula === 'epley'} onPress={() => set({ e1rmFormula: 'epley' })} />
          <Chip label="Brzycki" selected={data.e1rmFormula === 'brzycki'} onPress={() => set({ e1rmFormula: 'brzycki' })} />
        </Row>
      </Card>

      <Card>
        <Text variant="heading">Gym</Text>
        <Button title="Bar and plates" kind="secondary" onPress={() => router.push('/gym')} />
        <Button title="Plate calculator" kind="secondary" onPress={() => router.push('/plate-calculator')} />
      </Card>

      <CoachServerSettings />

      <Card>
        <Text variant="heading">Your data</Text>
        <Text variant="small">Everything stays on this phone. Exports are free, always.</Text>
        <Button
          title="Export sets (CSV)"
          kind="secondary"
          onPress={async () =>
            shareText(
              `liftlog-sets-${stamp}.csv`,
              setsToCsv(await listAllSets(db), await listSessions(db, 1_000_000), await listExercises(db)),
              'text/csv',
            )
          }
        />
        <Button
          title="Export full backup (JSON)"
          kind="secondary"
          onPress={async () =>
            shareText(`liftlog-backup-${stamp}.json`, JSON.stringify(await buildExport(db), null, 2), 'application/json')
          }
        />
        <Button
          title="Import backup (JSON)"
          kind="secondary"
          onPress={async () => {
            const pick = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
            if (pick.canceled || !pick.assets?.[0]) return;
            try {
              const bundle = parseExport(await new File(pick.assets[0].uri).text());
              const r = await write((d) => importBundle(d, bundle));
              Alert.alert('Import finished', `${r.sessions} workouts and ${r.sets} sets checked. Anything you already had was kept.`);
            } catch (e) {
              Alert.alert('Could not import', e instanceof Error ? e.message : String(e));
            }
          }}
        />
      </Card>
    </Screen>
  );
}
