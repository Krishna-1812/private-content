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
