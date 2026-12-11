import { View } from 'react-native';
import { Text } from './components';
import { useColors } from './theme';

/**
 * Minimal dependency-free bar chart: one bar per point, labelled min and max.
 * Good enough for Phase 1; swap for react-native-skia charts later.
 */
export function MiniBars({
  values,
  labels,
  format,
  height = 120,
}: {
  values: number[];
  labels?: string[];
  format: (v: number) => string;
  height?: number;
}) {
  const c = useColors();
  if (values.length < 2) return <Text variant="muted">The chart appears after two or more sessions.</Text>;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const floor = min === max ? 0 : min - (max - min) * 0.25; // zoom so changes are visible
  return (
    <View accessible accessibilityLabel={`Chart from ${format(values[0])} to ${format(values[values.length - 1])}, best ${format(max)}`}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 3 }}>
        {values.map((v, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: Math.max(4, ((v - floor) / (max - floor || 1)) * height),
              backgroundColor: i === values.length - 1 ? c.accent : c.cardAlt,
              borderRadius: 3,
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        <Text variant="small">{labels?.[0] ?? ''}</Text>
        <Text variant="small">best {format(max)}</Text>
        <Text variant="small">{labels?.[labels.length - 1] ?? ''}</Text>
      </View>
    </View>
  );
}
