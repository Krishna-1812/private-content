import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { androidHapticFor, type Beat, type BeatKind } from './hapticPatterns';
import { makeHaptics } from './hapticsCore';

export { getHapticLevel, setHapticLevel, subscribeHapticLevel } from './hapticsCore';
export type { HapticLevel, HapticName } from './hapticPatterns';

const enabled = Platform.OS === 'ios' || Platform.OS === 'android';
const apiLevel = Platform.OS === 'android' ? Number(Platform.Version) || 0 : 0;

const IMPACT: Partial<Record<BeatKind, Haptics.ImpactFeedbackStyle>> = {
  soft: Haptics.ImpactFeedbackStyle.Soft,
  light: Haptics.ImpactFeedbackStyle.Light,
  medium: Haptics.ImpactFeedbackStyle.Medium,
  rigid: Haptics.ImpactFeedbackStyle.Rigid,
  heavy: Haptics.ImpactFeedbackStyle.Heavy,
};
const NOTIFY: Partial<Record<BeatKind, Haptics.NotificationFeedbackType>> = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
  error: Haptics.NotificationFeedbackType.Error,
};

function hit(beat: Beat) {
  const ignore = () => {};
  // Android: the system's own haptic engine where the phone has the constant
  // (crisper than the vibrator, and it follows the system's touch-feedback setting).
  const android = Platform.OS === 'android' ? androidHapticFor(beat, apiLevel) : undefined;
  if (android) {
    void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics[android]).catch(ignore);
    return;
  }
  if (beat.kind === 'selection') {
    void Haptics.selectionAsync().catch(ignore);
  } else if (NOTIFY[beat.kind]) {
    void Haptics.notificationAsync(NOTIFY[beat.kind]).catch(ignore);
  } else {
    void Haptics.impactAsync(IMPACT[beat.kind] ?? Haptics.ImpactFeedbackStyle.Light).catch(ignore);
  }
}

/**
 * Haptics for the native app: the Taptic Engine on iPhone, the system haptic
 * engine on Android. Never throws. See `hapticPatterns.ts` for the language.
 */
export const haptics = makeHaptics((beats) => {
  if (!enabled) return;
  for (const beat of beats) {
    if (beat.at === 0) hit(beat);
    else setTimeout(() => hit(beat), beat.at);
  }
});
