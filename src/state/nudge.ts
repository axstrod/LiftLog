import * as Notifications from 'expo-notifications';
import { getProfile, listSessions, type Db } from '@/data/db';
import { nextNudgeDate } from '@/domain/comeback';

const NUDGE_ID = 'comeback-nudge';

/**
 * Comeback coach: after each workout, replace the single pending "missed workout" reminder.
 * Fixed identifier = at most one ever scheduled. Friendly, no guilt (spec Part 3, rule 6).
 */
export async function rescheduleComebackNudge(db: Db): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(NUDGE_ID).catch(() => undefined);
    const profile = await getProfile(db);
    if (!profile.nudgesOn) return;
    const done = (await listSessions(db, 50)).filter((s) => s.endedAt);
    if (done.length === 0) return;
    const when = nextNudgeDate(
      done.map((s) => s.startedAt),
      new Date(done[0].endedAt!),
    );
    await Notifications.scheduleNotificationAsync({
      identifier: NUDGE_ID,
      content: {
        title: 'Short on time this week?',
        body: 'A 20-minute version of your workout keeps your progress going. Two lifts, three sets each.',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
  } catch {
    // Notifications unavailable (permissions or web): the Progress tab still shows the comeback card.
  }
}

export async function cancelComebackNudge(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(NUDGE_ID).catch(() => undefined);
}
