import { Platform } from 'react-native';
import { create } from 'zustand';

/** Disguise icons, as configured for expo-alternate-app-icons in app.json. */
export const APP_ICONS = ['Calculator', 'Notes', 'Weather'] as const;
export type AppIconName = (typeof APP_ICONS)[number];

type IconModule = typeof import('expo-alternate-app-icons');

function iconModule(): IconModule | null {
  if (Platform.OS === 'web') return null;
  try {
    // Native module: missing in Expo Go and older builds.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-alternate-app-icons') as IconModule;
  } catch {
    return null;
  }
}

export function canChangeAppIcon(): boolean {
  try {
    return !!iconModule()?.supportsAlternateIcons;
  } catch {
    return false;
  }
}

/** The disguise in use, or null for the normal My Wallet icon. */
export function currentAppIcon(): AppIconName | null {
  try {
    const name = iconModule()?.getAppIconName() ?? null;
    return (APP_ICONS as readonly string[]).includes(name ?? '') ? (name as AppIconName) : null;
  } catch {
    return null;
  }
}

/** The icon in use, kept in sync when it's changed from My Wallet. */
export const useAppIcon = create<{ icon: AppIconName | null }>(() => ({ icon: currentAppIcon() }));

export async function setAppIcon(name: AppIconName | null): Promise<boolean> {
  const mod = iconModule();
  if (!mod?.supportsAlternateIcons) return false;
  await mod.setAlternateAppIcon(name);
  useAppIcon.setState({ icon: name });
  return true;
}
