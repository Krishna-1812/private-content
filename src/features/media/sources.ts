import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { bytesReader, type SequentialReader } from './fileCrypto';

/** Opens a plaintext file (a picked photo, a resized copy) for streaming encryption. */
export async function openSource(uri: string): Promise<SequentialReader> {
  if (Platform.OS === 'web' || uri.startsWith('data:') || uri.startsWith('blob:')) {
    const res = await fetch(uri);
    return bytesReader(new Uint8Array(await res.arrayBuffer()));
  }
  const file = new File(uri);
  const handle = file.open(FileMode.ReadOnly);
  return {
    size: handle.size ?? null,
    read: (length) => handle.readBytes(length),
    close: () => {
      try {
        handle.close();
      } catch {
        // already closed
      }
    },
  };
}

/** True for files inside Hush's own cache (safe for us to delete). */
function isOwnCacheFile(uri: string): boolean {
  try {
    return uri.startsWith('file:') && uri.startsWith(Paths.cache.uri);
  } catch {
    return false;
  }
}

/** Deletes a temporary plaintext copy (picker copy, resized image) as soon as it's encrypted. */
export function deletePlaintext(uri: string | null | undefined) {
  if (!uri || Platform.OS === 'web') return;
  try {
    if (!isOwnCacheFile(uri)) return;
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // best effort — the sweep below catches anything left
  }
}

/** Cache folders where the picker, image resizer, video thumbnailer and camera leave plaintext copies. */
const PLAINTEXT_CACHE_DIRS = ['ImagePicker', 'ImageManipulator', 'VideoThumbnails'];
/** The camera's folder is only swept at startup, never while a shot may be in flight. */
const CAMERA_DIR = 'Camera';

/**
 * Removes any plaintext copies left behind (e.g. if the app was killed
 * mid-import). Runs at startup and after every import.
 */
export function sweepPlaintextCaches({ includeCamera = false } = {}) {
  if (Platform.OS === 'web') return;
  for (const name of includeCamera ? [...PLAINTEXT_CACHE_DIRS, CAMERA_DIR] : PLAINTEXT_CACHE_DIRS) {
    try {
      const dir = new Directory(Paths.cache, name);
      if (dir.exists) dir.delete();
    } catch {
      // best effort
    }
  }
}
