import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { randomId } from '@/features/security/crypto/random';

import { decryptToSink, type DecryptOptions } from './fileCrypto';

/**
 * Short-lived decrypted copies, only for things that need a real file: video
 * playback and exporting. They live in the cache under hush-temp/, are deleted
 * as soon as they're done with, and the whole folder is wiped on lock and at
 * startup. On web they're in-memory blob URLs.
 */
const TEMP_DIR = 'hush-temp';
const webUrls = new Set<string>();

function safeFileName(name: string) {
  const clean = name.replace(/[^\w .()-]/g, '').trim();
  return clean.length ? clean.slice(-80) : 'file';
}

export async function decryptToTempFile(
  opts: DecryptOptions & { fileName: string; mime: string; onProgress?: (fraction: number) => void },
): Promise<string> {
  if (Platform.OS === 'web') {
    const parts: Uint8Array[] = [];
    await decryptToSink(opts, async (b) => void parts.push(b));
    const url = URL.createObjectURL(new Blob(parts as BlobPart[], { type: opts.mime }));
    webUrls.add(url);
    return url;
  }
  // A random folder per copy keeps the original file name without clashes.
  const dir = new Directory(Paths.cache, TEMP_DIR, randomId());
  dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, safeFileName(opts.fileName));
  file.create();
  const handle = file.open(FileMode.WriteOnly);
  try {
    await decryptToSink(opts, (bytes) => handle.writeBytes(bytes));
  } catch (e) {
    handle.close();
    dir.delete();
    throw e;
  }
  handle.close();
  return file.uri;
}

/**
 * Moves a file made elsewhere in the cache (e.g. a printed PDF) into the
 * temp area under a friendly name, so it's released and swept like the rest.
 */
export async function adoptTempFile(uri: string, fileName: string): Promise<string> {
  if (Platform.OS === 'web') return uri;
  const dir = new Directory(Paths.cache, TEMP_DIR, randomId());
  dir.create({ intermediates: true, idempotent: true });
  const file = new File(uri);
  await file.move(new File(dir, safeFileName(fileName)));
  return file.uri;
}

/** Deletes one temporary copy straight away. */
export function releaseTempFile(uri: string | null | undefined) {
  if (!uri) return;
  if (Platform.OS === 'web') {
    if (webUrls.delete(uri)) URL.revokeObjectURL(uri);
    return;
  }
  try {
    const file = new File(uri);
    const parent = file.parentDirectory;
    if (parent.exists && parent.uri.includes(`/${TEMP_DIR}/`)) parent.delete();
    else if (file.exists && file.uri.includes(`/${TEMP_DIR}/`)) file.delete();
  } catch {
    // swept on lock / next start
  }
}

/** Removes every temporary decrypted copy. Runs on lock and at startup. */
export function sweepTempFiles() {
  if (Platform.OS === 'web') {
    for (const url of webUrls) URL.revokeObjectURL(url);
    webUrls.clear();
    return;
  }
  try {
    const dir = new Directory(Paths.cache, TEMP_DIR);
    if (dir.exists) dir.delete();
  } catch {
    // best effort
  }
}
