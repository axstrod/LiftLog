import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { create } from 'zustand';

interface RestTimer {
  endsAt: number | null;
  durationSec: number;
  notificationId: string | null;
  start: (sec: number) => Promise<void>;
  adjust: (deltaSec: number) => Promise<void>;
  stop: () => Promise<void>;
}

async function schedule(sec: number): Promise<string | null> {
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title: 'Rest over', body: 'Time for your next set.', sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(sec)) },
    });
  } catch {
    return null; // permissions denied or unsupported (e.g. web): the in-app banner still works
  }
}

async function cancel(id: string | null) {
  if (id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
}

/** Rest timer that keeps counting in the background via a scheduled local notification. */
export const useRestTimer = create<RestTimer>((set, get) => ({
  endsAt: null,
  durationSec: 0,
  notificationId: null,
  start: async (sec) => {
    await cancel(get().notificationId);
    const notificationId = await schedule(sec);
    set({ endsAt: Date.now() + sec * 1000, durationSec: sec, notificationId });
  },
  adjust: async (delta) => {
    const { endsAt, notificationId, durationSec } = get();
    if (!endsAt) return;
    const newEnd = Math.max(Date.now() + 1000, endsAt + delta * 1000);
    await cancel(notificationId);
    const id = await schedule((newEnd - Date.now()) / 1000);
    set({ endsAt: newEnd, notificationId: id, durationSec: Math.max(1, durationSec + delta) });
  },
  stop: async () => {
    await cancel(get().notificationId);
    set({ endsAt: null, notificationId: null });
  },
}));

export function restFinishedFeedback() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
