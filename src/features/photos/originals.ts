import * as MediaLibrary from 'expo-media-library/legacy';
import { Linking, Platform } from 'react-native';

import { withAutoLockSuspended } from '@/features/security/session';

export type DeleteOriginalsResult = 'deleted' | 'cancelled' | 'denied' | 'limited' | 'unsupported' | 'failed';

export const canDeleteOriginals = () => Platform.OS === 'ios' || Platform.OS === 'android';

/**
 * Removes the originals of photos that are now safely encrypted in My Wallet.
 * The OS shows its own confirmation; on iPhone the photos then sit in
 * "Recently Deleted" for 30 days.
 */
export async function deleteOriginals(assetIds: string[]): Promise<DeleteOriginalsResult> {
  if (!canDeleteOriginals()) return 'unsupported';
  if (assetIds.length === 0) return 'deleted';
  return withAutoLockSuspended(async () => {
    const perm = await MediaLibrary.requestPermissionsAsync(false, ['photo', 'video']);
    if (!perm.granted) return 'denied';
    try {
      const ok = await MediaLibrary.deleteAssetsAsync(assetIds);
      return ok ? 'deleted' : 'cancelled';
    } catch (e) {
      // With "Limited access" the photos may be outside what My Wallet may touch.
      if (perm.accessPrivileges === 'limited') return 'limited';
      const msg = e instanceof Error ? e.message.toLowerCase() : '';
      return msg.includes('cancel') || msg.includes('denied') || msg.includes('3072')
        ? 'cancelled'
        : 'failed';
    }
  });
}

/** Opens the Photos app (iOS) so people can empty Recently Deleted. */
export async function openPhotosApp(): Promise<boolean> {
  try {
    if (Platform.OS === 'ios') {
      await Linking.openURL('photos-redirect://');
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export const openAppSettings = () => Linking.openSettings().catch(() => {});
