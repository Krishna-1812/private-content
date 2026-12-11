import { useSyncExternalStore } from 'react';

import { getHapticLevel, subscribeHapticLevel } from './haptics';

/** The current Off / Soft / Full haptics setting, kept live. */
export function useHapticLevel() {
  return useSyncExternalStore(subscribeHapticLevel, getHapticLevel, getHapticLevel);
}
