import { Appearance, Platform } from 'react-native';

import { readAppearance, type AppearancePref } from './preference';

export type Scheme = 'light' | 'dark';

/** What the phone (or browser) asks for right now. */
export function systemScheme(): Scheme {
  try {
    if (Platform.OS === 'web') {
      return globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export const resolveScheme = (pref: AppearancePref): Scheme => (pref === 'system' ? systemScheme() : pref);

/**
 * The scheme is chosen once, when the app starts: every stylesheet is built
 * from it. When it should change (the phone switched, or the user picked one
 * in Settings) the app restarts at a calm moment, see `ThemeWatcher`.
 */
export const launchPref: AppearancePref = readAppearance();
export const scheme: Scheme = resolveScheme(launchPref);
export const isDark = scheme === 'dark';

// Native chrome (keyboard, alerts, date pickers) follows the same choice.
try {
  if (Platform.OS !== 'web' && launchPref !== 'system') Appearance.setColorScheme(launchPref);
} catch {
  // Older runtimes without an override: the system scheme still applies.
}
