import { b64, concatBytes } from '@/features/security/crypto/bytes';

import {
  DEFAULT_CHUNK_SIZE,
  chunkAad,
  chunkLayout,
  encodeHeader,
  HEADER_LENGTH,
  parseHeader,
} from './chunkFormat';
import { getChunkCipher, type ChunkCipher } from './cipher';
import type { MediaStore } from './mediaStore';

/** A plaintext source read front to back (a picked photo, a rendered thumbnail…). */
export interface SequentialReader {
  /** Total size if known (for progress). */
  readonly size: number | null;
  read(length: number): Promise<Uint8Array>;
  close(): void;
}

export function bytesReader(bytes: Uint8Array): SequentialReader {
  let at = 0;
  return {
    size: bytes.length,
    read: async (length) => {
      const out = bytes.subarray(at, at + length);
      at += out.length;
      return out;
    },
    close: () => {},
  };
}

async function readFull(source: SequentialReader, length: number): Promise<Uint8Array> {
  // Some readers return short reads before EOF: keep going until full or empty.
  const first = await source.read(length);
  if (first.length === length || first.length === 0) return first;
  const parts = [first];
  let got = first.length;
  while (got < length) {
    const more = await source.read(length - got);
    if (more.length === 0) break;
    parts.push(more);
    got += more.length;
  }
  return concatBytes(...parts);
}

export interface EncryptOptions {
  store: MediaStore;
  /** File name in the store. */
  name: string;
  /** Bound into every chunk's associated data. */
  fileId: string;
  key: Uint8Array;
  source: SequentialReader;
  chunkSize?: number;
  cipher?: ChunkCipher;
  onProgress?: (bytesDone: number, total: number | null) => void;
  /** Checked between chunks; throw to stop (the partial file is discarded). */
  signal?: { aborted: boolean };
}

export class EncryptAbortedError extends Error {
  constructor() {
    super('Encryption stopped');
    this.name = 'EncryptAbortedError';
  }
}

/** Streams `source` into the store as a chunked, authenticated .hsf file. */
export async function encryptToStore(opts: EncryptOptions): Promise<{ size: number; stored: number }> {
  const chunkSize = opts.chunkSize ?? DEFAULT_CHUNK_SIZE;
  const cipher = opts.cipher ?? (await getChunkCipher());
  const key = await cipher.load(opts.key);
  const writer = await opts.store.create(opts.name);
  try {
    await writer.write(encodeHeader(chunkSize));
    let index = 0;
    let done = 0;
    // Read one chunk ahead so we know which chunk is the last.
    let current = await readFull(opts.source, chunkSize);
    for (;;) {
      if (opts.signal?.aborted) throw new EncryptAbortedError();
      const next = current.length === chunkSize ? await readFull(opts.source, chunkSize) : new Uint8Array(0);
      const final = next.length === 0;
      await writer.write(await key.seal(current, chunkAad(opts.fileId, chunkSize, index, final)));
      done += current.length;
      opts.onProgress?.(done, opts.source.size);
      if (final) break;
      current = next;
      index++;
    }
    const stored = await writer.commit();
    return { size: done, stored };
  } catch (e) {
    await writer.abort().catch(() => {});
    throw e;
  } finally {
    opts.source.close();
  }
}

export interface DecryptOptions {
  store: MediaStore;
  name: string;
  fileId: string;
  key: Uint8Array;
  cipher?: ChunkCipher;
}

async function eachChunk(
  opts: DecryptOptions,
  fn: (sealed: Uint8Array, aad: Uint8Array, chunkSize: number) => Promise<void>,
): Promise<number> {
  const reader = await opts.store.open(opts.name);
  try {
    const { chunkSize } = parseHeader(await reader.read(0, HEADER_LENGTH));
    const layout = chunkLayout(reader.size, chunkSize);
    for (let i = 0; i < layout.length; i++) {
      const { offset, length } = layout[i]!;
      const sealed = await reader.read(offset, length);
      await fn(sealed, chunkAad(opts.fileId, chunkSize, i, i === layout.length - 1), chunkSize);
    }
    return chunkSize;
  } finally {
    reader.close();
  }
}

/** Decrypts a whole file into memory. */
export async function decryptFromStore(opts: DecryptOptions): Promise<Uint8Array> {
  const key = await (opts.cipher ?? (await getChunkCipher())).load(opts.key);
  const parts: Uint8Array[] = [];
  await eachChunk(opts, async (sealed, aad) => {
    parts.push(await key.open(sealed, aad));
  });
  return parts.length === 1 ? parts[0]! : concatBytes(...parts);
}

/**
 * Decrypts straight to base64 (for a `data:` image URI). With the native
 * cipher the bytes never pass through JavaScript as an array.
 */
export async function decryptFromStoreBase64(opts: DecryptOptions): Promise<string> {
  const key = await (opts.cipher ?? (await getChunkCipher())).load(opts.key);
  const parts: string[] = [];
  const raw: Uint8Array[] = [];
  let joinable = true;
  await eachChunk(opts, async (sealed, aad, chunkSize) => {
    joinable = chunkSize % 3 === 0;
    if (joinable) parts.push(await key.openBase64(sealed, aad));
    else raw.push(await key.open(sealed, aad));
  });
  return joinable ? parts.join('') : b64.encode(concatBytes(...raw));
}

/**
 * Decrypts chunk by chunk into `write` (e.g. a temporary file for video
 * playback), so even very large files never sit in memory whole.
 */
export async function decryptToSink(
  opts: DecryptOptions & { onProgress?: (fraction: number) => void },
  write: (bytes: Uint8Array) => Promise<void>,
): Promise<void> {
  const key = await (opts.cipher ?? (await getChunkCipher())).load(opts.key);
  const reader = await opts.store.open(opts.name);
  try {
    const { chunkSize } = parseHeader(await reader.read(0, HEADER_LENGTH));
    const layout = chunkLayout(reader.size, chunkSize);
    for (let i = 0; i < layout.length; i++) {
      const { offset, length } = layout[i]!;
      const plain = await key.open(
        await reader.read(offset, length),
        chunkAad(opts.fileId, chunkSize, i, i === layout.length - 1),
      );
      await write(plain);
      opts.onProgress?.((i + 1) / layout.length);
    }
  } finally {
    reader.close();
  }
}
