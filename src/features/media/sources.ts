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

/**
 * True for files in My Wallet's own cache or temp folder (safe for us to delete).
 * Never true for a file elsewhere, e.g. an original picked from Files.
 */
function isOwnCacheFile(uri: string): boolean {
  try {
    if (!uri.startsWith('file:')) return false;
    const cache = Paths.cache.uri;
    if (uri.startsWith(cache)) return true;
    // iOS: <container>/Library/Caches/ → <container>/tmp/ (where document pickers copy files).
    const marker = '/Library/Caches/';
    const at = cache.indexOf(marker);
    return at > 0 && uri.startsWith(cache.slice(0, at) + '/tmp/');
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
