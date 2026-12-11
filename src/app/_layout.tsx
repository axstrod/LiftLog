import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { migrate, type Db } from '@/data/db';
import { RestTimerBanner } from '@/ui/rest-timer-banner';

SplashScreen.preventAutoHideAsync();

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export default function RootLayout() {
  const scheme = useColorScheme();
  useEffect(() => {
    Notifications.requestPermissionsAsync().catch(() => undefined);
  }, []);
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SQLiteProvider
        databaseName="liftlog.db"
        onInit={async (db) => {
          await migrate(db as unknown as Db);
          await SplashScreen.hideAsync();
        }}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="session/[id]" options={{ title: 'Workout' }} />
          <Stack.Screen name="exercise/[id]" options={{ title: 'Exercise' }} />
          <Stack.Screen name="exercise-picker" options={{ presentation: 'modal', title: 'Choose exercise' }} />
          <Stack.Screen name="plate-calculator" options={{ presentation: 'modal', title: 'Plate calculator' }} />
          <Stack.Screen name="gym" options={{ title: 'Bar and plates' }} />
          <Stack.Screen name="coach" options={{ title: 'Ask the coach' }} />
          <Stack.Screen name="program-import" options={{ presentation: 'modal', title: 'Paste a program' }} />
        </Stack>
        <RestTimerBanner />
      </SQLiteProvider>
    </ThemeProvider>
  );
}
