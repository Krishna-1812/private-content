import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Thin, fail-safe wrapper so haptics never crash (e.g. on web). */
const enabled = Platform.OS === 'ios' || Platform.OS === 'android';

/** One "result" buzz (success, warning, error) at a time: e.g. a failed save and its field error. */
let lastResult = 0;
const fresh = () => {
  const now = Date.now();
  if (now - lastResult < 400) return false;
  lastResult = now;
  return true;
};

export const haptics = {
  tap() {
    if (enabled) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
  press() {
    if (enabled) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },
  select() {
    if (enabled) void Haptics.selectionAsync().catch(() => {});
  },
  success() {
    if (enabled && fresh()) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  warning() {
    if (enabled && fresh()) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  },
  error() {
    if (enabled && fresh()) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  },
};
