import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { getMediaStore } from '@/features/media/mediaStore';
import { decryptToTempFile, releaseTempFile } from '@/features/media/tempFiles';
import { b64 } from '@/features/security/crypto/bytes';
import { withAutoLockSuspended } from '@/features/security/session';

import { currentVaultId } from './library';
import { exportName, type PhotoItem } from './model';

/** Decrypts an item's original to a short-lived file. Caller must release it. */
export async function decryptOriginal(photo: PhotoItem, onProgress?: (f: number) => void): Promise<string> {
  const store = await getMediaStore(currentVaultId());
  const ref = photo.data.original;
  return decryptToTempFile({
    store,
    name: ref.file,
    fileId: ref.file,
    key: b64.decode(photo.data.key),
    fileName: exportName(photo.data),
    mime: ref.mime,
    onProgress,
  });
}

export type SaveResult = { saved: number; failed: number; denied: boolean };

/** Saves unencrypted copies back to the phone's gallery (web: downloads them). */
export async function saveToLibrary(
  photos: PhotoItem[],
  onProgress?: (done: number) => void,
): Promise<SaveResult> {
  if (Platform.OS === 'web') {
    let saved = 0;
    for (const p of photos) {
      const url = await decryptOriginal(p);
      const a = document.createElement('a');
      a.href = url;
      a.download = exportName(p.data);
      a.click();
      setTimeout(() => releaseTempFile(url), 4000);
      onProgress?.(++saved);
    }
    return { saved, failed: 0, denied: false };
  }
  const perm = await withAutoLockSuspended(() =>
    MediaLibrary.requestPermissionsAsync(true, ['photo', 'video']),
  );
  if (!perm.granted) return { saved: 0, failed: 0, denied: true };
  let saved = 0;
  let failed = 0;
  for (const p of photos) {
    let uri: string | null = null;
    try {
      uri = await decryptOriginal(p);
      await MediaLibrary.saveToLibraryAsync(uri);
      saved++;
    } catch {
      failed++;
    } finally {
      releaseTempFile(uri);
      onProgress?.(saved + failed);
    }
  }
  return { saved, failed, denied: false };
}

export const canShare = () => Platform.OS !== 'web';

/** Opens the share sheet for one item. The decrypted copy is deleted afterwards. */
export async function shareOne(photo: PhotoItem): Promise<void> {
  const uri = await decryptOriginal(photo);
  try {
    await withAutoLockSuspended(() =>
      Sharing.shareAsync(uri, { mimeType: photo.data.original.mime, dialogTitle: exportName(photo.data) }),
    );
  } finally {
    releaseTempFile(uri);
  }
}
