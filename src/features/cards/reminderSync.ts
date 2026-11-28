import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';
import { withAutoLockSuspended } from '@/features/security/session';

import type { CardItem } from './model';
import { REMINDER_PREFIX, planCardReminders } from './reminders';

const supported = Platform.OS === 'ios' || Platform.OS === 'android';
let handlerSet = false;
const CHANNEL = 'reminders';

function ensureHandler() {
  if (handlerSet || !supported) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Reminders',
      importance: AndroidImportance.DEFAULT,
    }).catch(() => {});
  }
}

export async function hasReminderPermission(): Promise<boolean> {
  if (!supported) return false;
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    return granted;
  } catch {
    return false;
  }
}

/** Asks for notification permission (only when the user turns a reminder on). */
export async function requestReminderPermission(): Promise<boolean> {
  if (!supported) return false;
  if (await hasReminderPermission()) return true;
  try {
    const { granted } = await withAutoLockSuspended(() =>
      Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: false },
      }),
    );
    return granted;
  } catch {
    return false;
  }
}

let queue: Promise<void> = Promise.resolve();

/**
 * Replaces every scheduled Hush card reminder with a fresh plan.
 * Runs serially so rapid edits can't interleave.
 */
export function syncCardReminders(cards: CardItem[]): Promise<void> {
  queue = queue.then(() => doSync(cards)).catch(() => {});
  return queue;
}

async function doSync(cards: CardItem[]) {
  if (!supported || !(await hasReminderPermission())) return;
  ensureHandler();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(REMINDER_PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  for (const r of planCardReminders(cards)) {
    const trigger: Notifications.NotificationTriggerInput =
      r.trigger.kind === 'date'
        ? {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: r.trigger.date,
            channelId: CHANNEL,
          }
        : {
            type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
            day: r.trigger.day,
            hour: r.trigger.hour,
            minute: r.trigger.minute,
            channelId: CHANNEL,
          };
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: i18n.t(r.titleKey, r.params), body: i18n.t(r.bodyKey, r.params) },
      trigger,
    });
  }
}

let wired = false;

/** Re-plans reminders whenever the decrypted card list changes. Call once at startup. */
export function wireCardReminders(
  subscribe: (listener: (cards: CardItem[] | null) => void) => void,
) {
  if (wired) return;
  wired = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  subscribe((cards) => {
    if (!cards) return; // vault locked: keep what is scheduled
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void syncCardReminders(cards), 400);
  });
}
