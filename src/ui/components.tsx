import type { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radius, space, TAP, useColors } from './theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const c = useColors();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, padding: space.lg, gap: space.md }}>{children}</View>
      )}
    </SafeAreaView>
  );
}

type Variant = 'title' | 'heading' | 'body' | 'muted' | 'big' | 'small';

export function Text({
  children,
  variant = 'body',
  style,
  ...rest
}: {
  children: ReactNode;
  variant?: Variant;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const c = useColors();
  const v: Record<Variant, TextStyle> = {
    title: { fontSize: 28, fontWeight: '700', color: c.text },
    heading: { fontSize: 18, fontWeight: '600', color: c.text },
    body: { fontSize: 16, color: c.text },
    muted: { fontSize: 14, color: c.muted },
    small: { fontSize: 12, color: c.muted },
    big: { fontSize: 40, fontWeight: '700', color: c.text, fontVariant: ['tabular-nums'] },
  };
  return (
    <RNText style={[v[variant], style]} {...rest}>
      {children}
    </RNText>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[{ backgroundColor: c.card, borderRadius: radius, padding: space.lg, gap: space.sm }, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  style,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const bg = { primary: c.accent, secondary: c.cardAlt, danger: c.danger, ghost: 'transparent' }[kind];
  const fg = kind === 'primary' || kind === 'danger' ? c.accentText : kind === 'ghost' ? c.accent : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: TAP,
          borderRadius: radius,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: space.lg,
          opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
        },
        style,
      ]}>
      <RNText style={{ color: fg, fontSize: 16, fontWeight: '600' }}>{title}</RNText>
    </Pressable>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        paddingHorizontal: space.md,
        minHeight: 40,
        justifyContent: 'center',
        borderRadius: 20,
        backgroundColor: selected ? c.accent : c.cardAlt,
      }}>
      <RNText style={{ color: selected ? c.accentText : c.text, fontWeight: '600' }}>{label}</RNText>
    </Pressable>
  );
}

/** Number field with big -/+ buttons. `step` is in display units. */
export function Stepper({
  label,
  value,
  onChange,
  step,
  min = 0,
  decimals = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step: number;
  min?: number;
  decimals?: number;
}) {
  const c = useColors();
  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(decimals));
  const bump = (d: number) => onChange(Math.max(min, Math.round((value + d) * 1000) / 1000));
  return (
    <View style={{ flex: 1, gap: space.xs }}>
      <Text variant="small">{label}</Text>
      <Row>
        <Button title="−" kind="secondary" onPress={() => bump(-step)} style={{ width: TAP }} accessibilityLabel={`Decrease ${label}`} />
        <TextInput
          accessibilityLabel={label}
          keyboardType="decimal-pad"
          selectTextOnFocus
          value={fmt(value)}
          onChangeText={(t) => {
            const v = parseFloat(t.replace(',', '.'));
            onChange(Number.isFinite(v) ? Math.max(min, v) : 0);
          }}
          style={[styles.input, { color: c.text, backgroundColor: c.bg, borderColor: c.border }]}
        />
        <Button title="+" kind="secondary" onPress={() => bump(step)} style={{ width: TAP }} accessibilityLabel={`Increase ${label}`} />
      </Row>
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  secure,
  plain,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'decimal-pad' | 'url';
  multiline?: boolean;
  /** Hide the text (tokens, passwords). */
  secure?: boolean;
  /** No auto-capitalise or autocorrect (URLs, tokens). */
  plain?: boolean;
}) {
  const c = useColors();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="small">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        keyboardType={keyboardType}
        multiline={multiline}
        secureTextEntry={secure}
        autoCapitalize={plain || secure ? 'none' : undefined}
        autoCorrect={plain || secure ? false : undefined}
        style={[
          styles.input,
          {
            flex: undefined,
            flexBasis: undefined,
            color: c.text,
            backgroundColor: c.bg,
            borderColor: c.border,
            textAlign: 'left',
            fontSize: 17,
            fontWeight: '400',
            minHeight: multiline ? 120 : TAP,
            textAlignVertical: multiline ? 'top' : 'center',
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: TAP,
    borderWidth: 1,
    borderRadius: radius,
    paddingHorizontal: space.md,
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
});
