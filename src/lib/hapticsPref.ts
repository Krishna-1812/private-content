import Storage from 'expo-sqlite/kv-store';

import { parseLevel, type HapticLevel } from './hapticPatterns';

/** Haptics strength. Not secret, so it lives outside the vault and is readable at launch. */
const KEY = 'mywallet.haptics';

export function readHapticLevel(): HapticLevel {
  try {
    return parseLevel(Storage.getItemSync(KEY));
  } catch {
    return 'full';
  }
}

export function writeHapticLevel(level: HapticLevel): void {
  try {
    Storage.setItemSync(KEY, level);
  } catch {
    // Not fatal: haptics go back to full next launch.
  }
}
