import { useState } from 'react';
import { TextInput, View } from 'react-native';
import type { SetType, Unit } from '@/domain/types';
import { fromDisplay } from '@/domain/units';
import { parseVoice } from '@/domain/voice';
import { Button, Row, Text } from './components';
import { radius, space, TAP, useColors } from './theme';

export interface VoiceHandlers {
  onSet: (weightKg: number | null, reps: number, setType: SetType | null, rpe: number | null) => Promise<void>;
  onRepeat: (rpe: number | null) => Promise<void>;
  onUndo: () => Promise<void>;
  onSwap: () => void;
}

/**
 * "Say it" bar. Phase 3 bridge: works with the phone keyboard's built-in dictation (mic key)
 * in Expo Go today; on-device speech recognition replaces the text field once the app moves
 * to a development build. Parsing is the deterministic grammar in src/domain/voice.ts.
 */
export function VoiceBar({ unit, handlers }: { unit: Unit; handlers: VoiceHandlers }) {
  const c = useColors();
  const [text, setText] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const submit = async () => {
    const cmd = parseVoice(text);
    switch (cmd.kind) {
      case 'set': {
        const kg = cmd.weight == null ? null : fromDisplay(cmd.weight, cmd.unit ?? unit);
        await handlers.onSet(kg, cmd.reps, cmd.setType, cmd.rpe);
        setFeedback({
          ok: true,
          msg: `Logged ${cmd.weight == null ? '' : `${cmd.weight} ${cmd.unit ?? unit} × `}${cmd.reps}${cmd.rpe ? ` @${cmd.rpe}` : ''}`,
        });
        break;
      }
      case 'repeat':
        await handlers.onRepeat(cmd.rpe);
        setFeedback({ ok: true, msg: 'Logged the same set again' });
        break;
      case 'undo':
        await handlers.onUndo();
        setFeedback({ ok: true, msg: 'Removed the last set' });
        break;
      case 'swap':
        handlers.onSwap();
        setFeedback(null);
        break;
      default:
        setFeedback({ ok: false, msg: 'Didn\'t catch that. Try "100 for 8", "same again" or "undo".' });
        return;
    }
    setText('');
  };

  return (
    <View style={{ gap: space.xs }}>
      <Row>
        <TextInput
          accessibilityLabel="Say or type a set"
          placeholder='Say it: "100 for 8"'
          placeholderTextColor={c.muted}
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          returnKeyType="done"
          style={{
            flex: 1,
            flexBasis: 0,
            minWidth: 0,
            minHeight: TAP,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: radius,
            paddingHorizontal: space.md,
            fontSize: 17,
            color: c.text,
            backgroundColor: c.bg,
          }}
        />
        <Button title="Go" kind="secondary" onPress={submit} disabled={!text.trim()} style={{ width: TAP + 8 }} />
      </Row>
      {feedback && (
        <Text variant="small" style={{ color: feedback.ok ? c.good : c.warn }}>
          {feedback.msg}
        </Text>
      )}
    </View>
  );
}
