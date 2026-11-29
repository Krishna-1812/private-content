import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { Platform } from 'react-native';

let cached: boolean | undefined;

/** Whether Apple's real Liquid Glass can be used (iOS 26+, API present). */
export function hasNativeGlass(): boolean {
  if (cached === undefined) {
    try {
      cached = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
    } catch {
      cached = false;
    }
  }
  return cached;
}

/**
 * The platform whose glass path to render. A web build made with
 * `EXPO_PUBLIC_GLASS_PREVIEW=android` previews Android's glass (frost where
 * nothing is blurred, real blur only under the tab bar) for visual review;
 * real apps never set it.
 */
export function glassPlatform(): typeof Platform.OS {
  if (Platform.OS === 'web' && process.env.EXPO_PUBLIC_GLASS_PREVIEW === 'android') return 'android';
  return Platform.OS;
}
