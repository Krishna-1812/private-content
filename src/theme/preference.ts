import Storage from 'expo-sqlite/kv-store';

/** The user's appearance choice. Not secret, so it lives outside the vault and is readable at launch. */
export type AppearancePref = 'system' | 'light' | 'dark';

const KEY = 'mywallet.appearance';

export function readAppearance(): AppearancePref {
  try {
    const v = Storage.getItemSync(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function writeAppearance(pref: AppearancePref): void {
  try {
    Storage.setItemSync(KEY, pref);
  } catch {
    // Not fatal: the app simply follows the phone next launch.
  }
}
