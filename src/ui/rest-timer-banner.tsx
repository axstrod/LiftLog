import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { restFinishedFeedback, useRestTimer } from '@/state/rest-timer';
import { Button, Row, Text } from './components';
import { radius, space, useColors } from './theme';

function fmt(sec: number) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Floating rest timer shown above the tab bar while a rest is running. */
export function RestTimerBanner() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { endsAt, adjust, stop } = useRestTimer();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endsAt) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);

  useEffect(() => {
    if (endsAt && now >= endsAt) {
      restFinishedFeedback();
      stop();
    }
  }, [now, endsAt, stop]);

  if (!endsAt) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        left: space.md,
        right: space.md,
        bottom: insets.bottom + 64,
        backgroundColor: c.cardAlt,
        borderRadius: radius,
        padding: space.md,
        borderWidth: 1,
        borderColor: c.border,
      }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Text variant="small">Rest</Text>
          <Text variant="heading" style={{ fontSize: 28, fontVariant: ['tabular-nums'] }}>
            {fmt((endsAt - now) / 1000)}
          </Text>
        </View>
        <Row>
          <Button title="−30" kind="secondary" onPress={() => adjust(-30)} accessibilityLabel="Rest 30 seconds less" />
          <Button title="+30" kind="secondary" onPress={() => adjust(30)} accessibilityLabel="Rest 30 seconds more" />
          <Button title="Skip" kind="ghost" onPress={stop} />
        </Row>
      </Row>
    </View>
  );
}
