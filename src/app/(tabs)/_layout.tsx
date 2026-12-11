import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { useColors } from '@/ui/theme';

const icon = (glyph: string) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ color, fontSize: 18, fontWeight: '700' }}>{glyph}</Text>;
  };

export default function TabLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.border },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Train', tabBarIcon: icon('▶') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('≡') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icon('↗') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('⚙') }} />
    </Tabs>
  );
}
