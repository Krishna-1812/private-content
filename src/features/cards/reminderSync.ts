import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';
import { useSession, withAutoLockSuspended } from '@/features/security/session';

import type { PlannedReminder } from './reminders';

/** Every My Wallet reminder id starts with this (cards: "hush-card-", documents: "hush-doc-"). */
const ALL_REMINDERS = 'hush-';
/** iOS keeps at most 64 pending local notifications per app. */
const MAX_PENDING = 60;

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
 * Replaces every scheduled My Wallet reminder with a fresh plan (soonest first).
 * Runs serially so rapid edits can't interleave.
 */
export function syncReminders(plan: PlannedReminder[]): Promise<void> {
  queue = queue.then(() => doSync(plan)).catch(() => {});
  return queue;
}

const firstDate = (r: PlannedReminder) => (r.trigger.kind === 'date' ? r.trigger.date.getTime() : 0);

async function doSync(plan: PlannedReminder[]) {
  if (!supported || !(await hasReminderPermission())) return;
  // The decoy vault must never replace the real vault's reminders.
  if (useSession.getState().session?.decoy) return;
  const discreet = useSession.getState().prefs.discreetNotifications;
  ensureHandler();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(ALL_REMINDERS))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  const ordered = [...plan].sort((a, b) => firstDate(a) - firstDate(b)).slice(0, MAX_PENDING);
  for (const r of ordered) {
    // Names like "Passport" are looked up here, in the person's language.
    const params: Record<string, string | number> = { ...r.params };
    if (typeof params.docKey === 'string') params.doc = i18n.t(params.docKey);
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
      content: discreet
        ? { title: i18n.t('reminders.discreetTitle'), body: i18n.t('reminders.discreetBody') }
        : { title: i18n.t(r.titleKey, params), body: i18n.t(r.bodyKey, params) },
      trigger,
    });
  }
}

let wired = false;

/** Re-plans reminders whenever the decrypted items change. Call once at startup. */
export function wireReminders(
  subscribe: (listener: (plan: (() => PlannedReminder[]) | null) => void) => void,
) {
  if (wired) return;
  wired = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  subscribe((plan) => {
    if (!plan) return; // vault locked: keep what is scheduled
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void syncReminders(plan()), 400);
  });
}
