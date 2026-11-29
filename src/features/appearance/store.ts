import { reloadAppAsync } from 'expo';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { launchPref, resolveScheme, scheme } from '@/theme/scheme';
import { writeAppearance, type AppearancePref } from '@/theme/preference';

interface AppearanceState {
  /** What the user picked in Settings. */
  pref: AppearancePref;
  /** The look should change, and will at the next calm moment (or now, if asked). */
  pending: boolean;
  setPref: (pref: AppearancePref) => void;
  markPending: (pending: boolean) => void;
}

export const useAppearance = create<AppearanceState>((set) => ({
  pref: launchPref,
  pending: false,
  setPref: (pref) => {
    writeAppearance(pref);
    set({ pref, pending: resolveScheme(pref) !== scheme });
  },
  markPending: (pending) => set({ pending }),
}));

/** Whether the scheme the app launched with differs from what it should show now. */
export const schemeIsStale = (pref: AppearancePref = useAppearance.getState().pref) =>
  resolveScheme(pref) !== scheme;

/**
 * Restarts My Wallet so every screen is rebuilt in the new look. The vault
 * locks, as on any fresh start.
 */
export function restartForAppearance(): void {
  if (Platform.OS === 'web') {
    globalThis.location?.reload();
    return;
  }
  void reloadAppAsync('Appearance changed').catch(() => {});
}
