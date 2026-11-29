import { Directory, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { forgetMediaStores, getMediaStore } from './mediaStore';
import { sweepPlaintextCaches } from './sources';
import { sweepTempFiles } from './tempFiles';

/** Deletes one vault's encrypted files (e.g. the decoy vault when it's removed). */
export async function wipeVaultMedia(vaultId: string) {
  try {
    await (await getMediaStore(vaultId)).clear();
  } catch {
    // best effort
  }
}

/** Deletes every encrypted file and every temporary copy. */
export function wipeAllMedia() {
  sweepTempFiles();
  sweepPlaintextCaches({ includeCamera: true });
  forgetMediaStores();
  if (Platform.OS === 'web') return;
  try {
    const dir = new Directory(Paths.document, 'hush-media');
    if (dir.exists) dir.delete();
  } catch {
    // best effort
  }
}
